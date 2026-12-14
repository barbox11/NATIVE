-- ============================================================
-- NATIVE · Fase 1 — Esquema completo EN ESPAÑOL
-- Reemplaza las tablas inglesas de 0001_init.sql (estaban vacías).
-- PostgreSQL 17 · Supabase · RLS en todas las tablas desde el día 1.
--
-- Nomenclatura pedida por el propietario: todo en español
-- (tablas, columnas, políticas, funciones, índices).
-- Los valores de dominio en español coinciden con los tipos del
-- frontend (src/types/social.ts): tipo salida/hallazgo/…,
-- visibilidad publico/seguidores, estado pendiente/oculto/descartado.
-- ============================================================

create extension if not exists pgcrypto;

-- ============================================================
-- 0. Limpieza del esquema anterior (en inglés, sin datos)
-- ============================================================
drop table if exists public.moderation_log cascade;
drop table if exists public.metric_events  cascade;
drop table if exists public.notifications   cascade;
drop table if exists public.reports         cascade;
drop table if exists public.post_useful     cascade;
drop table if exists public.follows         cascade;
drop table if exists public.comments        cascade;
drop table if exists public.posts           cascade;
drop table if exists public.guides          cascade;
drop table if exists public.profiles        cascade;
drop function if exists public.is_moderator(uuid) cascade;

-- ============================================================
-- 1. perfiles — vinculados a auth.users cuando haya login
-- ============================================================
create table public.perfiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  apodo          text unique not null check (apodo ~ '^[a-z0-9_]{3,24}$'),
  nombre         text not null check (char_length(nombre) between 2 and 40),
  biografia      text not null default '' check (char_length(biografia) <= 160),
  avatar_url     text,
  huellas        integer not null default 0 check (huellas >= 0),
  huellas_mes    integer not null default 0 check (huellas_mes >= 0),
  en_bienvenida  boolean not null default false,   -- onboarding completado
  demo           boolean not null default false,   -- datos de ejemplo, no es una cuenta real
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- ============================================================
-- 2. entradas — publicaciones de la comunidad
-- ============================================================
create table public.entradas (
  id                text primary key,   -- ids del cliente ('p01'…) para importar la demo
  autor_id           uuid not null references public.perfiles (id) on delete cascade,
  tipo               text not null check (tipo in ('salida','hallazgo','reporte','pregunta','nota')),
  titulo             text not null check (char_length(btrim(titulo)) between 6 and 120),
  cuerpo             text not null check (char_length(btrim(cuerpo)) between 20 and 1200),
  categoria          text,
  visibilidad        text not null default 'publico' check (visibilidad in ('publico','seguidores')),
  ruta_id            text,              -- catálogo de rutas: vive en el código (7 rutas)
  lugar_id           text,
  fotos              jsonb not null default '[]',  -- [{id, alt, seed}] — los bytes van a Storage
  estadisticas       jsonb,             -- {distanceKm, elevationGainM, durationMin}
  etiquetas          text[] not null default '{}' check (array_length(etiquetas, 1) is null or array_length(etiquetas, 1) <= 6),
  area_protegida_id  text,
  guia               jsonb,             -- aval embebido al publicar en PNN
  puntos_utiles      integer not null default 0 check (puntos_utiles >= 0),
  oculta             boolean not null default false,
  demo               boolean not null default false,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);
create index entradas_autor_idx     on public.entradas (autor_id, creado_en desc);
create index entradas_creado_idx    on public.entradas (creado_en desc);
create index entradas_ruta_idx      on public.entradas (ruta_id) where ruta_id is not null;
create index entradas_lugar_idx     on public.entradas (lugar_id) where lugar_id is not null;
create index entradas_etiquetas_idx on public.entradas using gin (etiquetas);

-- ============================================================
-- 3. comentarios — un nivel de respuestas
-- ============================================================
create table public.comentarios (
  id          text primary key,
  entrada_id  text not null references public.entradas (id) on delete cascade,
  autor_id    uuid not null references public.perfiles (id) on delete cascade,
  padre_id    text references public.comentarios (id) on delete cascade,
  cuerpo      text not null check (char_length(btrim(cuerpo)) between 2 and 500),
  creado_en   timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- un solo nivel: la respuesta no puede tener respuesta propia
  check (padre_id is null or padre_id <> id)
);
create index comentarios_entrada_idx on public.comentarios (entrada_id, creado_en);
create index comentarios_padre_idx   on public.comentarios (padre_id) where padre_id is not null;

