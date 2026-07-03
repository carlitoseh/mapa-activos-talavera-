// =============================================================
//  CONFIGURACIÓN DE LA APLICACIÓN
//  Edita este archivo con los datos de tu proyecto Supabase.
// =============================================================

export const CONFIG = {
  // ---- Supabase ----
  // Los encuentras en tu proyecto: Settings → API
  // (La "anon key" es pública y segura de exponer: los datos están
  //  protegidos por las políticas RLS de la base de datos.)
  supabaseUrl: "https://iypgfgupagspsdwtzpjg.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml5cGdmZ3VwYWdzcHNkd3R6cGpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwNzI0NTIsImV4cCI6MjA5ODY0ODQ1Mn0.sCXiD2b6HQ-N3ramq7kl_qtKSzK1bE8iuaVVoLi5IJY",

  // ---- Mapa ----
  map: {
    areaName: "Área de Salud de Talavera de la Reina",
    center: [39.9635, -4.8303], // Talavera de la Reina (Toledo)
    zoom: 10,
  },
};

// =============================================================
//  ZONAS BÁSICAS DE SALUD del Área de Talavera de la Reina
//  (puedes editar, añadir o quitar zonas libremente)
// =============================================================
export const ZONAS_BASICAS = [
  "Talavera 1 - Centro",
  "Talavera 2 - La Estación",
  "Talavera 3 - Río Tajo",
  "Talavera 4 - La Algodonera",
  "Aldeanueva de San Bartolomé",
  "Belvís de la Jara",
  "Castillo de Bayuela (Sierra de San Vicente)",
  "Cebolla",
  "La Nava de Ricomalillo",
  "La Pueblanueva",
  "Los Navalmorales",
  "Navamorcuende",
  "Oropesa",
  "El Puente del Arzobispo",
  "Santa Olalla",
  "Velada",
];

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
