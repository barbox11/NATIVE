-- ============================================================
-- NATIVE · Migración 0008 — Endurecer RLS de perfiles, entradas,
-- denuncias y privilegios de `es_moderador`.
--
-- POR QUÉ Y QUÉ RESUELVE:
--
-- 1) `perfiles_edita_propio` (0002:289-290) solo miraba `id = auth.uid()`,
--    así que cualquier persona autenticada podía hacer UPDATE de
--    `huellas` / `huellas_mes` y autoconcederse el rango Caminante
--    (≥ 100 huellas) = moderador. Se revoca el UPDATE de tabla a
--    PUBLIC/anon/authenticated y se concede UPDATE solo por columnas
--    editables por la persona dueña (apodo, nombre, biografia,
--    avatar_url, en_bienvenida, actualizado_en). Además un trigger
--    BEFORE UPDATE impide a la API (authenticated/anon) tocar
--    `huellas`, `huellas_mes` o `demo`, como segunda barrera.
--    El rol `authenticated` conserva INSERT/SELECT/DELETE; el upsert de
--    `perfiles` con `ignoreDuplicates` (INSERT ... ON CONFLICT DO
--    NOTHING) sigue funcionando y el único UPDATE remoto del cliente
--    (`avatar_url` en src/stores/sesion.ts) está incluido en la lista.
--
-- 2) `entradas_edita_propia_o_moderador` (0002:297-299) dejaba que el
--    autor cambiara `oculta` (deshacer una ocultación de moderación),
--    `puntos_utiles`, `autor_id` o `demo`. Un trigger BEFORE UPDATE
--    restringe al autor no moderador a las columnas de contenido
--    (tipo, titulo, cuerpo, categoria, visibilidad, ruta_id, lugar_id,
--    fotos, estadisticas, etiquetas, area_protegida_id, guia,
--    actualizado_en) y rechaza con 42501 cualquier cambio en
--    `id`, `autor_id`, `creado_en`, `puntos_utiles`, `oculta` o `demo`.
--    La moderación conserva control total (p. ej. `oculta` al resolver
--    una denuncia en src/lib/api/moderacion.ts).
--
-- 3) `denuncias_resuelve_moderador` (0002:325-326) no exigía
--    `estado = 'pendiente'`: una denuncia ya resuelta podía volver a
--    resolverse y pisar `resuelto_en` / `resuelto_por`. La política de
--    UPDATE ahora solo alcanza filas pendientes; un segundo intento
--    afecta 0 filas y el adaptador devuelve `{ ok: false }` sin lanzar.
--
-- 4) `es_moderador(uuid)` (0002:258-264) era `security definer` y
--    ejecutable por PUBLIC/anon/authenticated vía RPC de PostgREST.
--    AVISO IMPORTANTE: las políticas RLS se evalúan con los privilegios
--    del usuario que ejecuta la consulta (no con los del dueño de la
--    tabla), así que un `REVOKE EXECUTE ... FROM authenticated` a secas
--    rompería todas las políticas que llaman a la función. Solución:
--    se mueve la función a un esquema NO expuesto por PostgREST
--    (`privado`), se concede EXECUTE solo a anon/authenticated para que
--    las políticas puedan evaluarla, se recrean todas las políticas que
--    la invocan apuntando a `privado.es_moderador(...)` y se elimina la
--    función de `public` (deja de ser invocable por RPC).
--
-- QUÉ NO HACE (pendiente deliberado):
--   · NO añade topes diarios de entradas/comentarios. El cliente inserta
--     en local de forma optimista (addPost/addComment en
--     src/stores/social.ts) y el rechazo remoto se ignora en silencio
--     (`escribirEnSegundoPlano` + `{ ok: false }` en remota.ts), así que
--     un trigger de tope diario dejaría publicaciones fantasma solo en
--     el dispositivo. Además el producto permite publicar más de 2
--     entradas al día con 0 huellas (scorePost “capped”), no es un tope
--     duro. Requiere primero decisión de producto y manejo de error en
--     el cliente. (Ver resumen de la tarea.)
--   · NO recalcula `huellas` (recalcular_huellas queda para otra fase).
--
-- IDEMPOTENTE: `create schema if not exists`, `create or replace
-- function`, `drop policy if exists` + `create policy`, `drop trigger
-- if exists` + `create trigger`, `drop function if exists`.
-- No modifica filas existentes, sin PII, sin secretos.
-- Aplicar con psql / SQL editor de Supabase (PostgreSQL 15+).
-- ============================================================