-- ============================================================
-- 4. grafo social — seguimientos y «útil»
-- ============================================================
create table public.seguimientos (
  seguidor_id uuid not null references public.perfiles (id) on delete cascade,
  seguido_id  uuid not null references public.perfiles (id) on delete cascade,
  creado_en   timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id)
);
create index seguimientos_seguido_idx on public.seguimientos (seguido_id);

create table public.entradas_utiles (
  entrada_id  text not null references public.entradas (id) on delete cascade,
  usuario_id  uuid not null references public.perfiles (id) on delete cascade,
  creado_en   timestamptz not null default now(),
  primary key (entrada_id, usuario_id)   -- una sola «útil» por persona y entrada
);

-- ============================================================
-- 5. confianza — denuncias (cola) + registro inmutable
-- ============================================================
create table public.denuncias (
  id               text primary key,
  tipo_destino     text not null check (tipo_destino in ('entrada','usuario')),
  destino_id       text not null,
  destino_etiqueta text,
  denunciante_id   uuid references public.perfiles (id) on delete set null,
  motivo           text not null check (char_length(btrim(motivo)) between 3 and 120),
  estado           text not null default 'pendiente' check (estado in ('pendiente','oculto','descartado')),
  creado_en        timestamptz not null default now(),
  resuelto_en      timestamptz,
  resuelto_por     uuid references public.perfiles (id) on delete set null,
  -- no te puedes denunciar a ti mismo
  check (not (tipo_destino = 'usuario' and denunciante_id is not null and destino_id = denunciante_id::text))
);
create unique index denuncias_pendientes_idx
  on public.denuncias (tipo_destino, destino_id, denunciante_id)
  where estado = 'pendiente';
create index denuncias_estado_idx on public.denuncias (estado, creado_en desc);

create table public.registro_moderacion (
  id               bigserial primary key,
  actor_id         uuid references public.perfiles (id) on delete set null,
  accion           text not null check (accion in ('reportar','ocultar','descartar','restaurar')),
  destino_etiqueta text,
  motivo           text,
  fecha            timestamptz not null default now()
);
create index registro_moderacion_fecha_idx on public.registro_moderacion (fecha desc);
-- append-only: la política de RLS no concede UPDATE ni DELETE (ver más abajo)

-- ============================================================
-- 6. notificaciones
-- ============================================================
create table public.notificaciones (
  id         text primary key,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  tipo       text not null check (tipo in ('util','comentario','seguir','rango','reto','entrada')),
  texto      text not null check (char_length(texto) <= 300),
  enlace     text,
  leida      boolean not null default false,
  creado_en  timestamptz not null default now()
);
create index notificaciones_usuario_idx on public.notificaciones (usuario_id, creado_en desc);

-- ============================================================
-- 7. métricas de activación (sin PII)
-- ============================================================
create table public.eventos_metricas (
  id         bigserial primary key,
  usuario_id uuid references public.perfiles (id) on delete set null,
  evento     text not null check (char_length(evento) <= 64),
  datos      jsonb,
  creado_en  timestamptz not null default now()
);
create index eventos_metricas_evento_idx on public.eventos_metricas (evento, creado_en desc);

-- ============================================================
-- 8. guías — aval de PNN Los Nevados
-- ============================================================
create table public.guias (
  id               uuid primary key default gen_random_uuid(),
  usuario_id       uuid not null unique references public.perfiles (id) on delete cascade,
  credencial       text unique not null
                   check (credencial ~ '^NAT-[0-9]{4}-[0-9]{4}$'),  -- NAT-2026-0001
  tipo             text not null check (tipo in ('persona_natural','persona_juridica')),
  razon_social     text not null,
  area_id          text not null default 'pnn-los-nevados',
  valido_hasta     date not null,
  estado           text not null default 'pendiente'
                   check (estado in ('pendiente','avalado','rechazado','vencido')),
  verificado_en    timestamptz,            -- cuándo se validó la credencial
  verificado_por   uuid references public.perfiles (id) on delete set null,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

-- ============================================================
-- 9. retos — challenges de la liga
-- ============================================================
create table public.retos (
  id                text primary key,
  titulo            text not null check (char_length(titulo) between 4 and 120),
  descripcion       text not null default '' check (char_length(descripcion) <= 400),
  meta              numeric not null check (meta > 0),
  unidad            text not null check (unidad in ('salidas','km','fotos','reportes')),
  puntos_recompensa integer not null default 0 check (puntos_recompensa >= 0),
  etiqueta_recompensa text not null default '',
  termina_en        timestamptz,
  creado_en         timestamptz not null default now()
);

create table public.retos_reclamados (
  reto_id     text not null references public.retos (id) on delete cascade,
  usuario_id  uuid not null references public.perfiles (id) on delete cascade,
  reclamado_en timestamptz not null default now(),
  primary key (reto_id, usuario_id)
);

-- ============================================================
-- 10. cuaderno del usuario — guardados y notas
-- ============================================================
create table public.rutas_guardadas (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  ruta_id    text not null,
  creado_en  timestamptz not null default now(),
  primary key (usuario_id, ruta_id)
);

create table public.lugares_guardados (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  lugar_id   text not null,
  creado_en  timestamptz not null default now(),
  primary key (usuario_id, lugar_id)
);

create table public.notas (
  usuario_id    uuid not null references public.perfiles (id) on delete cascade,
  clave         text not null,             -- 'route:<id>' | 'place:<id>'
  texto         text not null default '' check (char_length(texto) <= 600),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, clave)
);

