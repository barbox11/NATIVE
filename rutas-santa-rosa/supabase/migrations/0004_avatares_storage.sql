-- ============================================================
-- NATIVE · Fase 2 — Avatares en Supabase Storage
-- Bucket público de lectura `avatars`. Cada persona solo puede
-- subir, reemplazar o borrar objetos dentro de su carpeta
-- `<auth.uid()>/`, que es donde el frontend guarda `avatar.jpg`.
-- Idempotente: se puede aplicar varias veces sin romper nada.
-- ============================================================

-- Bucket de avatares: lectura pública, máximo 2 MB, solo JPEG/PNG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Lectura pública de cualquier avatar.
drop policy if exists "avatars_lectura" on storage.objects;
create policy "avatars_lectura" on storage.objects for select
  using (bucket_id = 'avatars');
comment on policy "avatars_lectura" on storage.objects is
  'Cualquiera puede leer las fotos de perfil del bucket avatars';

-- Subida: solo a la carpeta propia `<uid>/...`.
drop policy if exists "avatars_sube_propia" on storage.objects;
create policy "avatars_sube_propia" on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
comment on policy "avatars_sube_propia" on storage.objects is
  'Cada usuario solo puede subir avatares dentro de su propia carpeta';

-- Reemplazo (upsert): solo archivos propios.
drop policy if exists "avatars_actualiza_propia" on storage.objects;
create policy "avatars_actualiza_propia" on storage.objects for update
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
comment on policy "avatars_actualiza_propia" on storage.objects is
  'Cada usuario solo puede reemplazar sus propios avatares';

-- Borrado: solo archivos propios.
drop policy if exists "avatars_borra_propia" on storage.objects;
create policy "avatars_borra_propia" on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
comment on policy "avatars_borra_propia" on storage.objects is
  'Cada usuario solo puede borrar sus propios avatares';