-- ============================================================
-- 1. Helper de moderación en esquema privado (no expuesto por API)
-- ============================================================
create schema if not exists privado;

-- Solo los roles de la API necesitan USAGE del esquema para evaluar
-- las políticas RLS; ningún otro rol público lo recibe por defecto.
revoke all on schema privado from public;
grant usage on schema privado to anon, authenticated;

create or replace function privado.es_moderador(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select huellas >= 100 from public.perfiles where id = uid),
    false
  );
$$;

comment on function privado.es_moderador(uuid) is
  'true si el usuario alcanza el rango Caminante (>= 100 huellas) y puede moderar; vive en un esquema no expuesto por PostgREST';

-- Se revoca el EXECUTE implícito de PUBLIC y se concede explícitamente
-- a los roles que evalúan las políticas RLS. Al no estar el esquema
-- `privado` entre los esquemas expuestos por PostgREST, la función no
-- es invocable como RPC desde el navegador.
revoke execute on function privado.es_moderador(uuid) from public;
grant execute on function privado.es_moderador(uuid) to anon, authenticated;

-- ============================================================
-- 2. Políticas que usaban public.es_moderador -> privado.es_moderador
--    (se recrean tal cual, salvo la de denuncias que se endurece)
-- ============================================================

-- 2.1 entradas
drop policy if exists "entradas_lectura" on public.entradas;
create policy "entradas_lectura" on public.entradas for select
  using (
    not oculta
    or autor_id = auth.uid()
    or privado.es_moderador(auth.uid())
  );

drop policy if exists "entradas_edita_propia_o_moderador" on public.entradas;
create policy "entradas_edita_propia_o_moderador" on public.entradas for update
  using (
    autor_id = auth.uid()
    or privado.es_moderador(auth.uid())
  )
  with check (
    autor_id = auth.uid()
    or privado.es_moderador(auth.uid())
  );

drop policy if exists "entradas_borra_propia_o_moderador" on public.entradas;
create policy "entradas_borra_propia_o_moderador" on public.entradas for delete
  using (
    autor_id = auth.uid()
    or privado.es_moderador(auth.uid())
  );

-- 2.2 denuncias: lectura igual; resolución SOLO de denuncias pendientes
drop policy if exists "denuncias_lectura" on public.denuncias;
create policy "denuncias_lectura" on public.denuncias for select
  using (
    denunciante_id = auth.uid()
    or privado.es_moderador(auth.uid())
  );

drop policy if exists "denuncias_resuelve_moderador" on public.denuncias;
create policy "denuncias_resuelve_moderador" on public.denuncias for update
  using (
    privado.es_moderador(auth.uid())
    and estado = 'pendiente'
  )
  with check (
    privado.es_moderador(auth.uid())
  );

comment on policy "denuncias_resuelve_moderador" on public.denuncias is
  'Solo moderación y solo denuncias pendientes: una denuncia resuelta ya no puede re-resolverse ni pisar resuelto_en/resuelto_por.';

-- 2.3 registro_moderacion (append-only)
drop policy if exists "registro_moderacion_lectura" on public.registro_moderacion;
create policy "registro_moderacion_lectura" on public.registro_moderacion for select
  using (privado.es_moderador(auth.uid()));

drop policy if exists "registro_moderacion_alta" on public.registro_moderacion;
create policy "registro_moderacion_alta" on public.registro_moderacion for insert
  with check (privado.es_moderador(auth.uid()));

-- 2.4 guias (se conserva la lectura pública de avalados de 0006)
drop policy if exists "guias_lectura" on public.guias;
create policy "guias_lectura" on public.guias for select
  using (
    estado = 'avalado'
    or usuario_id = auth.uid()
    or privado.es_moderador(auth.uid())
  );

comment on policy "guias_lectura" on public.guias is
  'Cualquiera ve los guías/empresas con aval vigente; cada quien ve la suya (cualquier estado); la moderación ve todo.';

drop policy if exists "guias_edita" on public.guias;
create policy "guias_edita" on public.guias for update
  using (
    usuario_id = auth.uid()
    or privado.es_moderador(auth.uid())
  )
  with check (
    usuario_id = auth.uid()
    or privado.es_moderador(auth.uid())
  );

-- ============================================================
-- 3. perfiles: el propio usuario solo actualiza columnas editables
-- ============================================================

-- Se quita el UPDATE de tabla que venía de `grant all` (0002:380-382).
revoke update on table public.perfiles from public, anon, authenticated;

