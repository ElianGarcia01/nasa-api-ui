const contenedor = document.getElementById("details-contenedor");

const ESTADISTICAS = {
  hp: "PS",
  attack: "Ataque",
  defense: "Defensa",
  "special-attack": "At. especial",
  "special-defense": "Def. especial",
  speed: "Velocidad",
};
const MAXIMO_ESTADISTICA = 255; // Valor mas alto posible de una estadistica base

// Buscar la version en español de un texto de la API (o en ingles si no existe)
function enEspanol(lista) {
  const buscar = (idioma) => lista.filter((x) => x.language.name === idioma).pop();
  return buscar("es") || buscar("en");
}

function mostrarAviso(texto) {
  contenedor.innerHTML = `
    <div class="aviso">
      <p>${texto}</p>
      <a href="index.html" class="btn-back">Volver a la Pokédex</a>
    </div>`;
}

async function cargarDetalles() {
  const id = Number(new URLSearchParams(window.location.search).get("id"));
  if (!Number.isInteger(id) || id < 1) {
    mostrarAviso("Ese Pokémon no existe.");
    return;
  }

  contenedor.innerHTML = '<p class="aviso" role="status">Cargando…</p>';

  try {
    const [pokemon, especie] = await Promise.all([
      pedir(`${API}/pokemon/${id}`),
      pedir(`${API}/pokemon-species/${id}`),
    ]);
    const habilidades = await Promise.all(pokemon.abilities.map((h) => pedir(h.ability.url)));
    mostrarDetalles(pokemon, especie, habilidades);
  } catch (error) {
    console.error(error);
    mostrarAviso(
      error.status === 404 ? "Ese Pokémon no existe." : "No se pudo cargar este Pokémon. Revisa tu conexión.",
    );
  }
}

function mostrarDetalles(pokemon, especie, habilidades) {
  const { id } = pokemon;
  const datos = { id, nombre: especie.name, tipos: pokemon.types.map((t) => t.type.name) };
  const nombre = formatoNombre(especie.name);
  const descripcion = enEspanol(especie.flavor_text_entries)?.flavor_text.replace(/\s+/g, " ") || "";
  const nombresHabilidades = [...new Set(habilidades.map((h) => enEspanol(h.names)?.name || formatoNombre(h.name)))];
  const decimal = (n) => (n / 10).toLocaleString("es"); // La API da decimetros y hectogramos

  document.title = `${nombre} | Pokédex`;
  contenedor.style.setProperty("--tipo", colorTipo(datos.tipos[0]));
  contenedor.innerHTML = `
    <nav class="navegacion">
      <a href="index.html" class="btn-back">Volver a la Pokédex</a>
      <span>
        ${id > 1 ? `<a href="details.html?id=${id - 1}">Anterior</a>` : ""}
        <a href="details.html?id=${id + 1}" id="siguiente">Siguiente</a>
      </span>
    </nav>

    <article class="ficha">
      <div class="retrato">
        <img id="imagen" src="${urlImagen(id)}" alt="${nombre}" width="475" height="475">
        <button type="button" id="variocolor" aria-pressed="false">Ver variocolor</button>
      </div>

      <div class="info">
        <div class="titulo">
          <div>
            <span class="numero">${formatoNumero(id)}</span>
            <h1>${nombre}</h1>
          </div>
          <button type="button" class="corazon" id="corazon"></button>
        </div>
        <span class="tipos">${etiquetasTipo(datos.tipos)}</span>
        <p class="descripcion">${descripcion}</p>

        <dl class="datos">
          <div><dt>Categoría</dt><dd>${enEspanol(especie.genera)?.genus || "Sin datos"}</dd></div>
          <div><dt>Altura</dt><dd>${decimal(pokemon.height)} m</dd></div>
          <div><dt>Peso</dt><dd>${decimal(pokemon.weight)} kg</dd></div>
          <div><dt>Habilidades</dt><dd>${nombresHabilidades.join(", ")}</dd></div>
        </dl>

        <h2>Estadísticas base</h2>
        <dl class="estadisticas">
          ${pokemon.stats
            .filter((s) => ESTADISTICAS[s.stat.name])
            .map(
              (s) => `
            <div>
              <dt>${ESTADISTICAS[s.stat.name]}</dt>
              <dd>${s.base_stat}</dd>
              <span class="barra" aria-hidden="true"><span style="width:${(s.base_stat / MAXIMO_ESTADISTICA) * 100}%"></span></span>
            </div>`,
            )
            .join("")}
        </dl>
      </div>
    </article>`;

  const corazon = document.getElementById("corazon");
  pintarCorazon(corazon, datos);
  corazon.addEventListener("click", () => {
    alternarFavorito(datos);
    pintarCorazon(corazon, datos);
  });

  const variocolor = document.getElementById("variocolor");
  variocolor.addEventListener("click", () => {
    const activo = variocolor.getAttribute("aria-pressed") !== "true";
    variocolor.setAttribute("aria-pressed", activo);
    document.getElementById("imagen").src = urlImagen(id, activo);
  });

  // Ocultar "Siguiente" en el ultimo Pokemon
  pedir(`${API}/pokemon-species?limit=1`)
    .then(({ count }) => (document.getElementById("siguiente").hidden = id >= count))
    .catch(() => {});
}

document.addEventListener("DOMContentLoaded", cargarDetalles);
