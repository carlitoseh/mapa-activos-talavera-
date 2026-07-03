import { CONFIG, TIPOS, ZONAS_BASICAS } from "./config.js";
import { supabase, supabaseConfigurado } from "./supabaseClient.js";

// =============================================================
//  ESTADO GLOBAL
// =============================================================
const state = {
  user: null,
  recursos: [],
  filtrosTipo: new Set(Object.keys(TIPOS)), // todos activos al inicio
  filtroZona: "", // "" = todas las zonas básicas
  busqueda: "",
  map: null,
  mapAnadir: null,
  markers: new Map(), // id -> marker
  markerLayer: null,
  marcadorNuevo: null, // marcador temporal en "añadir"
  editandoId: null, // id del recurso en edición (null = añadir nuevo)
  profesionales: [], // lista de profesionales (para transferencias)
  transfiriendo: null, // recurso que se está transfiriendo
};

// Atajos DOM
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// =============================================================
//  ARRANQUE
// =============================================================
document.addEventListener("DOMContentLoaded", init);

async function init() {
  $("#area-name").textContent = CONFIG.map.areaName;
  document.title = `Mapa de Activos Comunitarios · ${CONFIG.map.areaName}`;

  construirFiltros();
  construirFiltroZona();
  construirSelectTipos();
  construirSelectZonas();
  initMapaConsultar();
  registrarEventos();

  if (!supabaseConfigurado) {
    avisarSinConfigurar();
    return;
  }

  // Sesión actual + escucha de cambios
  const { data } = await supabase.auth.getSession();
  aplicarSesion(data.session?.user ?? null);
  supabase.auth.onAuthStateChange((_ev, session) => {
    aplicarSesion(session?.user ?? null);
  });

  await cargarRecursos();
}

function avisarSinConfigurar() {
  const aviso =
    "⚠️ La app aún no está conectada a Supabase. Edita js/config.js con la URL y la anon key de tu proyecto (ver README).";
  $("#lista-recursos").innerHTML = `<div class="lista-vacia">${aviso}</div>`;
  console.warn(aviso);
}

// =============================================================
//  NAVEGACIÓN ENTRE VISTAS
// =============================================================
function cambiarVista(vista) {
  $$(".nav-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.view === vista)
  );
  $$(".view").forEach((v) => v.classList.remove("active"));
  $(`#view-${vista}`).classList.add("active");

  if (vista === "anadir") {
    // Redibuja el mapa (Leaflet necesita reflow al mostrarse)
    setTimeout(() => state.mapAnadir?.invalidateSize(), 100);
  } else if (vista === "misrecursos") {
    renderMisRecursos();
  } else {
    setTimeout(() => state.map?.invalidateSize(), 100);
  }
}

// =============================================================
//  MAPAS
// =============================================================
function baseTiles() {
  return L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }
  );
}

function initMapaConsultar() {
  state.map = L.map("map").setView(CONFIG.map.center, CONFIG.map.zoom);
  baseTiles().addTo(state.map);
  state.markerLayer = L.layerGroup().addTo(state.map);
}

function initMapaAnadir() {
  if (state.mapAnadir) return;
  state.mapAnadir = L.map("map-anadir").setView(
    CONFIG.map.center,
    CONFIG.map.zoom
  );
  baseTiles().addTo(state.mapAnadir);

  state.mapAnadir.on("click", (e) => fijarUbicacionNueva(e.latlng));
}

function fijarUbicacionNueva({ lat, lng }, { rellenarDireccion = true } = {}) {
  $("#f-lat").value = lat.toFixed(6);
  $("#f-lng").value = lng.toFixed(6);

  if (state.marcadorNuevo) {
    state.marcadorNuevo.setLatLng([lat, lng]);
  } else {
    state.marcadorNuevo = L.marker([lat, lng], { draggable: true }).addTo(
      state.mapAnadir
    );
    state.marcadorNuevo.on("dragend", (ev) => {
      const p = ev.target.getLatLng();
      $("#f-lat").value = p.lat.toFixed(6);
      $("#f-lng").value = p.lng.toFixed(6);
      rellenarDesdeMapa(p.lat, p.lng, true);
    });
  }
  rellenarDesdeMapa(lat, lng, rellenarDireccion);
}

