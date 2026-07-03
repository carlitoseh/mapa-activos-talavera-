-- =============================================================
--  ESQUEMA DE BASE DE DATOS  ·  Mapa de Activos Comunitarios
--  Ejecuta este script en:  Supabase → SQL Editor → New query
-- =============================================================

-- Tabla principal de recursos comunitarios
create table if not exists public.recursos (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  tipo              text not null,          -- clave del tipo (ver js/config.js)
  descripcion       text,
  municipio         text,
  direccion         text,
  telefono          text,
  email             text,
  web               text,
  lat               double precision not null,
  lng               double precision not null,
  creado_por        uuid references auth.users(id) default auth.uid(),
  creado_por_email  text,
  created_at        timestamptz default now()
);

-- Activar seguridad a nivel de fila (RLS)
alter table public.recursos enable row level security;

-- --------- POLÍTICAS DE ACCESO ---------

-- 1) CONSULTAR: lectura pública (cualquiera puede ver el mapa)
--    Si prefieres que sólo los profesionales logueados puedan consultar,
--    cambia  "using (true)"  por  "to authenticated using (true)".
drop policy if exists "Lectura publica recursos" on public.recursos;
create policy "Lectura publica recursos"
  on public.recursos for select
  using (true);

-- 2) AÑADIR: sólo usuarios autenticados (profesionales habilitados)
drop policy if exists "Insertar recursos autenticados" on public.recursos;
create policy "Insertar recursos autenticados"
  on public.recursos for insert
  to authenticated
  with check (auth.uid() = creado_por);

-- 3) EDITAR: sólo el profesional que lo creó
drop policy if exists "Editar recursos propios" on public.recursos;
create policy "Editar recursos propios"
  on public.recursos for update
  to authenticated
  using (auth.uid() = creado_por)
  with check (auth.uid() = creado_por);

-- 4) BORRAR: sólo el profesional que lo creó
drop policy if exists "Borrar recursos propios" on public.recursos;
create policy "Borrar recursos propios"
  on public.recursos for delete
  to authenticated
  using (auth.uid() = creado_por);

-- Índice para acelerar el orden por fecha
create index if not exists recursos_created_at_idx
  on public.recursos (created_at desc);
