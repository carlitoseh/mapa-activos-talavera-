-- =============================================================
--  MIGRACIÓN: perfil de profesional + transferencia de recursos
--  Ejecútalo en Supabase → SQL Editor (una sola vez) si ya tenías
--  la base de datos creada.
-- =============================================================

-- 1) Tabla de profesionales (perfiles) para poder elegir destinatario
create table if not exists public.profesionales (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  nombre      text,
  created_at  timestamptz default now()
);

alter table public.profesionales enable row level security;

drop policy if exists "Leer profesionales autenticados" on public.profesionales;
create policy "Leer profesionales autenticados"
  on public.profesionales for select
  to authenticated
  using (true);

drop policy if exists "Editar mi perfil" on public.profesionales;
create policy "Editar mi perfil"
  on public.profesionales for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2) Alta automática de profesional al crear un usuario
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

-- 3) Rellenar con los usuarios que YA existían
insert into public.profesionales (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- 4) Permitir la TRANSFERENCIA: el propietario actual puede reasignar el
--    recurso a otro profesional (traslado, baja o fin de contrato).
drop policy if exists "Editar recursos propios" on public.recursos;
create policy "Editar recursos propios"
  on public.recursos for update
  to authenticated
  using (auth.uid() = creado_por)
  with check (true);