// Geocodificación INVERSA: coordenadas -> dirección y municipio (Nominatim)
async function rellenarDesdeMapa(lat, lng, rellenarDireccion) {
  const msg = $("#form-msg");
  msg.textContent = "Obteniendo dirección…";
  msg.className = "form-msg";
  try {
    const url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1" +
      `&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { "Accept-Language": "es" } });
    const data = await res.json();
    const a = data.address || {};

    // Municipio / pueblo o ciudad
    const municipio =
      a.city || a.town || a.village || a.municipality || a.hamlet || "";
    if (municipio) $("#f-municipio").value = municipio;

    // Dirección (calle + número)
    if (rellenarDireccion) {
      const calle = a.road || a.pedestrian || a.footway || "";
      const numero = a.house_number ? ", " + a.house_number : "";
      const direccion = calle
        ? calle + numero
        : (data.name || data.display_name || "").split(",")[0];
      if (direccion) $("#f-direccion").value = direccion;
    }
    msg.textContent = "📍 Ubicación fijada. Revisa municipio y dirección.";
    msg.className = "form-msg ok";
  } catch (err) {
    msg.textContent =
      "Ubicación fijada (no se pudo obtener la dirección automática, rellénala a mano).";
    msg.className = "form-msg";
  }
}

// Icono de color según tipo
function iconoTipo(tipoKey) {
  const color = TIPOS[tipoKey]?.color ?? "#555";
  return L.divIcon({
    className: "marcador-tipo",
    html: `<div style="
      background:${color};
      width:20px;height:20px;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      border:2px solid #fff;
      box-shadow:0 1px 4px rgba(0,0,0,.4);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 20],
    popupAnchor: [0, -18],
  });
}

// =============================================================
//  DATOS: cargar recursos
// =============================================================
async function cargarRecursos() {
  const { data, error } = await supabase
    .from("recursos")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    $("#lista-recursos").innerHTML =
      `<div class="lista-vacia">No se pudieron cargar los recursos: ${error.message}</div>`;
    return;
  }
  state.recursos = data || [];
  renderizar();
}

// =============================================================
//  RENDER: filtros, lista y marcadores
// =============================================================
function recursosFiltrados() {
  const q = state.busqueda.trim().toLowerCase();
  return state.recursos.filter((r) => {
    if (!state.filtrosTipo.has(r.tipo)) return false;
    if (state.filtroZona && r.zona_basica !== state.filtroZona) return false;
    if (!q) return true;
    return (
      (r.nombre || "").toLowerCase().includes(q) ||
      (r.municipio || "").toLowerCase().includes(q) ||
      (r.descripcion || "").toLowerCase().includes(q)
    );
  });
}

function renderizar() {
  const lista = recursosFiltrados();
  $("#contador").textContent = lista.length;
  renderLista(lista);
  renderMarcadores(lista);
}

function renderLista(lista) {
  const cont = $("#lista-recursos");
  if (!lista.length) {
    cont.innerHTML = `<div class="lista-vacia">No hay recursos que coincidan.</div>`;
    return;
  }
  cont.innerHTML = "";
  for (const r of lista) {
    const tipo = TIPOS[r.tipo] || { label: r.tipo, color: "#555" };
    const card = document.createElement("div");
    card.className = "recurso-card";
    card.style.borderLeftColor = tipo.color;
    card.innerHTML = `
      <h4>${escapar(r.nombre)}</h4>
      <span class="tipo-label">${tipo.icon || ""} ${escapar(tipo.label)}${
      r.municipio ? " · " + escapar(r.municipio) : ""
    }</span>
      ${r.zona_basica ? `<span class="tipo-label">🩺 ${escapar(r.zona_basica)}</span>` : ""}
      ${r.descripcion ? `<p>${escapar(r.descripcion)}</p>` : ""}
    `;
    card.addEventListener("click", () => {
      cambiarVista("consultar");
      const m = state.markers.get(r.id);
      if (m) {
        state.map.setView(m.getLatLng(), 15);
        m.openPopup();
      }
    });
    cont.appendChild(card);
  }
}

function renderMarcadores(lista) {
  state.markerLayer.clearLayers();
  state.markers.clear();

  for (const r of lista) {
    if (r.lat == null || r.lng == null) continue;
    const marker = L.marker([r.lat, r.lng], { icon: iconoTipo(r.tipo) });
    marker.bindPopup(popupHTML(r));
    marker.on("popupopen", () => activarBorrado(r));
    marker.addTo(state.markerLayer);
    state.markers.set(r.id, marker);
  }
}

