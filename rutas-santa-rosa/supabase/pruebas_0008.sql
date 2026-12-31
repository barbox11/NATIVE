-- Pruebas 0008 + 0009 — se revierte TODO al final (rollback).
-- Salida esperada: los tests que DEBEN fallar imprimen "ERROR: ...";
-- veré el detalle en la salida de psql.
\set ON_ERROR_STOP off
begin;

-- Identidades de prueba (perfil demo existente y una suya)
select id as uid from public.perfiles where demo order by id limit 1 \gset
select id as eid from public.entradas where autor_id = :'uid' order by creado_en limit 1 \gset
\echo === perfiles de prueba: uid= :uid  eid= :eid ===

-- Contexto de API autenticada (Supabase: auth.uid() lee request.jwt.claims)
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"' || :'uid' || '","role":"authenticated"}', true);

-- T1: autoascenso de huellas -> DEBE fallar (sin grant de columna)
\echo --- T1: huellas = 9999 (esperado: permission denied) ---
savepoint t1;
update public.perfiles set huellas = 9999 where id = :'uid';
rollback to savepoint t1;

-- T2: biografía (columna concedida) -> DEBE funcionar
\echo --- T2: biografia editable (esperado: sin ERROR) ---
savepoint t2;
update public.perfiles set biografia = biografia where id = :'uid';
rollback to savepoint t2;

-- T3: autor cambiando oculta de su propia entrada -> DEBE fallar 42501
\echo --- T3: autor alterna oculta (esperado: 42501 del trigger) ---
savepoint t3;
update public.entradas set oculta = (not oculta) where id = :'eid' and autor_id = :'uid';
rollback to savepoint t3;

-- T4: tope diario -> 1a y 2a entradas OK, 3a DEBE fallar con el tope
\echo --- T4a: primera entrada del dia (esperado: sin ERROR) ---
savepoint t4a;
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('11111111-1111-4111-8111-111111111101', :'uid', 'nota',
        'Prueba tope 1', 'Cuerpo de prueba de tope diario uno.');
rollback to savepoint t4a;

\echo --- T4b: segunda entrada del dia (esperado: sin ERROR) ---
savepoint t4b;
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('11111111-1111-4111-8111-111111111102', :'uid', 'nota',
        'Prueba tope 2', 'Cuerpo de prueba de tope diario dos.');
rollback to savepoint t4b;

\echo --- T4c: tercera entrada del dia (esperado: ERROR de tope 42501) ---
savepoint t4c;
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('11111111-1111-4111-8111-111111111103', :'uid', 'nota',
        'Prueba tope 3', 'Cuerpo de prueba de tope diario tres.');
rollback to savepoint t4c;

reset role;
reset request.jwt.claims;

-- T5: es_moderador
\echo --- T5: es_moderador publica/privada ---
select case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          where n.nspname = 'public' and p.proname = 'es_moderador')
       then 'T5 FALLIDO: public.es_moderador sigue viva'
       else 'T5 OK: public.es_moderador eliminada' end as t5;
select case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          where n.nspname = 'privado' and p.proname = 'es_moderador')
       then 'T5b OK: privado.es_moderador existe'
       else 'T5b FALLIDO: privado.es_moderador no existe' end as t5b;

-- T6: triggers presentes y no internos
\echo --- T6: triggers de proteccion y tope ---
select tgname, tgrelid::regclass::text as tabla
  from pg_trigger
 where not tgisinternal
   and tgname in ('trg_proteger_huellas_perfil','trg_proteger_columnas_entrada','trg_tope_diario_entradas')
 order by tgname;

-- T7: lectura anon normal
\echo --- T7: lectura anon (esperado: conteo sin ERROR) ---
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select count(*) as entradas_visibles_anon from public.entradas where not oculta;
reset role;
reset request.jwt.claims;

rollback;
\echo === ROLLBACK ejecutado: la BD queda como estaba ===
