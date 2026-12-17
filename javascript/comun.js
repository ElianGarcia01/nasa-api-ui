// Codigo compartido por index.html y details.html

const API = "https://api.nasa.gov/neo/rest/v1"; // API de asteroides de la NASA (NeoWs)
const API_KEY = "pSDNoJHIUc7nmlEu3qpE1jTg2mCHOt75KBdRzafy"; // Clave de la API de la NASA

// Nombre y color de cada tipo. El tamaño depende del diametro medio estimado
const TIPOS = {
  peligroso: { nombre: "Riesgo potencial", color: "#f0716a" },
  grande: { nombre: "Grande", color: "#c98be0" },
  mediano: { nombre: "Mediano", color: "#5fa8ff" },
  pequeno: { nombre: "Pequeño", color: "#6fd06a" },
};

// Hacer una solicitud a la API y convertir la respuesta a JSON
async function pedir(ruta, parametros = {}) {
  const respuesta = await fetch(`${API}/${ruta}?${new URLSearchParams({ ...parametros, api_key: API_KEY })}`);
  if (!respuesta.ok) {
    const error = new Error(`La API respondió ${respuesta.status}`);
    error.status = respuesta.status;
    throw error;
  }
  return respuesta.json();
}

// Convertir un asteroide de la API al formato que usan las tarjetas y los favoritos
function resumirAsteroide(item) {
  const { estimated_diameter_min: min, estimated_diameter_max: max } = item.estimated_diameter.meters;
  const diametro = (min + max) / 2;
  const tamano = diametro >= 140 ? "grande" : diametro >= 50 ? "mediano" : "pequeno";
  return {
    id: item.id,
    nombre: item.name,
    diametro,
    tipos: item.is_potentially_hazardous_asteroid ? ["peligroso", tamano] : [tamano],
  };
}

// "(2014 GS1)" -> "2014 GS1", "208023 (1999 AQ10)" -> "1999 AQ10", "433 Eros (A898 PA)" -> "433 Eros"
function formatoNombre(nombre) {
  const partes = nombre.match(/^(.*?)\s*\((.+)\)$/);
  if (!partes) return nombre;
  return /[a-z]/i.test(partes[1]) ? partes[1] : partes[2];
}

// La API da las fechas en UTC: "2026-12-20" -> "20 dic"
function formatoFecha(fecha, opciones = { day: "numeric", month: "short" }) {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString("es", { ...opciones, timeZone: "UTC" });
}

function formatoDistancia(km) {
  const millones = Number(km) / 1e6;
  return millones >= 1
    ? `${millones.toLocaleString("es", { maximumFractionDigits: 1 })} M km`
    : `${Math.round(Number(km)).toLocaleString("es")} km`;
}

function formatoMetros(metros) {
  return metros >= 1000
    ? `${(metros / 1000).toLocaleString("es", { maximumFractionDigits: 1 })} km`
    : `${Math.round(metros)} m`;
}

function colorTipo(tipo) {
  return TIPOS[tipo]?.color || "#b8b5a4";
}

function etiquetasTipo(tipos) {
  return tipos
    .map((t) => `<span class="tipo" style="--tipo:${colorTipo(t)}">${TIPOS[t]?.nombre || t}</span>`)
    .join("");
}

// ---- Ilustraciones ----
// La API no tiene fotos: se dibuja cada asteroide a partir de su id, asi siempre sale igual

