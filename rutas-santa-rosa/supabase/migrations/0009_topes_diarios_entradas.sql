-- ============================================================
-- NATIVE · Migración 0009 — Topes diarios de escritura
--     entradas: 2 por autor y día (comentarios pendiente, ver más abajo)
--
-- POR QUÉ Y QUÉ RESUELVE:
--
-- 4) Rate limiting / topes diarios (PLAN-BACKEND-V2.md §11):
--    `entradas_alta_propia` y `comentarios_alta_propia` (0002) admiten
--    inserts ilimitados; el tope de 2 publicaciones/día solo vive en el
--    cliente (`scorePost`, src/lib/points.ts:121-120, `capped` cuando
--    `dailyCount >= 2`). Se añade un trigger BEFORE INSERT sobre
--    `public.entradas` que cuenta las entradas del autor del día
--    (por `creado_en`) y lanza RAISE EXCEPTION (42501 → 403 en
--    PostgREST) al superar 2, de modo que el límite sea real en la BD
--    y no solo una convención del frontend.
--
-- COMO MANEJA EL CLIENTE EL ERROR:
--   escrituras.entradas.crear (src/lib/api/remota.ts:475-479) devuelve
--   { ok: false } ante cualquier error de BD/RLS y
--   escribirEnSegundoPlano (src/stores/social.ts:998-1005) lo traga con
--   `.catch(() => undefined)`: la app no se rompe ni se revierte el alta
--   local. Contraparte: la entrada rechazada queda solo en el dispositivo
--   hasta que se sincronice ("fantasma"). Ese riesgo está documentado en
--   el resumen de la entrega. El cliente ya desincentiva publicar más de
--   2/día (0 huellas tras la segunda), por lo que el disparador actúa
--   como respaldo del servidor, no como barrera principal.
--
-- QUÉ NO HACE (pendiente deliberado):
--   · Topes en `comentarios` (30/día): el cliente no tiene tope diario
--     de comentarios (solo 20 puntuados/semana, social.ts:1499), así que
--     un disparador del servidor rechazaría comentarios que el cliente sí
--     permite, dejando fantasmas locales. Se implementará cuando el
--     cliente aplique el mismo tope diario.
--   · No recalcula `huellas` (recalcular_huellas queda para otra fase).
--   · No modifica filas existentes, sin PII, sin secretos, sin DOWN.
--
-- IDEMPOTENTE: `create or replace function` + `drop trigger if exists`
-- + `create trigger`. No usa `DO $$` ni `CREATE POLICY`.
-- ============================================================

create or replace function public.trg_tope_diario_entradas()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  hoy integer;
begin
  -- Procesos internos (dueño de la tabla, service_role, funciones
  -- security definer) no tienen tope: solo llegan acá los roles de la API.
  if current_user::text not in ('authenticated', 'anon') then
    return new;
  end if;

  select count(*) into hoy
    from public.entradas
   where autor_id = new.autor_id
     and creado_en::date = current_date;

  if hoy >= 2 then
    raise exception
      'Has alcanzado el tope de 2 publicaciones por día. Vuelve mañana.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.trg_tope_diario_entradas() is
  'Rechaza insertar una tercera entrada del mismo autor en el mismo dia (tope 2/dia)';

drop trigger if exists trg_tope_diario_entradas on public.entradas;
create trigger trg_tope_diario_entradas
  before insert on public.entradas
  for each row execute function public.trg_tope_diario_entradas();

-- ============================================================
-- PRUEBAS SUGERIDAS (NO se ejecutan al aplicar la migración).
-- Ejecutar en el editor SQL de Supabase, dentro de begin; ... rollback;
-- para no dejar filas, sustituyendo UUID-PRUEBA por un perfiles.id real:
--
--   -- 1) Dos primeras entradas del día: OK (contar las existentes hoy).
--   -- 2) Tercera entrada del mismo autor hoy (debe fallar con 42501):
--   insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
--   values ('p-prueba-tope-3', 'UUID-PRUEBA', 'nota', 'Tercera entrada del dia', 'Cuerpo de prueba del tope diario 0009.');
--
--   -- 3) Inserción como owner/service_role no se topea:
--   set role postgres;  -- o service_role
--   insert into public.entradas (...) values (...);
--   reset role;
-- ============================================================
