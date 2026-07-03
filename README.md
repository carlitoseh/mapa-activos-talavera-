# 🧭 Mapa de Activos Comunitarios · Área de Salud de Talavera de la Reina

Aplicación web para el **mapeo de activos comunitarios para la salud** por parte
de profesionales sanitarios. Permite:

- 🔎 **Consultar** en un mapa todos los recursos ya identificados (acceso público).
- ➕ **Añadir** nuevos recursos, sólo para **profesionales habilitados** por el
  administrador (no es posible registrarse por cuenta propia).

Tipos de activo: 🤝 Asociaciones y ONG · 🏃 Salud y deporte · 📚 Cultura y
educación · 🏥 Servicios sociales.

**Tecnología:** HTML/CSS/JavaScript + [Leaflet](https://leafletjs.com/) (mapas,
OpenStreetMap) + [Supabase](https://supabase.com/) (login y base de datos).
Publicación: GitHub + Netlify. Sin proceso de compilación.

---

## 🚀 Puesta en marcha (paso a paso)

### 1. Crear el proyecto en Supabase (base de datos + login)

1. Entra en <https://supabase.com> → **Start your project** (gratis) y crea un
   proyecto nuevo. Elige región **Europe (Frankfurt/Paris)**.
2. Cuando esté listo, ve a **SQL Editor → New query**, pega el contenido de
   [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**. Esto crea la
   tabla `recursos` y las reglas de seguridad.
3. Ve a **Project Settings → API** y copia:
   - **Project URL** (algo como `https://abcdxyz.supabase.co`)
   - **anon public** key (una clave larga)

### 2. Impedir que se registre cualquiera 🔒

En Supabase → **Authentication → Providers → Email**:

- **Desactiva** la opción *"Allow new users to sign up"* (Permitir registro).
- Así **sólo tú** puedes crear cuentas y nadie puede auto-registrarse.

### 3. Dar de alta a los profesionales habilitados

Por cada profesional que quieras autorizar:

- Supabase → **Authentication → Users → Add user → Create new user**.
- Introduce su **email** y una **contraseña** inicial y marca *"Auto Confirm
  User"*.
- Comunícale sus credenciales. Podrá entrar con el botón **"Acceso
  profesionales"** de la app.

### 4. Configurar la app con tus credenciales

Abre [`js/config.js`](js/config.js) y sustituye:

```js
supabaseUrl: "https://TU-PROYECTO.supabase.co",
supabaseAnonKey: "TU-ANON-KEY-AQUI",
```

por la **Project URL** y la **anon key** del paso 1.

> La *anon key* es pública y segura de exponer: el acceso a los datos está
> protegido por las políticas de seguridad (RLS) de la base de datos.

### 5. Subir el proyecto a GitHub

Desde esta carpeta, en una terminal:

```bash
git init
git add .
git commit -m "Mapa de activos comunitarios (versión inicial)"
git branch -M main
# Crea antes un repositorio vacío en github.com (p. ej. "mapa-activos")
git remote add origin https://github.com/TU-USUARIO/mapa-activos.git
git push -u origin main
```

### 6. Publicar en Netlify

1. Entra en <https://app.netlify.com> → **Add new site → Import an existing
   project** → **GitHub** y elige tu repositorio.
2. Configuración de build (déjalo así):
   - **Build command:** *(vacío)*
   - **Publish directory:** `.`
3. **Deploy**. En unos segundos tendrás una URL pública tipo
   `https://mapa-activos.netlify.app`.

Cada vez que hagas `git push`, Netlify vuelve a publicar automáticamente. ✅

---

## 🗺️ Ajustar el mapa a otra zona

En [`js/config.js`](js/config.js), edita `map.center` (latitud, longitud),
`map.zoom` y `map.areaName`.

## 🎨 Cambiar o añadir tipos de recurso

En [`js/config.js`](js/config.js), edita el objeto `TIPOS` (clave, etiqueta,
color e icono). La clave es lo que se guarda en la base de datos.

---

## 🧪 Probar en local

Como usa módulos de JavaScript, ábrelo con un pequeño servidor (no con doble
clic). Por ejemplo, con Python instalado:

```bash
python -m http.server 8080
```

y abre <http://localhost:8080>.

---

## ❓ Preguntas frecuentes

- **¿Puede añadir recursos cualquiera?** No. Añadir/editar requiere una cuenta
  que crea el administrador; el auto-registro está desactivado.
- **¿Y consultar el mapa?** Es público por defecto. Si quieres que también
  requiera login, cambia la política de lectura en `supabase/schema.sql`
  (hay una nota en el propio archivo).
- **¿Cuánto cuesta?** El plan gratuito de Supabase y de Netlify es suficiente
  para este uso.
