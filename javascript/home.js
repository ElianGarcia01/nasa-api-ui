// Seleccion de elementos del DOM para trabajar con ellos a traves de javascript
const contenedorTarjetas = document.getElementById("contenedorTarjetas");
const buscarTexto = document.getElementById("buscarTexto");
const filtroTipo = document.getElementById("filtroTipo");
const filtroFecha = document.getElementById("filtroFecha");
const resumen = document.getElementById("resumen");
const cargarMas = document.getElementById("cargarMas");
const favoritesModal = document.getElementById("myModal");
const favoritesGallery = document.getElementById("favoritesGallery");
const openFavoritesBtn = document.getElementById("myBtn");
const totalFavoritos = document.getElementById("totalFavoritos");
const closeModalBtn = document.querySelector(".close");

const DIAS = 7; // La API permite consultar como maximo 7 dias por solicitud
const POR_PAGINA = 24;

// Variables Universales
let asteroides = []; // [{ id, nombre, diametro, tipos, fecha, distancia }]
let filtrados = [];
let visibles = POR_PAGINA;

// Fecha en UTC con formato AAAA-MM-DD, sumando los dias indicados a hoy
function fechaEnDias(dias) {
  return new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);
}

// Obtener los asteroides que pasan cerca de la Tierra en los proximos dias
async function cargarDatos() {
  resumen.textContent = "Cargando asteroides…";
  contenedorTarjetas.innerHTML = '<div class="tarjeta tarjeta-carga"></div>'.repeat(12);

  try {
    const datos = await pedir("feed", { start_date: fechaEnDias(0), end_date: fechaEnDias(DIAS - 1) });

    // La API agrupa los asteroides por fecha, sin ordenarlos
    asteroides = Object.values(datos.near_earth_objects)
      .flat()
      .sort((a, b) => a.close_approach_data[0].epoch_date_close_approach - b.close_approach_data[0].epoch_date_close_approach)
      .map((item) => ({
        ...resumirAsteroide(item),
        fecha: item.close_approach_data[0].close_approach_date,
        distancia: item.close_approach_data[0].miss_distance.kilometers,
      }));

    // details.html usa este orden para los enlaces Anterior y Siguiente
    localStorage.setItem("listaAsteroides", JSON.stringify(asteroides.map((a) => a.id)));

    const fechas = [...new Set(asteroides.map((a) => a.fecha))];
    filtroFecha.length = 1; // Conservar solo "Todas las fechas" si se reintenta la carga
    fechas.forEach((fecha) => filtroFecha.add(new Option(formatoFecha(fecha, { weekday: "long", day: "numeric", month: "short" }), fecha)));

    filtrarAsteroides();
  } catch (error) {
    console.error(error);
    resumen.textContent = "";
    contenedorTarjetas.innerHTML = `
      <div class="aviso">
        <p>No se pudieron cargar los asteroides. Puede ser tu conexión o la API de la NASA.</p>
        <button type="button" class="btn-mas" onclick="cargarDatos()">Reintentar</button>
      </div>`;
  }
}

// Funcion para mostrar los datos obtenidos de la API en formato de tarjetas
function crearTarjeta(asteroide) {
  const nombre = formatoNombre(asteroide.nombre);
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta";
  tarjeta.style.setProperty("--tipo", colorTipo(asteroide.tipos[0]));
  tarjeta.innerHTML = `
    <a href="details.html?id=${asteroide.id}">
      <img src="${urlImagen(asteroide)}" alt="" loading="lazy" width="475" height="475">
      <span class="numero">${formatoFecha(asteroide.fecha)}, a ${formatoDistancia(asteroide.distancia)}</span>
      <h2>${nombre}</h2>
      <span class="tipos">${etiquetasTipo(asteroide.tipos)}</span>
    </a>
    <button type="button" class="corazon"></button>`;

  const corazon = tarjeta.querySelector(".corazon");
  pintarCorazon(corazon, asteroide);
  corazon.addEventListener("click", () => {
    alternarFavorito(asteroide);
    pintarCorazon(corazon, asteroide);
    totalFavoritos.textContent = favorites.length;
  });
  return tarjeta;
}

function mostrarTarjetas() {
  cargarMas.hidden = visibles >= filtrados.length;

  if (filtrados.length === 0) {
    resumen.textContent = "";
    contenedorTarjetas.innerHTML =
      '<p class="aviso">Ningún asteroide coincide. Prueba con otro nombre, tipo o fecha.</p>';
    return;
  }

  resumen.textContent = `${Math.min(visibles, filtrados.length)} de ${filtrados.length} asteroides`;
  contenedorTarjetas.replaceChildren(...filtrados.slice(0, visibles).map(crearTarjeta));
}

// Funcion para filtrar los asteroides según los criterios ingresados
function filtrarAsteroides() {
  const texto = buscarTexto.value.trim().toLowerCase();
  const tipo = filtroTipo.value;
  const fecha = filtroFecha.value;

  filtrados = asteroides.filter((asteroide) => {
    const coincideTexto = asteroide.nombre.toLowerCase().includes(texto);
    const coincideTipo = tipo === "" || asteroide.tipos.includes(tipo);
    const coincideFecha = fecha === "" || asteroide.fecha === fecha;

    return coincideTexto && coincideTipo && coincideFecha;
  });

  visibles = POR_PAGINA;
  mostrarTarjetas();
}

// Funcion para mostrar el contenido del Modal de Favoritos
function showFavorites() {
  totalFavoritos.textContent = favorites.length;

  if (favorites.length === 0) {
    favoritesGallery.innerHTML =
      '<p class="aviso">Aún no tienes favoritos. Toca el corazón de un asteroide para guardarlo aquí.</p>';
  } else {
    favoritesGallery.replaceChildren(
      ...favorites.map((fav) => {
        const nombre = formatoNombre(fav.nombre);
        const fila = document.createElement("div");
        fila.className = "favorito";
        fila.style.setProperty("--tipo", colorTipo(fav.tipos[0]));
        fila.innerHTML = `
          <a href="details.html?id=${fav.id}">
            <img src="${urlImagen(fav)}" alt="" width="64" height="64">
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
  if (asteroides.length) mostrarTarjetas(); // Actualiza los corazones de las tarjetas
}

// Rellenar las opciones de los filtros
Object.entries(TIPOS).forEach(([tipo, { nombre }]) => filtroTipo.add(new Option(nombre, tipo)));
totalFavoritos.textContent = favorites.length;

// Eventos para los filtros y evento para mostrar la informacion al cargar la pagina
window.addEventListener("load", cargarDatos);
buscarTexto.addEventListener("input", filtrarAsteroides);
filtroTipo.addEventListener("change", filtrarAsteroides);
filtroFecha.addEventListener("change", filtrarAsteroides);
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
