-- ============================================================
-- NATIVE · Esquema inicial (Fase 0 backend)
-- Ejecutado en el proyecto Supabase (PostgreSQL 17)
-- Seguridad: RLS en todas las tablas desde el día 1.
-- Nota: el catálogo de rutas/lugares vive en el código (7 rutas,
-- test routes.test.ts) y el Cuaderno sigue local por ahora.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- perfiles (vinculados a auth.users cuando haya login)
-- ------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  handle         text unique not null check (handle ~ '^[a-z0-9_]{3,24}$'),
  name           text not null,
  bio            text not null default '',
  avatar_url     text,
  huellas        integer not null default 0,
  monthly_huellas integer not null default 0,
  onboarded      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ------------------------------------------------------------
-- entradas de la comunidad
-- ------------------------------------------------------------
create table public.posts (
  id                text primary key,          -- ids del cliente ('p01'…) para importar la demo
  author_id         uuid not null references public.profiles (id) on delete cascade,
  type              text not null check (type in ('salida','hallazgo','reporte','pregunta','nota')),
  title             text not null check (char_length(title) between 6 and 120),
  body              text not null check (char_length(body) >= 20),
  category          text,
  visibility        text not null default 'publico' check (visibility in ('publico','seguidores')),
  route_id          text,
  place_id          text,
  photos            jsonb not null default '[]',  -- [{id, alt, seed}] — los bytes van a Storage
  stats             jsonb,
  tags              text[] not null default '{}',
  protected_area_id text,
  guide             jsonb,                        -- aval embebido al publicar en PNN
  useful_points     integer not null default 0,
  hidden            boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index posts_author_idx   on public.posts (author_id, created_at desc);
create index posts_created_idx  on public.posts (created_at desc);
create index posts_route_idx    on public.posts (route_id) where route_id is not null;
create index posts_place_idx    on public.posts (place_id) where place_id is not null;
create index posts_tags_idx     on public.posts using gin (tags);

-- ------------------------------------------------------------
-- comentarios (un nivel de respuestas)
-- ------------------------------------------------------------
create table public.comments (
  id         text primary key,
  post_id    text not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  parent_id  text references public.comments (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 2 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_post_idx   on public.comments (post_id, created_at);
create index comments_parent_idx on public.comments (parent_id) where parent_id is not null;

-- ------------------------------------------------------------
-- grafo social
-- ------------------------------------------------------------
create table public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

create table public.post_useful (
  post_id    text not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ------------------------------------------------------------
-- confianza: reportes (cola) + registro inmutable de decisiones
-- ------------------------------------------------------------
create table public.reports (
  id           text primary key,
  target_kind  text not null check (target_kind in ('post','user')),
  target_id    text not null,
  target_label text,
  reporter_id  uuid references public.profiles (id) on delete set null,
  reason       text not null,
  status       text not null default 'pendiente' check (status in ('pendiente','oculto','descartado')),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  resolved_by  uuid references public.profiles (id) on delete set null
);
create index reports_status_idx on public.reports (status, created_at desc);

create table public.moderation_log (
  id           bigserial primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null check (action in ('reportar','ocultar','descartar','restaurar')),
  target_label text,
  reason       text,
  at           timestamptz not null default now()
);

-- ------------------------------------------------------------
-- notificaciones (acuses: seguir, reporte, moderación…)
-- ------------------------------------------------------------
create table public.notifications (
  id         text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null,
  text       text not null,
  href       text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ------------------------------------------------------------
-- métricas de activación (sin PII)
-- ------------------------------------------------------------
create table public.metric_events (
  id         bigserial primary key,
  user_id    uuid references public.profiles (id) on delete set null,
  event      text not null,
  payload    jsonb,
  created_at timestamptz not null default now()
);
create index metric_events_event_idx on public.metric_events (event, created_at desc);

-- ------------------------------------------------------------
-- aval de guía (credenciales PNN Los Nevados)
-- ------------------------------------------------------------
create table public.guides (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references public.profiles (id) on delete cascade,
  credential_id  text unique not null,          -- 'NAT-2026-0001'
  kind           text not null check (kind in ('persona_natural','empresa')),
  legal_name     text not null,
  area_id        text not null,                 -- 'pnn-los-nevados'
  valid_until    date not null,
  status         text not null default 'pendiente' check (status in ('pendiente','avalado','rechazado')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ============================================================
-- Seguridad
-- ============================================================

-- Moderador = rango índice ≥ 2 (Caminante) según src/data/ranks.ts
create or replace function public.is_moderator(uid uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((select huellas >= 100 from public.profiles where id = uid), false);
$$;

alter table public.profiles        enable row level security;
alter table public.posts           enable row level security;
alter table public.comments        enable row level security;
alter table public.follows         enable row level security;
alter table public.post_useful     enable row level security;
alter table public.reports         enable row level security;
alter table public.moderation_log  enable row level security;
alter table public.notifications   enable row level security;
alter table public.metric_events   enable row level security;
alter table public.guides          enable row level security;

-- profiles: lectura pública; escritura solo la propia
create policy "profiles_select"   on public.profiles for select using (true);
create policy "profiles_insert"   on public.profiles for insert with check (id = auth.uid());
create policy "profiles_update"   on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- posts: visibles si no están ocultos, si es propio, o si hay moderación
create policy "posts_select" on public.posts for select
  using (not hidden or author_id = auth.uid() or public.is_moderator(auth.uid()));
create policy "posts_insert" on public.posts for insert
  with check (author_id = auth.uid());
create policy "posts_update" on public.posts for update
  using (author_id = auth.uid() or public.is_moderator(auth.uid()))
  with check (author_id = auth.uid() or public.is_moderator(auth.uid()));
create policy "posts_delete" on public.posts for delete
  using (author_id = auth.uid() or public.is_moderator(auth.uid()));

-- comentarios: lectura pública; escritura propia
create policy "comments_select" on public.comments for select using (true);
create policy "comments_insert" on public.comments for insert with check (author_id = auth.uid());
create policy "comments_update" on public.comments for update
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "comments_delete" on public.comments for delete using (author_id = auth.uid());

-- follows: lectura pública; solo puedes seguir/dejar de seguir siendo tú
create policy "follows_select" on public.follows for select using (true);
create policy "follows_insert" on public.follows for insert with check (follower_id = auth.uid());
create policy "follows_delete" on public.follows for delete using (follower_id = auth.uid());

-- post_useful
create policy "useful_select" on public.post_useful for select using (true);
create policy "useful_insert" on public.post_useful for insert with check (user_id = auth.uid());
create policy "useful_delete" on public.post_useful for delete using (user_id = auth.uid());

-- reportes: los ve el reporter y los moderadores; se crean propios
create policy "reports_select" on public.reports for select
  using (reporter_id = auth.uid() or public.is_moderator(auth.uid()));
create policy "reports_insert" on public.reports for insert with check (reporter_id = auth.uid());
create policy "reports_update" on public.reports for update
  using (public.is_moderator(auth.uid())) with check (public.is_moderator(auth.uid()));

-- registro de moderación: solo moderadores (append-only por aplicación)
create policy "modlog_select" on public.moderation_log for select using (public.is_moderator(auth.uid()));
create policy "modlog_insert" on public.moderation_log for insert with check (public.is_moderator(auth.uid()));

-- notificaciones: tuyas para leer/marcar.
-- (insert de terceros, p. ej. "X te siguió", se endurecerá con una función definer en la Fase 1)
create policy "notif_select" on public.notifications for select using (user_id = auth.uid());
create policy "notif_insert" on public.notifications for insert with check (auth.uid() is not null);
create policy "notif_update" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notif_delete" on public.notifications for delete using (user_id = auth.uid());

-- métricas: solo las tuyas; sin PII
create policy "metrics_select" on public.metric_events for select using (user_id = auth.uid());
create policy "metrics_insert" on public.metric_events for insert
  with check (user_id is null or user_id = auth.uid());

-- guías: el aval es tuyo; el resto (comprobar aval) se hará con función definer
create policy "guides_select" on public.guides for select
  using (user_id = auth.uid() or public.is_moderator(auth.uid()));
create policy "guides_insert" on public.guides for insert with check (user_id = auth.uid());
create policy "guides_update" on public.guides for update
  using (user_id = auth.uid() or public.is_moderator(auth.uid()))
  with check (user_id = auth.uid() or public.is_moderator(auth.uid()));

-- ============================================================
-- Privilegios para las roles que usa la API (anon / authenticated)
-- ============================================================
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables     to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