function popupHTML(r) {
  const tipo = TIPOS[r.tipo] || { label: r.tipo };
  const lineas = [];
  if (r.zona_basica) lineas.push(`🩺 Zona básica: ${escapar(r.zona_basica)}`);
  if (r.direccion)
    lineas.push(
      `📍 ${escapar(r.direccion)}${r.municipio ? " (" + escapar(r.municipio) + ")" : ""}`
    );
  else if (r.municipio) lineas.push(`📍 ${escapar(r.municipio)}`);
  if (r.telefono) lineas.push(`📞 ${escapar(r.telefono)}`);
  if (r.email)
    lineas.push(`✉️ <a href="mailto:${escapar(r.email)}">${escapar(r.email)}</a>`);
  if (r.web)
    lineas.push(
      `🌐 <a href="${escapar(r.web)}" target="_blank" rel="noopener">Sitio web</a>`
    );

  // Botón borrar sólo si es el creador
  const puedeBorrar = state.user && state.user.id === r.creado_por;

  return `
    <div class="popup-recurso">
      <h4>${escapar(r.nombre)}</h4>
      <span class="tipo-label">${tipo.icon || ""} ${escapar(tipo.label)}</span>
      ${r.descripcion ? `<p>${escapar(r.descripcion)}</p>` : ""}
      ${lineas.length ? `<p>${lineas.join("<br>")}</p>` : ""}
      ${puedeBorrar ? `<button class="popup-del" data-del="${r.id}">Eliminar recurso</button>` : ""}
    </div>`;
}

function activarBorrado(r) {
  const btn = document.querySelector(`.popup-del[data-del="${r.id}"]`);
  if (btn) {
    btn.onclick = () => borrarRecurso(r);
  }
}

async function borrarRecurso(r) {
  if (!confirm(`¿Eliminar "${r.nombre}"? Esta acción no se puede deshacer.`))
    return;
  const { error } = await supabase.from("recursos").delete().eq("id", r.id);
  if (error) {
    alert("No se pudo eliminar: " + error.message);
    return;
  }
  state.recursos = state.recursos.filter((x) => x.id !== r.id);
  renderizar();
}

// =============================================================
//  FILTROS Y SELECT DE TIPOS (UI generada)
// =============================================================
function construirFiltros() {
  const cont = $("#filtros-tipo");
  cont.innerHTML = "";
  for (const [key, t] of Object.entries(TIPOS)) {
    const label = document.createElement("label");
    label.className = "filtro-chip";
    label.innerHTML = `
      <input type="checkbox" value="${key}" checked />
      <span class="color-dot" style="background:${t.color}"></span>
      <span>${t.icon || ""} ${t.label}</span>`;
    label.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) state.filtrosTipo.add(key);
      else state.filtrosTipo.delete(key);
      renderizar();
    });
    cont.appendChild(label);
  }
}

function construirSelectTipos() {
  const sel = $("#f-tipo");
  sel.innerHTML = `<option value="" disabled selected>Selecciona un tipo…</option>`;
  for (const [key, t] of Object.entries(TIPOS)) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = `${t.icon || ""} ${t.label}`;
    sel.appendChild(opt);
  }
}

function construirFiltroZona() {
  const sel = $("#filtro-zona");
  sel.innerHTML = `<option value="">Todas las zonas básicas</option>`;
  for (const z of ZONAS_BASICAS) {
    const opt = document.createElement("option");
    opt.value = z;
    opt.textContent = z;
    sel.appendChild(opt);
  }
}

function construirSelectZonas() {
  const sel = $("#f-zona");
  sel.innerHTML = `<option value="" disabled selected>Selecciona la zona básica…</option>`;
  for (const z of ZONAS_BASICAS) {
    const opt = document.createElement("option");
    opt.value = z;
    opt.textContent = z;
    sel.appendChild(opt);
  }
}

// =============================================================
//  AUTENTICACIÓN
// =============================================================
function aplicarSesion(user) {
  state.user = user;
  const dentro = !!user;

  $("#user-info").classList.toggle("hidden", !dentro);
  $("#btn-login").classList.toggle("hidden", dentro);
  $("#btn-logout").classList.toggle("hidden", !dentro);
  $("#nav-mis").classList.toggle("hidden", !dentro);
  if (dentro) $("#user-info").textContent = `👤 ${user.email}`;

  // Vista añadir: mostrar formulario o bloqueo
  $("#anadir-bloqueado").classList.toggle("hidden", dentro);
  $("#anadir-form-wrap").classList.toggle("hidden", !dentro);

  if (dentro) {
    initMapaAnadir();
    setTimeout(() => state.mapAnadir?.invalidateSize(), 150);
    cargarProfesionales();
  } else {
    // Al cerrar sesión, sal de vistas reservadas y sal del modo edición
    salirModoEdicion();
    state.profesionales = [];
    const vistaActual = document.querySelector(".nav-btn.active")?.dataset.view;
    if (vistaActual !== "consultar") cambiarVista("consultar");
  }

  // Refresca popups (para mostrar/ocultar botón borrar)
  renderizar();
}