-- Columnas que el cliente puede editar en su propio perfil:
--   updateProfile (src/stores/social.ts) -> nombre, apodo, biografia
--   subirAvatar/quitarFoto (src/stores/sesion.ts) -> avatar_url
--   en_bienvenida / actualizado_en -> estado de onboarding
-- NO se conceden: huellas, huellas_mes, demo, id, creado_en.
grant update (apodo, nombre, biografia, avatar_url, en_bienvenida, actualizado_en)
  on table public.perfiles to authenticated;

-- Segunda barrera (defensa en profundidad): aunque en el futuro algún
-- `grant all` volviera a dar UPDATE de tabla, la API no puede tocar
-- huellas/huellas_mes/demo. Los procesos internos (owner, service_role,
-- funciones security definer) sí pueden porque no corren como
-- authenticated/anon.
create or replace function public.proteger_huellas_perfil()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user::text not in ('authenticated', 'anon') then
    return new;
  end if;

  if new.huellas is distinct from old.huellas
     or new.huellas_mes is distinct from old.huellas_mes
     or new.demo is distinct from old.demo
  then
    raise exception 'No puedes modificar huellas, huellas_mes ni demo de tu perfil.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.proteger_huellas_perfil() is
  'Impide que los roles de la API (authenticated/anon) modifiquen huellas, huellas_mes o demo en perfiles';

drop trigger if exists trg_proteger_huellas_perfil on public.perfiles;
create trigger trg_proteger_huellas_perfil
  before update on public.perfiles
  for each row execute function public.proteger_huellas_perfil();

-- ============================================================
-- 4. entradas: el autor no moderador no toca columnas de moderación
-- ============================================================
create or replace function public.proteger_columnas_entrada()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Procesos internos (owner, service_role, funciones security definer)
  -- conservan acceso total.
  if current_user::text not in ('authenticated', 'anon') then
    return new;
  end if;

  -- La moderación puede cambiar cualquier columna (p. ej. `oculta` al
  -- resolver una denuncia).
  if auth.uid() is not null and privado.es_moderador(auth.uid()) then
    return new;
  end if;

  -- Autor normal: solo contenido editable. Se bloquean las columnas
  -- de moderación/integridad y las claves.
  if new.id is distinct from old.id
     or new.autor_id is distinct from old.autor_id
     or new.creado_en is distinct from old.creado_en
     or new.puntos_utiles is distinct from old.puntos_utiles
     or new.oculta is distinct from old.oculta
     or new.demo is distinct from old.demo
  then
    raise exception 'Solo la moderación puede cambiar oculta, puntos_utiles, autor_id, demo o campos protegidos de una entrada.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.proteger_columnas_entrada() is
  'Restringe al autor no moderador a columnas de contenido en entradas; oculta, puntos_utiles, autor_id y demo son solo de moderación';

drop trigger if exists trg_proteger_columnas_entrada on public.entradas;
create trigger trg_proteger_columnas_entrada
  before update on public.entradas
  for each row execute function public.proteger_columnas_entrada();

-- ============================================================
-- 5. Eliminar la función pública (ya no la usa ninguna política)
-- ============================================================
drop function if exists public.es_moderador(uuid);

-- ============================================================
-- PRUEBAS SUGERIDAS (NO se ejecutan al aplicar la migración).
-- Ejecutar en el editor SQL de Supabase con un usuario de prueba
-- (sustituye UUID-PRUEBA y UUID-ENTRADA) o vía API con su JWT:
--
--   -- 1) Intento de autoascenso (debe fallar con 42501):
--   update public.perfiles set huellas = 100
--    where id = 'UUID-PRUEBA';
--
--   -- 2) Editar la foto sí debe funcionar (column grant):
--   update public.perfiles set avatar_url = avatar_url
--    where id = 'UUID-PRUEBA';
--
--   -- 3) Autor deshaciendo ocultación (debe fallar con 42501):
--   update public.entradas set oculta = false
--    where id = 'UUID-ENTRADA';
--
--   -- 4) Re-resolver denuncia (segundo UPDATE debe afectar 0 filas):
--   update public.denuncias
--      set estado = 'descartado', resuelto_en = now(),
--          resuelto_por = auth.uid()
--    where id = 'DENUNCIA-YA-RESUELTA';
--
--   -- 5) La función pública ya no existe y la privada no es RPC:
--   select public.es_moderador(auth.uid());   -- debe fallar
-- ============================================================
