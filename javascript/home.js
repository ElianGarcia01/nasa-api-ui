// Seleccion de elementos del DOM para trabajar con ellos a traves de javascript
const contenedorTarjetas = document.getElementById("contenedorTarjetas");
const buscarTexto = document.getElementById("buscarTexto");
const filtroTipo = document.getElementById("filtroTipo");
const filtroGeneracion = document.getElementById("filtroGeneracion");
const resumen = document.getElementById("resumen");
const cargarMas = document.getElementById("cargarMas");
const favoritesModal = document.getElementById("myModal");
const favoritesGallery = document.getElementById("favoritesGallery");
const openFavoritesBtn = document.getElementById("myBtn");
const totalFavoritos = document.getElementById("totalFavoritos");
const closeModalBtn = document.querySelector(".close");

// Cada region agrupa un rango de numeros de la Pokedex
const GENERACIONES = [
  { region: "Kanto", desde: 1, hasta: 151 },
  { region: "Johto", desde: 152, hasta: 251 },
  { region: "Hoenn", desde: 252, hasta: 386 },
  { region: "Sinnoh", desde: 387, hasta: 493 },
  { region: "Teselia", desde: 494, hasta: 649 },
  { region: "Kalos", desde: 650, hasta: 721 },
  { region: "Alola", desde: 722, hasta: 809 },
  { region: "Galar e Hisui", desde: 810, hasta: 905 },
  { region: "Paldea", desde: 906, hasta: Infinity },
];

const POR_PAGINA = 24;

// Variables Universales
let pokemones = []; // [{ id, nombre, tipos }]
let filtrados = [];
let visibles = POR_PAGINA;

// Obtener los datos: una solicitud con todos los nombres y una por cada tipo,
// en lugar de mas de mil solicitudes (una por Pokemon)
async function cargarDatos() {
  resumen.textContent = "Cargando Pokémon…";
  contenedorTarjetas.innerHTML = '<div class="tarjeta tarjeta-carga"></div>'.repeat(12);

  try {
    const [especies, ...tipos] = await Promise.all([
      pedir(`${API}/pokemon-species?limit=2000`),
      ...Object.keys(TIPOS).map((tipo) => pedir(`${API}/type/${tipo}`)),
    ]);

    const tiposPorId = {};
    tipos.forEach((tipo) => {
      tipo.pokemon.forEach(({ slot, pokemon }) => {
        const id = idDesdeUrl(pokemon.url);
        (tiposPorId[id] ||= [])[slot - 1] = tipo.name;
      });
    });

    pokemones = especies.results.map((especie) => {
      const id = idDesdeUrl(especie.url);
      return { id, nombre: especie.name, tipos: (tiposPorId[id] || []).filter(Boolean) };
    });

    filtrarPokemones();
  } catch (error) {
    console.error(error);
    resumen.textContent = "";
    contenedorTarjetas.innerHTML = `
      <div class="aviso">
        <p>No se pudo cargar la Pokédex. Revisa tu conexión.</p>
        <button type="button" class="btn-mas" onclick="cargarDatos()">Reintentar</button>
      </div>`;
  }
}

// Funcion para mostrar los datos obtenidos de la API en formato de tarjetas
function crearTarjeta(pokemon) {
  const nombre = formatoNombre(pokemon.nombre);
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta";
  tarjeta.style.setProperty("--tipo", colorTipo(pokemon.tipos[0]));
  tarjeta.innerHTML = `
    <a href="details.html?id=${pokemon.id}">
      <img src="${urlImagen(pokemon.id)}" alt="" loading="lazy" width="475" height="475">
      <span class="numero">${formatoNumero(pokemon.id)}</span>
      <h2>${nombre}</h2>
      <span class="tipos">${etiquetasTipo(pokemon.tipos)}</span>
    </a>
    <button type="button" class="corazon"></button>`;

  const corazon = tarjeta.querySelector(".corazon");
  pintarCorazon(corazon, pokemon);
  corazon.addEventListener("click", () => {
    alternarFavorito(pokemon);
    pintarCorazon(corazon, pokemon);
    totalFavoritos.textContent = favorites.length;
  });
  return tarjeta;
}