async function cargarProfesionales() {
  const { data, error } = await supabase
    .from("profesionales")
    .select("id, email, nombre")
    .order("email");
  if (!error) state.profesionales = data || [];
}

async function login(email, password) {
  const msg = $("#login-msg");
  msg.textContent = "Comprobando…";
  msg.className = "form-msg";
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    msg.textContent = "Credenciales incorrectas o cuenta no habilitada.";
    msg.className = "form-msg error";
    return;
  }
  msg.textContent = "";
  cerrarModal();
}

async function logout() {
  await supabase.auth.signOut();
}

function abrirModal() {
  $("#modal-login").classList.remove("hidden");
  $("#l-email").focus();
}
function cerrarModal() {
  $("#modal-login").classList.add("hidden");
  $("#form-login").reset();
  $("#login-msg").textContent = "";
}

// =============================================================
//  GUARDAR NUEVO RECURSO
// =============================================================
async function guardarRecurso(e) {
  e.preventDefault();
  const msg = $("#form-msg");
  const form = e.target;

  if (!$("#f-lat").value || !$("#f-lng").value) {
    msg.textContent = "Marca la ubicación en el mapa antes de guardar.";
    msg.className = "form-msg error";
    return;
  }

  const datos = {
    nombre: form.nombre.value.trim(),
    tipo: form.tipo.value,
    zona_basica: form.zona_basica.value || null,
    descripcion: form.descripcion.value.trim() || null,
    municipio: form.municipio.value.trim() || null,
    direccion: form.direccion.value.trim() || null,
    telefono: form.telefono.value.trim() || null,
    email: form.email.value.trim() || null,
    web: form.web.value.trim() || null,
    lat: parseFloat($("#f-lat").value),
    lng: parseFloat($("#f-lng").value),
  };

  msg.textContent = "Guardando…";
  msg.className = "form-msg";

  if (state.editandoId) {
    // ---- EDITAR recurso existente ----
    const { data, error } = await supabase
      .from("recursos")
      .update(datos)
      .eq("id", state.editandoId)
      .select()
      .single();

    if (error) {
      msg.textContent = "Error al guardar los cambios: " + error.message;
      msg.className = "form-msg error";
      return;
    }
    const i = state.recursos.findIndex((r) => r.id === state.editandoId);
    if (i !== -1) state.recursos[i] = data;
    msg.textContent = "✅ Cambios guardados correctamente.";
    msg.className = "form-msg ok";
    salirModoEdicion();
    renderizar();
    return;
  }

  // ---- AÑADIR recurso nuevo ----
  datos.creado_por = state.user.id;
  datos.creado_por_email = state.user.email;

  const { data, error } = await supabase
    .from("recursos")
    .insert(datos)
    .select()
    .single();

  if (error) {
    msg.textContent = "Error al guardar: " + error.message;
    msg.className = "form-msg error";
    return;
  }

  msg.textContent = "✅ Recurso guardado correctamente.";
  msg.className = "form-msg ok";
  form.reset();
  if (state.marcadorNuevo) {
    state.mapAnadir.removeLayer(state.marcadorNuevo);
    state.marcadorNuevo = null;
  }
  state.recursos.unshift(data);
  renderizar();
}

// =============================================================
//  MIS RECURSOS: editar, transferir, eliminar
// =============================================================
function misRecursos() {
  if (!state.user) return [];
  return state.recursos.filter((r) => r.creado_por === state.user.id);
}

