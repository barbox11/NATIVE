-- ============================================================
-- NATIVE · Fase 2 — Cuentas: perfil automático al registrarse
-- ============================================================

-- El apodo del frontend admite [a-z0-9._] (stores/social.ts:292),
-- el check anterior solo permitía [a-z0-9_]. Se amplía.
alter table public.perfiles drop constraint if exists perfiles_apodo_check;
alter table public.perfiles add constraint perfiles_apodo_check
  check (apodo ~ '^[a-z0-9._]{3,24}$');

-- ------------------------------------------------------------
-- Crea el perfil en cuanto Supabase Auth crea la cuenta.
-- Es el único punto que toca auth.users: la BD rellena el perfil
-- sin que el cliente pueda inventarse un id ajeno.
-- ------------------------------------------------------------
create or replace function public.al_crear_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  apodo_final text;
  intento int := 0;
begin
  -- Nombre visible: el que venga de Google, si no, la parte del correo
  base := left(
    nullif(coalesce(new.raw_user_meta_data ->> 'full_name',
                    new.raw_user_meta_data ->> 'name',
                    split_part(coalesce(new.email, ''), '@', 1)), ''),
    40
  );
  if base is null or btrim(base) = '' then
    base := 'Explorador';
  end if;

  -- Apodo: minúsculas, solo [a-z0-9._], sin empezar ni acabar en punto
  apodo_final := left(
    regexp_replace(
      regexp_replace(lower(nullif(split_part(coalesce(new.email, 'explorador'), '@', 1), '')),
                     '[^a-z0-9_.]+', '_', 'g'),
      '^[_\.]+|[_\.]+$', '', 'g'),
    18
  );

  if apodo_final is null or length(apodo_final) < 3 then
    apodo_final := 'explorador';
  end if;

  -- Evita colisión con apodos ya usados (explorador, explorador_2, …)
  loop
    exit when not exists (select 1 from public.perfiles where apodo = apodo_final);
    intento := intento + 1;
    apodo_final := left(apodo_final, 18) || '_' || intento;
    exit when intento > 50;
  end loop;

  insert into public.perfiles (id, apodo, nombre)
  values (new.id, apodo_final, base);

  return new;
end;
$$;

drop trigger if exists trg_al_crear_usuario on auth.users;
create trigger trg_al_crear_usuario
  after insert on auth.users
  for each row execute function public.al_crear_usuario();

comment on function public.al_crear_usuario() is
  'Crea el perfil (apodo único) en cuanto se crea la cuenta en Auth';
