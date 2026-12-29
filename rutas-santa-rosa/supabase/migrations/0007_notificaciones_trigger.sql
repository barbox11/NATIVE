-- ============================================================
-- NATIVE · Fase 4 (§8.3 del plan) — Notificaciones dirigidas
-- al autor real: triggers `security definer` + recorte a 40.
--
-- POR QUÉ HACE FALTA (problema que resuelve):
-- La política `notificaciones_alta` (0002:336) exige
-- `usuario_id = auth.uid()`: desde el navegador solo puedes
-- insertar notificaciones para ti mismo. Si Ana comenta la
-- entrada de Bruno, Ana NO puede crear la notificación de
-- Bruno. Por eso la notificación la crea la BD, a través de
-- funciones `security definer` disparadas por el evento real
-- (comentario, «útil», seguimiento, subida de rango,
-- entrada oculta por moderación), con `usuario_id` =
-- destinatario verdadero.
--
-- TABLAS Y COLUMNAS USADAS (0002, sin inventar ninguna):
--   notificaciones    (id text, usuario_id uuid,
--                      tipo util|comentario|seguir|rango|reto|entrada,
--                      texto ≤300, enlace, leida, creado_en)
--   comentarios       (id, entrada_id, autor_id, padre_id, cuerpo)
--   entradas          (id, autor_id, titulo, oculta, ...)
--   entradas_utiles   (entrada_id, usuario_id)
--   seguimientos      (seguidor_id, seguido_id)
--   perfiles          (id, apodo, nombre, huellas, ...)
--   registro_moderacion (actor_id, accion, destino_etiqueta, motivo)
--
-- PAYLOAD MÍNIMO, SIN PII:
-- `notificaciones` no tiene columna de payload (jsonb): el
-- «payload» viaja en las columnas que ya existen — `tipo`,
-- `texto` genérico (sin nombres, correos ni títulos de
-- terceros) y `enlace` con el id de la entrada
-- (`/comunidad/<entrada_id>`) o el apodo público del seguidor
-- (`/perfil/<apodo>`). Nada más sale del servidor.
--
-- MECANISMO ANTI-REENTRADA (elegido: el más limpio y seguro):
-- NO hay ningún trigger que inserte notificaciones al
-- insertar en `notificaciones`. Hay dos piezas separadas:
--   1. Los triggers de EVENTO (comentarios, entradas_utiles,
--      seguimientos, perfiles, entradas) llaman a
--      `crear_notificacion(...)`, que inserta UNA fila.
--   2. El único trigger sobre `notificaciones` es
--      AFTER INSERT y su función SOLO borra (recorta a 40);
--      nunca inserta otra notificación.
-- Como el recorte es un DELETE, insertar la notificación del
-- evento dispara como mucho el recorte, que no puede volver
-- a disparar nada: la reentrada es imposible por
-- construcción, sin flags de sesión (`set_config` /
-- `session_replication_role`), que en PostgREST serían
-- frágiles (conexiones reutilizadas, estado residual si una
-- llamada falla a la mitad). El recorte se aplica así tanto
-- a las filas creadas por los triggers como a cualquier
-- inserción directa del cliente (RLS `notificaciones_alta`).
--
-- ROBUSTEZ: si crear la notificación fallara por cualquier
-- motivo, el evento que la originó (un comentario, un
-- «útil»…) NO se revierte: cada trigger envuelve la llamada
-- en un bloque con excepción capturada. Una notificación
-- perdida es aceptable; perder un comentario, no.
--
-- MODERACIÓN: el aviso de «entrada oculta» se dispara al
-- pasar `entradas.oculta` de false a true, no al insertar en
-- `registro_moderacion`: esa tabla guarda `destino_etiqueta`
-- (texto libre, el título o el @handle), sin id de entrada
-- ni autor, así que desde ahí no se puede saber con
-- certeza quién es el destinatario real. En `entradas` el
-- autor sí es una FK exacta (`autor_id`).
--
-- RANGO: se avisa al cruzar hacia arriba uno de los umbrales
-- de `src/data/ranks.ts` (100, 500, 1500, 4000, 8000, 15000,
-- 30000 huellas). Un salto que cruce varios umbrales genera
-- UNA sola notificación. Bajar de huellas nunca avisa.
--
-- Idempotente: `create or replace function` +
-- `drop trigger if exists` + `create trigger`.
-- ============================================================

