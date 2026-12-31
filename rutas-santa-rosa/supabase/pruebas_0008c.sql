-- Pruebas 0008/0009 con usuario NO moderador (rollback final).
\set ON_ERROR_STOP off
begin;

-- Usuario de prueba sin permisos de moderación (huellas = 5)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333',
        'authenticated', 'authenticated', 'prueba0008@prueba.native.invalid', NULL, NULL,
        '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

update public.perfiles set huellas = 5, huellas_mes = 5
 where id = '33333333-3333-4333-8333-333333333333';

-- Entrada propia (insert como postgres, fuera de RLS)
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('44444444-4444-4444-8444-444444444444', '33333333-3333-4333-8333-333333333333',
        'nota', 'Entrada de prueba 0008', 'Cuerpo de prueba para verificar el trigger de columnas.');

\echo === usuario de prueba creado: huellas = 5 (no moderador) ===

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

-- T3: autor NO moderador alterna oculta -> DEBE fallar 42501
\echo --- T3: autor no moderador alterna oculta (esperado: ERROR 42501) ---
savepoint t3;
update public.entradas set oculta = (not oculta)
 where id = '44444444-4444-4444-8444-444444444444';
rollback to savepoint t3;

-- T4: tres entradas del dia en el MISMO bloque -> la 3a DEBE fallar (tope)
\echo --- T4: tres entradas seguidas (esperado: 2 OK + ERROR de tope) ---
savepoint t4;
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333333',
        'nota', 'Prueba tope 1', 'Cuerpo de prueba de tope diario uno.');
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('55555555-5555-4555-8555-555555555502', '33333333-3333-4333-8333-333333333333',
        'nota', 'Prueba tope 2', 'Cuerpo de prueba de tope diario dos.');
insert into public.entradas (id, autor_id, tipo, titulo, cuerpo)
values ('55555555-5555-4555-8555-555555555503', '33333333-3333-4333-8333-333333333333',
        'nota', 'Prueba tope 3', 'Cuerpo de prueba de tope diario tres.');
rollback to savepoint t4;

-- T2b: el no moderador SÍ puede editar su biografía (columna concedida)
\echo --- T2b: biografia editable por no moderador (esperado: UPDATE 1) ---
savepoint t2b;
update public.perfiles set biografia = biografia
 where id = '33333333-3333-4333-8333-333333333333';
rollback to savepoint t2b;

reset role;
reset request.jwt.claims;
rollback;
\echo === ROLLBACK ejecutado: la BD queda como estaba ===