function mostrarTarjetas() {
  cargarMas.hidden = visibles >= filtrados.length;

  if (filtrados.length === 0) {
    resumen.textContent = "";
    contenedorTarjetas.innerHTML =
      '<p class="aviso">Ningún Pokémon coincide. Prueba con otro nombre, tipo o región.</p>';
    return;
  }

  resumen.textContent = `${Math.min(visibles, filtrados.length)} de ${filtrados.length} Pokémon`;
  contenedorTarjetas.replaceChildren(...filtrados.slice(0, visibles).map(crearTarjeta));
}

// Funcion para filtrar los Pokemon según los criterios ingresados
function filtrarPokemones() {
  const texto = buscarTexto.value.trim().toLowerCase().replace(/^#/, "");
  const numero = /^\d+$/.test(texto) ? Number(texto) : null;
  const tipo = filtroTipo.value;
  const generacion = GENERACIONES[filtroGeneracion.value];

  filtrados = pokemones.filter((pokemon) => {
    const coincideTexto =
      numero !== null
        ? pokemon.id === numero
        : formatoNombre(pokemon.nombre).toLowerCase().includes(texto) || pokemon.nombre.includes(texto);
    const coincideTipo = tipo === "" || pokemon.tipos.includes(tipo);
    const coincideGeneracion =
      !generacion || (pokemon.id >= generacion.desde && pokemon.id <= generacion.hasta);

    return coincideTexto && coincideTipo && coincideGeneracion;
  });

  visibles = POR_PAGINA;
  mostrarTarjetas();
}

// Funcion para mostrar el contenido del Modal de Favoritos
function showFavorites() {
  totalFavoritos.textContent = favorites.length;

  if (favorites.length === 0) {
    favoritesGallery.innerHTML =
      '<p class="aviso">Aún no tienes favoritos. Toca el corazón de un Pokémon para guardarlo aquí.</p>';
  } else {
    favoritesGallery.replaceChildren(
      ...favorites.map((fav) => {
        const nombre = formatoNombre(fav.nombre);
        const fila = document.createElement("div");
        fila.className = "favorito";
        fila.style.setProperty("--tipo", colorTipo(fav.tipos[0]));
        fila.innerHTML = `
          <a href="details.html?id=${fav.id}">
            <img src="${urlImagen(fav.id)}" alt="" width="64" height="64">
            <span>${nombre}</span>
          </a>
          <button type="button" aria-label="Quitar ${nombre} de favoritos">Quitar</button>`;
        fila.querySelector("button").addEventListener("click", () => removeFromFavorites(fav));
        return fila;
      }),
    );
  }

  if (!favoritesModal.open) favoritesModal.showModal();
}

//Funcion para eliminar tarjetas de favoritos
function removeFromFavorites(fav) {
  alternarFavorito(fav);
  showFavorites();
  if (pokemones.length) mostrarTarjetas(); // Actualiza los corazones de las tarjetas
}

// Rellenar las opciones de los filtros
Object.entries(TIPOS).forEach(([tipo, { nombre }]) => filtroTipo.add(new Option(nombre, tipo)));
GENERACIONES.forEach(({ region }, i) => filtroGeneracion.add(new Option(region, i)));
totalFavoritos.textContent = favorites.length;

// Eventos para los filtros y evento para mostrar la informacion al cargar la pagina
window.addEventListener("load", cargarDatos);
buscarTexto.addEventListener("input", filtrarPokemones);
filtroTipo.addEventListener("change", filtrarPokemones);
filtroGeneracion.addEventListener("change", filtrarPokemones);
cargarMas.addEventListener("click", () => {
  const primeraNueva = visibles;
  visibles += POR_PAGINA;
  mostrarTarjetas();
  // Mantener el foco del teclado en la primera tarjeta nueva
  contenedorTarjetas.children[primeraNueva]?.querySelector("a").focus({ preventScroll: true });
});

// Eventos para mostrar y ocultar el Modal (la tecla Escape ya la maneja <dialog>)
openFavoritesBtn.addEventListener("click", showFavorites);
closeModalBtn.addEventListener("click", () => favoritesModal.close());
favoritesModal.addEventListener("click", (e) => {
  if (e.target === favoritesModal) favoritesModal.close();
});
