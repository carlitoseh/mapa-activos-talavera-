import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { CONFIG } from "./config.js";

export const supabase = createClient(
  CONFIG.supabaseUrl,
  CONFIG.supabaseAnonKey
);

// Aviso claro si aún no se han configurado las credenciales
export const supabaseConfigurado =
  !CONFIG.supabaseUrl.includes("TU-PROYECTO") &&
  !CONFIG.supabaseAnonKey.includes("TU-ANON-KEY");