function generadorAleatorio(id) {
  let semilla = Number(id) || 1;
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roca de radio aproximado 100 centrada en (0, 0)
function dibujarRoca(id) {
  const azar = generadorAleatorio(id);
  const tono = 18 + azar() * 28;
  const saturacion = 8 + azar() * 20;
  const color = (luz) => `hsl(${tono} ${saturacion}% ${luz}%)`;
  const estiramiento = 0.72 + azar() * 0.24;
  const giro = azar() * 360;

  // Contorno irregular suavizado con curvas
  const total = 11;
  const puntos = Array.from({ length: total }, (_, i) => {
    const angulo = (i / total) * Math.PI * 2;
    const radio = 86 + azar() * 22;
    return [Math.cos(angulo) * radio, Math.sin(angulo) * radio * estiramiento];
  });
  const medio = (a, b) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`;
  const contorno =
    `M${medio(puntos[total - 1], puntos[0])}` +
    puntos.map((p, i) => `Q${p[0]} ${p[1]} ${medio(p, puntos[(i + 1) % total])}`).join("") +
    "Z";

  const crateres = Array.from({ length: 9 }, () => {
    const angulo = azar() * Math.PI * 2;
    const lejania = Math.sqrt(azar()) * 78;
    const radio = 5 + azar() * azar() * 24;
    const x = Math.cos(angulo) * lejania;
    const y = Math.sin(angulo) * lejania * estiramiento;
    return `<circle cx="${x + 2}" cy="${y + 2}" r="${radio}" fill="${color(74)}"/><circle cx="${x}" cy="${y}" r="${radio}" fill="${color(38)}"/>`;
  }).join("");

  return `
    <defs>
      <clipPath id="c"><path d="${contorno}" transform="rotate(${giro})"/></clipPath>
      <radialGradient id="s" gradientUnits="userSpaceOnUse" cx="-38" cy="-42" r="165">
        <stop offset=".25" stop-color="#0a0a23" stop-opacity="0"/>
        <stop offset="1" stop-color="#0a0a23" stop-opacity=".85"/>
      </radialGradient>
    </defs>
    <g clip-path="url(#c)">
      <rect x="-120" y="-120" width="240" height="240" fill="${color(62)}"/>
      ${crateres}
      <rect x="-120" y="-120" width="240" height="240" fill="url(#s)"/>
    </g>`;
}

function svgComoUrl(contenido) {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="475" height="475" viewBox="0 0 475 475">${contenido}</svg>`,
  )}`;
}

function urlImagen({ id, tipos }) {
  const escala = tipos.includes("grande") ? 2 : tipos.includes("mediano") ? 1.6 : 1.2;
  return svgComoUrl(`<g transform="translate(237 237) scale(${escala})">${dibujarRoca(id)}</g>`);
}

// Asteroide a escala junto a un autobus (12 m) o la Torre Eiffel (330 m)
function urlComparacion({ id, diametro }) {
  const esPequeno = diametro < 60;
  const referencia = esPequeno
    ? {
        nombre: "Autobús",
        metros: 12,
        ancho: 12,
        dibujo: `<rect y="-3.2" width="12" height="2.7" rx=".4" fill="#ffcc00"/>
          <path d="M.6-2.7h10.8v1H.6z" fill="#14142e"/>
          <circle cx="2.5" cy="-.5" r=".5" fill="#14142e"/><circle cx="9.5" cy="-.5" r=".5" fill="#14142e"/>`,
      }
    : {
        nombre: "Torre Eiffel",
        metros: 330,
        ancho: 125,
        dibujo: `<g transform="translate(62.5 0) scale(3.3)" fill="#ffcc00">
          <path d="M-19 0C-9-22-4-50-1-100h2C4-50 9-22 19 0h-8C9-14-9-14-11 0z"/>
          <path d="M-12-22h24v3h-24zM-7-42H7v2.5H-7z"/></g>`,
      };
  const escala = 270 / Math.max(diametro, referencia.metros);
  const anchoRoca = diametro * escala;
  const inicio = (475 - (anchoRoca + 24 + referencia.ancho * escala)) / 2;

  return svgComoUrl(`
    <g transform="translate(${inicio + anchoRoca / 2} ${370 - anchoRoca / 2}) scale(${anchoRoca / 200})">${dibujarRoca(id)}</g>
    <g transform="translate(${inicio + anchoRoca + 24} 370) scale(${escala})">${referencia.dibujo}</g>
    <text x="237" y="420" text-anchor="middle" fill="#f4f3ff" font-family="system-ui, sans-serif" font-size="21" font-weight="600">Asteroide: ${formatoMetros(diametro)}. ${referencia.nombre}: ${referencia.metros} m</text>`);
}

// Favoritos: se guardan en el localStorage del navegador como { id, nombre, diametro, tipos }
let favorites = JSON.parse(localStorage.getItem("favoritosAsteroides")) || [];

function esFavorito(id) {
  return favorites.some((fav) => fav.id === id);
}

function alternarFavorito({ id, nombre, diametro, tipos }) {
  favorites = esFavorito(id)
    ? favorites.filter((fav) => fav.id !== id)
    : [...favorites, { id, nombre, diametro, tipos }];
  localStorage.setItem("favoritosAsteroides", JSON.stringify(favorites));
}

// Reflejar en un boton de corazon si el asteroide es favorito
function pintarCorazon(boton, asteroide) {
  const activo = esFavorito(asteroide.id);
  boton.textContent = activo ? "♥" : "♡";
  boton.setAttribute("aria-pressed", activo);
  boton.setAttribute("aria-label", `${formatoNombre(asteroide.nombre)} en favoritos`);
}
