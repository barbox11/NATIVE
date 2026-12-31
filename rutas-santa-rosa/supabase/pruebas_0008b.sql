-- Pruebas corregidas 0008/0009 (rollback final).
\set ON_ERROR_STOP off
begin;

-- Perfil NO moderador (huellas < 100) y una entrada suya
select id as uid from public.perfiles where demo and huellas < 100 order by id limit 1 \gset
select huellas as h from public.perfiles where id = :'uid' \gset
\echo === uid= :uid (huellas= :h, debe ser < 100) ===
select id as eid from public.entradas where autor_id = :'uid' order by creado_en limit 1 \gset
\echo === eid= :eid ===

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"' || :'uid' || '","role":"authenticated"}', true);

-- T3 (corregida): autor NO moderador alterna oculta -> DEBE fallar 42501
\echo --- T3: autor no moderador alterna oculta (esperado: ERROR 42501) ---
savepoint t3;
update public.entradas set oculta = (not oculta) where id = :'eid' and autor_id = :'uid';
rollback to savepoint t3;

-- T4 (corregida): 3 inserts en MISMO bloque sin rollback intermedio
\echo --- T4: tres entradas seguidas (esperado: 1a y 2a OK, 3a ERROR de tope) ---
savepoint t4;
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('22222222-2222-4222-8222-222222222201', :'uid', 'nota',
        'Prueba tope 1', 'Cuerpo de prueba de tope diario uno.');
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('22222222-2222-4222-8222-222222222202', :'uid', 'nota',
        'Prueba tope 2', 'Cuerpo de prueba de tope diario dos.');
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('22222222-2222-4222-8222-222222222203', :'uid', 'nota',
        'Prueba tope 3', 'Cuerpo de prueba de tope diario tres.');
rollback to savepoint t4;

reset role;
reset request.jwt.claims;
rollback;
\echo === ROLLBACK ejecutado ===