function renderMisRecursos() {
  const cont = $("#lista-mis-recursos");
  const lista = misRecursos();
  if (!lista.length) {
    cont.innerHTML =
      `<div class="lista-vacia">Todavía no has añadido ningún recurso. Ve a "➕ Añadir recurso" para crear el primero.</div>`;
    return;
  }
  cont.innerHTML = "";
  for (const r of lista) {
    const tipo = TIPOS[r.tipo] || { label: r.tipo, color: "#555" };
    const card = document.createElement("div");
    card.className = "mi-recurso";
    card.style.borderLeftColor = tipo.color;
    card.innerHTML = `
      <h4>${escapar(r.nombre)}</h4>
      <div class="meta">${tipo.icon || ""} ${escapar(tipo.label)}${
      r.zona_basica ? " · 🩺 " + escapar(r.zona_basica) : ""
    }${r.municipio ? " · " + escapar(r.municipio) : ""}</div>
      <div class="acciones">
        <button class="btn-accion editar">✏️ Editar</button>
        <button class="btn-accion transferir">🔄 Transferir</button>
        <button class="btn-accion borrar">🗑️ Eliminar</button>
      </div>`;
    card.querySelector(".editar").addEventListener("click", () => iniciarEdicion(r));
    card.querySelector(".transferir").addEventListener("click", () => abrirTransfer(r));
    card.querySelector(".borrar").addEventListener("click", async () => {
      await borrarRecurso(r);
      renderMisRecursos();
    });
    cont.appendChild(card);
  }
}

function iniciarEdicion(r) {
  state.editandoId = r.id;
  const form = $("#form-recurso");
  form.nombre.value = r.nombre || "";
  form.zona_basica.value = r.zona_basica || "";
  form.tipo.value = r.tipo || "";
  form.descripcion.value = r.descripcion || "";
  form.municipio.value = r.municipio || "";
  form.telefono.value = r.telefono || "";
  form.direccion.value = r.direccion || "";
  form.email.value = r.email || "";
  form.web.value = r.web || "";
  $("#f-lat").value = r.lat ?? "";
  $("#f-lng").value = r.lng ?? "";

  $("#form-titulo").textContent = "Editar recurso";
  $("#form-submit").textContent = "Guardar cambios";
  $("#btn-cancelar-edicion").classList.remove("hidden");
  $("#form-msg").textContent = "";
  $("#form-msg").className = "form-msg";

  cambiarVista("anadir");

  // Coloca el marcador en la ubicación del recurso
  const ponerMarcador = () => {
    if (!state.mapAnadir) return;
    state.mapAnadir.setView([r.lat, r.lng], 16);
    if (state.marcadorNuevo) {
      state.marcadorNuevo.setLatLng([r.lat, r.lng]);
    } else {
      state.marcadorNuevo = L.marker([r.lat, r.lng], { draggable: true }).addTo(
        state.mapAnadir
      );
      state.marcadorNuevo.on("dragend", (ev) => {
        const p = ev.target.getLatLng();
        $("#f-lat").value = p.lat.toFixed(6);
        $("#f-lng").value = p.lng.toFixed(6);
        rellenarDesdeMapa(p.lat, p.lng, false);
      });
    }
  };
  setTimeout(ponerMarcador, 200);
}

function salirModoEdicion() {
  state.editandoId = null;
  const form = $("#form-recurso");
  if (form) form.reset();
  if (state.marcadorNuevo && state.mapAnadir) {
    state.mapAnadir.removeLayer(state.marcadorNuevo);
    state.marcadorNuevo = null;
  }
  const titulo = $("#form-titulo");
  if (titulo) titulo.textContent = "Añadir nuevo recurso comunitario";
  const submit = $("#form-submit");
  if (submit) submit.textContent = "Guardar recurso";
  $("#btn-cancelar-edicion")?.classList.add("hidden");
  const msg = $("#form-msg");
  if (msg) {
    msg.textContent = "";
    msg.className = "form-msg";
  }
}

// ---- Transferencia ----
function abrirTransfer(r) {
  state.transfiriendo = r;
  $("#transfer-nombre").textContent = `“${r.nombre}”`;

  const sel = $("#transfer-target");
  const otros = state.profesionales.filter((p) => p.id !== state.user.id);
  if (!otros.length) {
    sel.innerHTML = `<option value="">(No hay otros profesionales dados de alta)</option>`;
  } else {
    sel.innerHTML = `<option value="" disabled selected>Elige un profesional…</option>`;
    for (const p of otros) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.nombre ? `${p.nombre} (${p.email})` : p.email;
      sel.appendChild(opt);
    }
  }
  $("#transfer-msg").textContent = "";
  $("#transfer-msg").className = "form-msg";
  $("#modal-transfer").classList.remove("hidden");
}

function cerrarTransfer() {
  $("#modal-transfer").classList.add("hidden");
  state.transfiriendo = null;
}

