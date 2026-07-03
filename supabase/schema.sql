-- =============================================================
--  ESQUEMA DE BASE DE DATOS  ·  Mapa de Activos Comunitarios
--  Ejecuta este script en:  Supabase → SQL Editor → New query
-- =============================================================

-- Tabla principal de recursos comunitarios
create table if not exists public.recursos (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  tipo              text not null,          -- clave del tipo (ver js/config.js)
  zona_basica       text,                   -- zona básica de salud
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

-- 3) EDITAR: sólo el profesional que lo creó.
--    "using" limita a que sólo el propietario actual pueda editar la fila.
--    "with check (true)" permite además REASIGNAR el recurso a otro profesional
--    (transferencia por traslado, baja o fin de contrato).
drop policy if exists "Editar recursos propios" on public.recursos;
create policy "Editar recursos propios"
  on public.recursos for update
  to authenticated
  using (auth.uid() = creado_por)
  with check (true);

-- 4) BORRAR: sólo el profesional que lo creó
drop policy if exists "Borrar recursos propios" on public.recursos;
create policy "Borrar recursos propios"
  on public.recursos for delete
  to authenticated
  using (auth.uid() = creado_por);

-- Índice para acelerar el orden por fecha
create index if not exists recursos_created_at_idx
  on public.recursos (created_at desc);


-- =============================================================
--  PROFESIONALES (perfiles) — necesario para las transferencias
-- =============================================================
create table if not exists public.profesionales (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  nombre      text,
  created_at  timestamptz default now()
);

alter table public.profesionales enable row level security;

-- Cualquier profesional autenticado puede ver la lista (para elegir a quién
-- transferir un recurso).
drop policy if exists "Leer profesionales autenticados" on public.profesionales;
create policy "Leer profesionales autenticados"
  on public.profesionales for select
  to authenticated
  using (true);

-- Cada profesional puede editar su propio nombre de perfil.
drop policy if exists "Editar mi perfil" on public.profesionales;
create policy "Editar mi perfil"
  on public.profesionales for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Alta automática en "profesionales" cada vez que se crea un usuario.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profesionales (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Rellenar con los usuarios que ya existían antes de crear el trigger.
insert into public.profesionales (id, email)
select id, email from auth.users
on conflict (id) do nothing;