-- ============================================================
-- 1. Recorte a 40 por usuario
-- ============================================================
create or replace function public.recortar_notificaciones(p_usuario_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_usuario_id is null then
    return;
  end if;

  -- Se borran todas salvo las 40 más recientes del usuario
  -- (`creado_en desc`; `id desc` desempata inserciones con la
  -- misma marca de tiempo dentro de una transacción).
  delete from public.notificaciones
   where usuario_id = p_usuario_id
     and id in (
       select id
         from public.notificaciones
        where usuario_id = p_usuario_id
        order by creado_en desc, id desc
        offset 40
     );
end;
$$;

comment on function public.recortar_notificaciones(uuid) is
  'Deja como máximo 40 notificaciones por usuario (las más recientes)';

-- ============================================================
-- 2. Creación de una notificación del destinatario real
-- ============================================================
create or replace function public.crear_notificacion(
  p_usuario_id uuid,
  p_tipo       text,
  p_texto      text,
  p_enlace     text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_usuario_id is null then
    return;
  end if;
  if p_tipo not in ('util', 'comentario', 'seguir', 'rango', 'reto', 'entrada') then
    return;
  end if;
  if p_texto is null or btrim(p_texto) = '' then
    return;
  end if;

  insert into public.notificaciones (id, usuario_id, tipo, texto, enlace, leida)
  values (
    gen_random_uuid()::text,
    p_usuario_id,
    p_tipo,
    left(btrim(p_texto), 300),
    nullif(btrim(coalesce(p_enlace, '')), ''),
    false
  );

  -- El trigger AFTER INSERT sobre `notificaciones` ya recorta
  -- al insertar; esta llamada es defensa extra (idempotente:
  -- si ya hay ≤40 no borra nada) por si ese trigger no
  -- estuviera creado al llamar desde otro sitio.
  perform public.recortar_notificaciones(p_usuario_id);
end;
$$;

comment on function public.crear_notificacion(uuid, text, text, text) is
  'Inserta una notificación para el destinatario dado (solo desde triggers del servidor)';

-- Solo el dueño (postgres) y los disparadores internos deben
-- ejecutarla: si `authenticated` pudiera invocarla vía RPC,
-- cualquiera podría forjarse notificaciones ajenas.
revoke execute on function public.crear_notificacion(uuid, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.recortar_notificaciones(uuid)
  from public, anon, authenticated;

-- ============================================================
-- 3. Funciones disparadoras de evento (una por hecho)
-- ============================================================

-- 3.1 Comentario nuevo -> aviso al autor de la entrada
create or replace function public.al_comentar_notificar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_autor uuid;
begin
  select autor_id into v_autor
    from public.entradas
   where id = NEW.entrada_id;

  -- Sin autor conocido o comentario en la propia entrada: nada.
  if v_autor is null or v_autor = NEW.autor_id then
    return NEW;
  end if;

  begin
    perform public.crear_notificacion(
      v_autor,
      'comentario',
      'Alguien comentó tu entrada.',
      '/comunidad/' || NEW.entrada_id
    );
  exception when others then
    null;  -- la notificación nunca revierte el comentario
  end;

  return NEW;
end;
$$;

-- 3.2 «Me sirvió» nuevo -> aviso al autor de la entrada
create or replace function public.al_marcar_util_notificar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_autor uuid;
begin
  select autor_id into v_autor
    from public.entradas
   where id = NEW.entrada_id;

  if v_autor is null or v_autor = NEW.usuario_id then
    return NEW;
  end if;

  begin
    perform public.crear_notificacion(
      v_autor,
      'util',
      'Alguien marcó tu entrada como útil.',
      '/comunidad/' || NEW.entrada_id
    );
  exception when others then
    null;
  end;

  return NEW;
end;
$$;

-- 3.3 Seguimiento nuevo -> aviso a la persona seguida
create or replace function public.al_seguir_notificar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_apodo text;
begin
  -- El CHECK de `seguimientos` ya impide seguirse a uno mismo;
  -- esta guarda es defensa extra.
  if NEW.seguido_id = NEW.seguidor_id then
    return NEW;
  end if;

  select apodo into v_apodo
    from public.perfiles
   where id = NEW.seguidor_id;

  begin
    perform public.crear_notificacion(
      NEW.seguido_id,
      'seguir',
      'Alguien empezó a seguirte.',
      case when v_apodo is not null then '/perfil/' || v_apodo else null end
    );
  exception when others then
    null;
  end;

  return NEW;
end;
$$;

-- 3.4 Subida de rango (huellas cruza un umbral hacia arriba)
create or replace function public.al_subir_de_rango_notificar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.huellas <= OLD.huellas then
    return NEW;
  end if;

  -- Umbrales de `src/data/ranks.ts` (min de cada rango salvo
  -- el primero, que es 0 y se alcanza al nacer la cuenta).
  if not exists (
    select 1
      from (values (100), (500), (1500), (4000), (8000), (15000), (30000)) as t(umbral)
     where t.umbral > OLD.huellas
       and t.umbral <= NEW.huellas
  ) then
    return NEW;
  end if;

  begin
    perform public.crear_notificacion(
      NEW.id,
      'rango',
      'Subiste de rango. Revisa lo que desbloqueaste.',
      '/rangos'
    );
  exception when others then
    null;
  end;

  return NEW;
end;
$$;

-- 3.5 Entrada oculta por moderación -> aviso a su autor
create or replace function public.al_ocultar_entrada_notificar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Solo la transición false -> true avisa; el resto de
  -- actualizaciones de la fila, no. Y quien oculta su propia
  -- entrada no se avisa a sí mismo (`auth.uid()` es null
  -- fuera de PostgREST, p. ej. en el editor SQL: ahí siempre
  -- se avisa, que es lo que quieren las pruebas de abajo).
  if NEW.autor_id = auth.uid() then
    return NEW;
  end if;

  begin
    perform public.crear_notificacion(
      NEW.autor_id,
      'entrada',
      'Tu entrada fue oculta por moderación.',
      '/comunidad/' || NEW.id
    );
  exception when others then
    null;
  end;

  return NEW;
end;
$$;

-- 3.6 Recorte tras CUALQUIER inserción en `notificaciones`.
-- Solo borra: jamás inserta, y por eso no puede reentrar.
create or replace function public.al_insertar_notificacion_recortar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recortar_notificaciones(NEW.usuario_id);
  return NEW;
end;
$$;

comment on function public.al_comentar_notificar() is
  'Avisa al autor de la entrada cuando alguien la comenta (disparador en comentarios)';
comment on function public.al_marcar_util_notificar() is
  'Avisa al autor cuando alguien marca su entrada como útil';
comment on function public.al_seguir_notificar() is
  'Avisa a la persona seguida cuando alguien empieza a seguirla';
comment on function public.al_subir_de_rango_notificar() is
  'Avisa al cruzar hacia arriba un umbral de huellas (rango nuevo)';
comment on function public.al_ocultar_entrada_notificar() is
  'Avisa al autor cuando su entrada pasa a oculta por moderación';
comment on function public.al_insertar_notificacion_recortar() is
  'Recorta a 40 las notificaciones del usuario tras cada inserción';

-- ============================================================
-- 4. Disparadores (idempotentes)
-- ============================================================
drop trigger if exists trg_al_comentar_notificar on public.comentarios;
create trigger trg_al_comentar_notificar
  after insert on public.comentarios
  for each row execute function public.al_comentar_notificar();

drop trigger if exists trg_al_marcar_util_notificar on public.entradas_utiles;
create trigger trg_al_marcar_util_notificar
  after insert on public.entradas_utiles
  for each row execute function public.al_marcar_util_notificar();

drop trigger if exists trg_al_seguir_notificar on public.seguimientos;
create trigger trg_al_seguir_notificar
  after insert on public.seguimientos
  for each row execute function public.al_seguir_notificar();

drop trigger if exists trg_al_subir_de_rango_notificar on public.perfiles;
create trigger trg_al_subir_de_rango_notificar
  after update of huellas on public.perfiles
  for each row execute function public.al_subir_de_rango_notificar();

drop trigger if exists trg_al_ocultar_entrada_notificar on public.entradas;
create trigger trg_al_ocultar_entrada_notificar
  after update of oculta on public.entradas
  for each row
    when (old.oculta is distinct from new.oculta and new.oculta)
  execute function public.al_ocultar_entrada_notificar();

drop trigger if exists trg_al_insertar_notificacion_recortar on public.notificaciones;
create trigger trg_al_insertar_notificacion_recortar
  after insert on public.notificaciones
  for each row execute function public.al_insertar_notificacion_recortar();

-- ============================================================
-- PRUEBAS (script SQL — NO se ejecuta al aplicar la migración)
--
-- Cómo correrlo: en el editor SQL de Supabase, sustituye
-- UUID-AUTOR y UUID-OTRA por los `perfiles.id` de dos
-- personas reales de la BD, descomenta el bloque (quita el
-- «-- » inicial de cada línea) y ejecútalo tal cual: todo va
-- dentro de una transacción que termina en ROLLBACK, así que
-- no deja filas de prueba. Cada paso usa RAISE EXCEPTION si
-- algo falla (la transacción se aborta y no hay que limpiar
-- nada) y RAISE NOTICE al pasar.
--
-- Qué verifica:
--   T1 comentario ajeno  -> 1 notificación «comentario» al
--      autor de la entrada (y ninguna al que comenta). Que
--      sea exactamente +1 también prueba la NO reentrada:
--      el insert del trigger no genera más notificaciones.
--   T1b comentario propio -> ninguna notificación.
--   T2 «útil» ajeno      -> 1 notificación «util» al autor.
--   T3 seguimiento       -> 1 notificación «seguir» al seguido.
--   T4 rango             -> al pasar huellas de 99 a 100 se
--      crea «rango»; de 100 a 101 no se crea otra.
--   T5 moderación        -> `oculta` false->true crea
--      «entrada» al autor; repetir la actualización no crea
--      otra (el WHEN del disparador lo impide).
--   T6 recorte           -> tras insertar 45 notificaciones
--      directas, el autor conserva exactamente 40.
-- ============================================================
-- begin;
-- do $$
-- declare
--   v_autor   uuid := 'UUID-AUTOR';
--   v_otra    uuid := 'UUID-OTRA';
--   v_entrada text := 'prueba-0007-entrada';
--   v_huellas int;
--   n_antes   int;
--   n_despues int;
-- begin
--   if not exists (select 1 from public.perfiles where id = v_autor)
--      or not exists (select 1 from public.perfiles where id = v_otra) then
--     raise exception 'PRUEBA PREVIA: sustituye UUID-AUTOR y UUID-OTRA por perfiles.id reales';
--   end if;
--
--   insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
--   values (v_entrada, v_autor, 'nota', 'Entrada de prueba 0007',
--           'Cuerpo de prueba para verificar las notificaciones de la migración 0007.');
--
--   -- T1: comentario ajeno -> aviso al autor, exactamente +1 (sin reentrada)
--   select count(*) into n_antes from public.notificaciones where usuario_id = v_autor;
--   insert into public.comentarios (id, entrada_id, autor_id, cuerpo)
--   values ('prueba-0007-comentario', v_entrada, v_otra, 'Comentario de prueba 0007');
--   select count(*) into n_despues from public.notificaciones where usuario_id = v_autor;
--   if n_despues <> n_antes + 1 then
--     raise exception 'T1 FALLO: un comentario debe crear exactamente 1 notificación (delta=%)', n_despues - n_antes;
--   end if;
--   if not exists (select 1 from public.notificaciones
--                   where usuario_id = v_autor and tipo = 'comentario'
--                     and enlace = '/comunidad/' || v_entrada) then
--     raise exception 'T1 FALLO: falta la notificación comentario al autor';
--   end if;
--   if exists (select 1 from public.notificaciones
--               where usuario_id = v_otra and tipo = 'comentario') then
--     raise exception 'T1 FALLO: el que comenta no debe recibir la notificación';
--   end if;
--   raise notice 'T1 OK: comentario -> autor, sin reentrada';
--
--   -- T1b: comentar la propia entrada no avisa
--   select count(*) into n_antes from public.notificaciones where usuario_id = v_autor;
--   insert into public.comentarios (id, entrada_id, autor_id, cuerpo)
--   values ('prueba-0007-comentario-propio', v_entrada, v_autor, 'Nota propia de prueba');
--   select count(*) into n_despues from public.notificaciones where usuario_id = v_autor;
--   if n_despues <> n_antes then
--     raise exception 'T1b FALLO: comentar la propia entrada no debe avisar';
--   end if;
--   raise notice 'T1b OK: sin autoaviso';
--
--   -- T2: «útil» ajeno -> aviso al autor
--   delete from public.entradas_utiles where entrada_id = v_entrada and usuario_id = v_otra;
--   insert into public.entradas_utiles (entrada_id, usuario_id) values (v_entrada, v_otra);
--   if not exists (select 1 from public.notificaciones
--                   where usuario_id = v_autor and tipo = 'util'
--                     and enlace = '/comunidad/' || v_entrada) then
--     raise exception 'T2 FALLO: falta la notificación util al autor';
--   end if;
--   raise notice 'T2 OK: util -> autor';
--
--   -- T3: seguimiento -> aviso al seguido
--   delete from public.seguimientos where seguidor_id = v_otra and seguido_id = v_autor;
--   insert into public.seguimientos (seguidor_id, seguido_id) values (v_otra, v_autor);
--   if not exists (select 1 from public.notificaciones
--                   where usuario_id = v_autor and tipo = 'seguir') then
--     raise exception 'T3 FALLO: falta la notificación seguir al seguido';
--   end if;
--   raise notice 'T3 OK: seguir -> seguido';
--
--   -- T4: subida de rango (99 -> 100 avisa; 100 -> 101 no)
--   select huellas into v_huellas from public.perfiles where id = v_autor;
--   update public.perfiles set huellas = 99 where id = v_autor;
--   select count(*) into n_antes from public.notificaciones
--    where usuario_id = v_autor and tipo = 'rango';
--   update public.perfiles set huellas = 100 where id = v_autor;
--   select count(*) into n_despues from public.notificaciones
--    where usuario_id = v_autor and tipo = 'rango';
--   if n_despues <> n_antes + 1 then
--     raise exception 'T4 FALLO: cruzar 100 huellas debe crear 1 notificación rango';
--   end if;
--   update public.perfiles set huellas = 101 where id = v_autor;
--   select count(*) into n_despues from public.notificaciones
--    where usuario_id = v_autor and tipo = 'rango';
--   if n_despues <> n_antes + 1 then
--     raise exception 'T4 FALLO: 100 -> 101 no debe crear otra notificación rango';
--   end if;
--   update public.perfiles set huellas = v_huellas where id = v_autor;
--   raise notice 'T4 OK: rango solo al cruzar un umbral hacia arriba';
--
--   -- T5: moderación (ocultar avisa una vez; re-guardar no avisa)
--   select count(*) into n_antes from public.notificaciones
--    where usuario_id = v_autor and tipo = 'entrada';
--   update public.entradas set oculta = true where id = v_entrada;
--   update public.entradas set oculta = true where id = v_entrada;
--   select count(*) into n_despues from public.notificaciones
--    where usuario_id = v_autor and tipo = 'entrada';
--   if n_despues <> n_antes + 1 then
--     raise exception 'T5 FALLO: ocultar debe crear exactamente 1 notificación entrada (delta=%)', n_despues - n_antes;
--   end if;
--   raise notice 'T5 OK: entrada oculta -> autor, una sola vez';
--
--   -- T6: recorte a 40 por usuario
--   insert into public.notificaciones (id, usuario_id, tipo, texto, enlace, leida, creado_en)
--   select 'prueba-0007-recorte-' || g, v_autor, 'entrada',
--          'Prueba de recorte 0007', null, false,
--          now() + ((g::text || ' minutes')::interval)
--     from generate_series(1, 45) as g;
--   select count(*) into n_despues from public.notificaciones where usuario_id = v_autor;
--   if n_despues <> 40 then
--     raise exception 'T6 FALLO: deben quedar 40 notificaciones y quedan %', n_despues;
--   end if;
--   raise notice 'T6 OK: recorte a 40';
--
--   raise notice 'PRUEBAS 0007 OK';
-- end $$;
-- rollback;