async function confirmarTransfer() {
  const sel = $("#transfer-target");
  const destinoId = sel.value;
  const msg = $("#transfer-msg");
  if (!destinoId) {
    msg.textContent = "Selecciona un profesional.";
    msg.className = "form-msg error";
    return;
  }
  const destino = state.profesionales.find((p) => p.id === destinoId);
  const r = state.transfiriendo;
  if (!confirm(
    `¿Transferir "${r.nombre}" a ${destino?.email}? Dejarás de poder editarlo.`
  ))
    return;

  msg.textContent = "Transfiriendo…";
  msg.className = "form-msg";
  const { error } = await supabase
    .from("recursos")
    .update({ creado_por: destinoId, creado_por_email: destino?.email || null })
    .eq("id", r.id);

  if (error) {
    msg.textContent = "No se pudo transferir: " + error.message;
    msg.className = "form-msg error";
    return;
  }
  // Actualiza el estado local
  const i = state.recursos.findIndex((x) => x.id === r.id);
  if (i !== -1) {
    state.recursos[i].creado_por = destinoId;
    state.recursos[i].creado_por_email = destino?.email || null;
  }
  cerrarTransfer();
  renderMisRecursos();
  renderizar();
}

// =============================================================
//  GEOCODIFICACIÓN (buscar dirección -> coordenadas) vía Nominatim
// =============================================================
async function geocodificar() {
  const dir = $("#f-direccion").value.trim();
  const msg = $("#form-msg");
  if (!dir) {
    msg.textContent = "Escribe una dirección para localizarla.";
    msg.className = "form-msg error";
    return;
  }
  msg.textContent = "Buscando dirección…";
  msg.className = "form-msg";
  try {
    const url =
      "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=es&q=" +
      encodeURIComponent(dir);
    const res = await fetch(url, {
      headers: { "Accept-Language": "es" },
    });
    const arr = await res.json();
    if (!arr.length) {
      msg.textContent = "No se encontró esa dirección. Marca el punto en el mapa.";
      msg.className = "form-msg error";
      return;
    }
    const { lat, lon } = arr[0];
    const latlng = { lat: parseFloat(lat), lng: parseFloat(lon) };
    state.mapAnadir.setView([latlng.lat, latlng.lng], 16);
    // No sobrescribimos la dirección que el usuario acaba de escribir
    fijarUbicacionNueva(latlng, { rellenarDireccion: false });
    msg.textContent = "📍 Ubicación encontrada. Ajústala si es necesario.";
    msg.className = "form-msg ok";
  } catch (err) {
    msg.textContent = "Error al localizar la dirección.";
    msg.className = "form-msg error";
  }
}

// =============================================================
//  EVENTOS
// =============================================================
function registrarEventos() {
  $$(".nav-btn").forEach((b) =>
    b.addEventListener("click", () => {
      // Al ir a "Añadir" desde el menú, siempre empezamos un recurso nuevo
      if (b.dataset.view === "anadir") salirModoEdicion();
      cambiarVista(b.dataset.view);
    })
  );

  $("#search").addEventListener("input", (e) => {
    state.busqueda = e.target.value;
    renderizar();
  });

  $("#filtro-zona").addEventListener("change", (e) => {
    state.filtroZona = e.target.value;
    renderizar();
  });

  $("#btn-login").addEventListener("click", abrirModal);
  $("#btn-login-2").addEventListener("click", abrirModal);
  $("#modal-close").addEventListener("click", cerrarModal);
  $("#modal-login").addEventListener("click", (e) => {
    if (e.target.id === "modal-login") cerrarModal();
  });
  $("#btn-logout").addEventListener("click", logout);

  $("#form-login").addEventListener("submit", (e) => {
    e.preventDefault();
    login($("#l-email").value, $("#l-pass").value);
  });

  $("#form-recurso").addEventListener("submit", guardarRecurso);
  $("#btn-geocode").addEventListener("click", geocodificar);
  $("#btn-cancelar-edicion").addEventListener("click", () => {
    salirModoEdicion();
    cambiarVista("misrecursos");
  });

  // Modal de transferencia
  $("#transfer-close").addEventListener("click", cerrarTransfer);
  $("#modal-transfer").addEventListener("click", (e) => {
    if (e.target.id === "modal-transfer") cerrarTransfer();
  });
  $("#transfer-confirm").addEventListener("click", confirmarTransfer);
}

// =============================================================
//  UTILIDADES
// =============================================================
function escapar(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}
