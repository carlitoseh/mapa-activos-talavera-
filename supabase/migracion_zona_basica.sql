-- =============================================================
--  MIGRACIÓN: añadir la columna "zona_basica" a una tabla ya creada
--  Ejecuta esto en Supabase → SQL Editor si ya tenías la tabla
--  "recursos" creada antes de añadir el desplegable de zona básica.
-- =============================================================

alter table public.recursos
  add column if not exists zona_basica text;