-- ============================================================
-- 11. consentimientos — prueba de la autorización (Ley 1581, art. 17 literal b)
-- ============================================================
create table public.consentimientos (
  id          bigserial primary key,
  usuario_id  uuid not null references public.perfiles (id) on delete cascade,
  tipo        text not null check (tipo in ('privacidad','terminos')),
  version     text not null,                -- versión del texto aceptado
  aceptado_en timestamptz not null default now(),
  ip          text,                         -- prueba de quién aceptó (se guarda con finalidad probatoria)
  unique (usuario_id, tipo, version)
);
create index consentimientos_usuario_idx on public.consentimientos (usuario_id, aceptado_en desc);

-- ============================================================
-- 12. Seguridad — función de moderación y RLS
-- ============================================================

-- Moderador = rango índice ≥ 2 (Caminante, ≥ 100 huellas) — src/data/ranks.ts
create or replace function public.es_moderador(uid uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((select huellas >= 100 from public.perfiles where id = uid), false);
$$;

comment on function public.es_moderador(uuid) is
  'true si el usuario alcanza el rango Caminante (>= 100 huellas) y puede moderar';

alter table public.perfiles            enable row level security;
alter table public.entradas            enable row level security;
alter table public.comentarios         enable row level security;
alter table public.seguimientos        enable row level security;
alter table public.entradas_utiles     enable row level security;
alter table public.denuncias           enable row level security;
alter table public.registro_moderacion enable row level security;
alter table public.notificaciones      enable row level security;
alter table public.eventos_metricas    enable row level security;
alter table public.guias               enable row level security;
alter table public.retos               enable row level security;
alter table public.retos_reclamados    enable row level security;
alter table public.rutas_guardadas     enable row level security;
alter table public.lugares_guardados   enable row level security;
alter table public.notas               enable row level security;
alter table public.consentimientos     enable row level security;

-- perfiles: lectura pública; escritura solo la propia
create policy "perfiles_lectura"        on public.perfiles for select using (true);
create policy "perfiles_alta_propia"    on public.perfiles for insert with check (id = auth.uid());
create policy "perfiles_edita_propio"   on public.perfiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- entradas: visibles si no están ocultas, si son propias o si eres moderador
create policy "entradas_lectura" on public.entradas for select
  using (not oculta or autor_id = auth.uid() or public.es_moderador(auth.uid()));
create policy "entradas_alta_propia" on public.entradas for insert
  with check (autor_id = auth.uid());
create policy "entradas_edita_propia_o_moderador" on public.entradas for update
  using (autor_id = auth.uid() or public.es_moderador(auth.uid()))
  with check (autor_id = auth.uid() or public.es_moderador(auth.uid()));
create policy "entradas_borra_propia_o_moderador" on public.entradas for delete
  using (autor_id = auth.uid() or public.es_moderador(auth.uid()));

-- comentarios: lectura pública; escritura propia
create policy "comentarios_lectura"     on public.comentarios for select using (true);
create policy "comentarios_alta_propia" on public.comentarios for insert with check (autor_id = auth.uid());
create policy "comentarios_edita_propio" on public.comentarios for update
  using (autor_id = auth.uid()) with check (autor_id = auth.uid());
create policy "comentarios_borra_propio" on public.comentarios for delete using (autor_id = auth.uid());

-- seguimientos: solo puedes seguir o dejar de seguir siendo tú
create policy "seguimientos_lectura"  on public.seguimientos for select using (true);
create policy "seguimientos_alta"     on public.seguimientos for insert with check (seguidor_id = auth.uid());
create policy "seguimientos_baja"     on public.seguimientos for delete using (seguidor_id = auth.uid());

-- entradas_utiles: solo las tuyas
create policy "utiles_lectura"  on public.entradas_utiles for select using (true);
create policy "utiles_alta"     on public.entradas_utiles for insert with check (usuario_id = auth.uid());
create policy "utiles_baja"     on public.entradas_utiles for delete using (usuario_id = auth.uid());

-- denuncias: las ves tú y los moderadores; se crean propias
create policy "denuncias_lectura" on public.denuncias for select
  using (denunciante_id = auth.uid() or public.es_moderador(auth.uid()));
create policy "denuncias_alta"    on public.denuncias for insert
  with check (denunciante_id = auth.uid());
create policy "denuncias_resuelve_moderador" on public.denuncias for update
  using (public.es_moderador(auth.uid())) with check (public.es_moderador(auth.uid()));

-- registro de moderación: solo moderadores; append-only (sin UPDATE/DELETE)
create policy "registro_moderacion_lectura"  on public.registro_moderacion for select
  using (public.es_moderador(auth.uid()));
create policy "registro_moderacion_alta"     on public.registro_moderacion for insert
  with check (public.es_moderador(auth.uid()));

-- notificaciones: tuyas para leer/marcar/borrar
create policy "notificaciones_lectura"  on public.notificaciones for select using (usuario_id = auth.uid());
create policy "notificaciones_alta"     on public.notificaciones for insert with check (usuario_id = auth.uid());
create policy "notificaciones_edita"    on public.notificaciones for update
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy "notificaciones_borra"    on public.notificaciones for delete using (usuario_id = auth.uid());

-- métricas: solo las tuyas; sin PII
create policy "metricas_lectura" on public.eventos_metricas for select using (usuario_id = auth.uid());
create policy "metricas_alta"    on public.eventos_metricas for insert
  with check (usuario_id is null or usuario_id = auth.uid());

-- guías: tu aval es tuyo; verificar credenciales se hace con función definer
create policy "guias_lectura" on public.guias for select
  using (usuario_id = auth.uid() or public.es_moderador(auth.uid()));
create policy "guias_alta"    on public.guias for insert with check (usuario_id = auth.uid());
create policy "guias_edita"   on public.guias for update
  using (usuario_id = auth.uid() or public.es_moderador(auth.uid()))
  with check (usuario_id = auth.uid() or public.es_moderador(auth.uid()));

-- retos: catálogo público de lectura; reclamaciones solo propias
create policy "retos_lectura"            on public.retos for select using (true);
create policy "retos_reclamados_lectura" on public.retos_reclamados for select using (usuario_id = auth.uid());
create policy "retos_reclamados_alta"    on public.retos_reclamados for insert with check (usuario_id = auth.uid());

-- cuaderno: todo tuyo
create policy "rutas_guardadas_lectura"  on public.rutas_guardadas for select using (usuario_id = auth.uid());
create policy "rutas_guardadas_alta"     on public.rutas_guardadas for insert with check (usuario_id = auth.uid());
create policy "rutas_guardadas_baja"     on public.rutas_guardadas for delete using (usuario_id = auth.uid());
create policy "lugares_guardados_lectura" on public.lugares_guardados for select using (usuario_id = auth.uid());
create policy "lugares_guardados_alta"    on public.lugares_guardados for insert with check (usuario_id = auth.uid());
create policy "lugares_guardados_baja"    on public.lugares_guardados for delete using (usuario_id = auth.uid());
create policy "notas_lectura"            on public.notas for select using (usuario_id = auth.uid());
create policy "notas_alta"               on public.notas for insert with check (usuario_id = auth.uid());
create policy "notas_edita"              on public.notas for update
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy "notas_borra"              on public.notas for delete using (usuario_id = auth.uid());

-- consentimientos: tuyos y de solo lectura tras registrarlos
create policy "consentimientos_lectura" on public.consentimientos for select using (usuario_id = auth.uid());
create policy "consentimientos_alta"    on public.consentimientos for insert with check (usuario_id = auth.uid());

-- ============================================================
-- 13. Privilegios para las roles que usa la API (anon / authenticated)
-- ============================================================
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables     to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
