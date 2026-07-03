// =============================================================
//  CONFIGURACIÓN DE LA APLICACIÓN
//  Edita este archivo con los datos de tu proyecto Supabase.
// =============================================================

export const CONFIG = {
  // ---- Supabase ----
  // Los encuentras en tu proyecto: Settings → API
  // (La "anon key" es pública y segura de exponer: los datos están
  //  protegidos por las políticas RLS de la base de datos.)
  supabaseUrl: "https://TU-PROYECTO.supabase.co",
  supabaseAnonKey: "TU-ANON-KEY-AQUI",

  // ---- Mapa ----
  map: {
    areaName: "Área de Salud de Talavera de la Reina",
    center: [39.9635, -4.8303], // Talavera de la Reina (Toledo)
    zoom: 10,
  },
};

// =============================================================
//  TIPOS DE ACTIVO COMUNITARIO
//  (la "clave" se guarda en la base de datos; edítalos si quieres)
// =============================================================
export const TIPOS = {
  asociaciones: {
    label: "Asociaciones y ONG",
    color: "#8e44ad",
    icon: "🤝",
  },
  salud_deporte: {
    label: "Salud y deporte",
    color: "#27ae60",
    icon: "🏃",
  },
  cultura_educacion: {
    label: "Cultura y educación",
    color: "#2980b9",
    icon: "📚",
  },
  servicios_sociales: {
    label: "Servicios sociales",
    color: "#e67e22",
    icon: "🏥",
  },
};
