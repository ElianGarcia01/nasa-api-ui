// Codigo compartido por index.html y details.html

const API = "https://pokeapi.co/api/v2"; // PokeAPI es publica: no necesita clave

// Nombre en español y color de cada tipo
const TIPOS = {
  normal: { nombre: "Normal", color: "#b8b5a4" },
  fire: { nombre: "Fuego", color: "#ff8a50" },
  water: { nombre: "Agua", color: "#5fa8ff" },
  grass: { nombre: "Planta", color: "#6fd06a" },
  electric: { nombre: "Eléctrico", color: "#ffd43b" },
  ice: { nombre: "Hielo", color: "#86e0e6" },
  fighting: { nombre: "Lucha", color: "#f0716a" },
  poison: { nombre: "Veneno", color: "#c98be0" },
  ground: { nombre: "Tierra", color: "#dcb568" },
  flying: { nombre: "Volador", color: "#a9b8ff" },
  psychic: { nombre: "Psíquico", color: "#ff85a8" },
  bug: { nombre: "Bicho", color: "#b4cf3c" },
  rock: { nombre: "Roca", color: "#cdb873" },
  ghost: { nombre: "Fantasma", color: "#a394e6" },
  dragon: { nombre: "Dragón", color: "#8f8bff" },
  dark: { nombre: "Siniestro", color: "#b09a8c" },
  steel: { nombre: "Acero", color: "#a9bccb" },
  fairy: { nombre: "Hada", color: "#f5a3dc" },
};

// Hacer una solicitud a la API y convertir la respuesta a JSON
async function pedir(url) {
  const respuesta = await fetch(url);
  if (!respuesta.ok) {
    const error = new Error(`La API respondió ${respuesta.status}`);
    error.status = respuesta.status;
    throw error;
  }
  return respuesta.json();
}

// El id es el ultimo segmento de las URL de la API: .../pokemon/25/
function idDesdeUrl(url) {
  return Number(url.split("/").filter(Boolean).pop());
}

function urlImagen(id, variocolor = false) {
  const carpeta = variocolor ? "shiny/" : "";
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${carpeta}${id}.png`;
}

function formatoNumero(id) {
  return `#${String(id).padStart(4, "0")}`;
}

// "mr-mime" -> "Mr Mime"
function formatoNombre(nombre) {
  const especiales = { "nidoran-f": "Nidoran ♀", "nidoran-m": "Nidoran ♂", "ho-oh": "Ho-Oh", "porygon-z": "Porygon-Z" };
  return especiales[nombre] || nombre.split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join(" ");
}

function colorTipo(tipo) {
  return TIPOS[tipo]?.color || "#b8b5a4";
}

function etiquetasTipo(tipos) {
  return tipos
    .map((t) => `<span class="tipo" style="--tipo:${colorTipo(t)}">${TIPOS[t]?.nombre || t}</span>`)
    .join("");
}

// Favoritos: se guardan en el localStorage del navegador como { id, nombre, tipos }
let favorites = JSON.parse(localStorage.getItem("favoritosPokemon")) || [];

function esFavorito(id) {
  return favorites.some((fav) => fav.id === id);
}

function alternarFavorito({ id, nombre, tipos }) {
  favorites = esFavorito(id)
    ? favorites.filter((fav) => fav.id !== id)
    : [...favorites, { id, nombre, tipos }];
  localStorage.setItem("favoritosPokemon", JSON.stringify(favorites));
}

// Reflejar en un boton de corazon si el Pokemon es favorito
function pintarCorazon(boton, pokemon) {
  const activo = esFavorito(pokemon.id);
  boton.textContent = activo ? "♥" : "♡";
  boton.setAttribute("aria-pressed", activo);
  boton.setAttribute("aria-label", `${formatoNombre(pokemon.nombre)} en favoritos`);
}
