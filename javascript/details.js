const contenedor = document.getElementById("details-contenedor");

const ACERCAMIENTOS = 6; // Cantidad de proximos acercamientos a mostrar

function mostrarAviso(texto) {
  contenedor.innerHTML = `
    <div class="aviso">
      <p>${texto}</p>
      <a href="index.html" class="btn-back">Volver a los asteroides</a>
    </div>`;
}

async function cargarDetalles() {
  const id = new URLSearchParams(window.location.search).get("id");
  if (!/^\d+$/.test(id)) {
    mostrarAviso("Ese asteroide no existe.");
    return;
  }

  contenedor.innerHTML = '<p class="aviso" role="status">Cargando…</p>';

  try {
    mostrarDetalles(await pedir(`neo/${id}`));
  } catch (error) {
    console.error(error);
    mostrarAviso(
      error.status === 404
        ? "Ese asteroide no existe."
        : "No se pudo cargar este asteroide. Puede ser tu conexión o la API de la NASA.",
    );
  }
}

// Distancia a la Tierra medida en veces la distancia a la Luna
function formatoLunas(acercamiento) {
  const lunas = Number(acercamiento.miss_distance.lunar);
  return lunas.toLocaleString("es", { maximumFractionDigits: lunas < 100 ? 1 : 0 });
}

function describir(proximo, esPeligroso) {
  const paso = proximo
    ? `Pasará a ${formatoDistancia(proximo.miss_distance.kilometers)} de la Tierra el ${formatoFecha(proximo.close_approach_date, { day: "numeric", month: "long", year: "numeric" })}, unas ${formatoLunas(proximo)} veces la distancia a la Luna.`
    : "La NASA no tiene registrado ningún próximo acercamiento a la Tierra.";
  const aviso = esPeligroso
    ? " Se considera potencialmente peligroso por su tamaño y la cercanía de su órbita, no porque se espere un impacto."
    : "";
  return paso + aviso;
}

function mostrarDetalles(item) {
  const datos = resumirAsteroide(item);
  const { id } = datos;
  const nombre = formatoNombre(item.name);
  const { estimated_diameter_min: min, estimated_diameter_max: max } = item.estimated_diameter.meters;
  const orbita = item.orbital_data;

  // Desde el inicio del dia de hoy (UTC), para incluir los que pasan hoy
  const hoy = new Date().toISOString().slice(0, 10);
  const proximos = item.close_approach_data
    .filter((a) => a.orbiting_body === "Earth" && a.close_approach_date >= hoy)
    .sort((a, b) => a.epoch_date_close_approach - b.epoch_date_close_approach)
    .slice(0, ACERCAMIENTOS);
  const masLejano = Math.max(...proximos.map((a) => Number(a.miss_distance.lunar)));

  // Enlaces segun el orden de la pagina de inicio
  const lista = JSON.parse(localStorage.getItem("listaAsteroides")) || [];
  const posicion = lista.indexOf(id);
  const anterior = lista[posicion - 1];
  const siguiente = posicion >= 0 ? lista[posicion + 1] : undefined;

  document.title = `${nombre} | Asteroides`;
  contenedor.style.setProperty("--tipo", colorTipo(datos.tipos[0]));
  contenedor.innerHTML = `
    <nav class="navegacion">
      <a href="index.html" class="btn-back">Volver a los asteroides</a>
      <span>
        ${anterior ? `<a href="details.html?id=${anterior}">Anterior</a>` : ""}
        ${siguiente ? `<a href="details.html?id=${siguiente}">Siguiente</a>` : ""}
      </span>
    </nav>

    <article class="ficha">
      <div class="retrato">
        <img id="imagen" src="${urlImagen(datos)}" alt="Ilustración de ${nombre}" width="475" height="475">
        <button type="button" id="comparar" aria-pressed="false">Comparar tamaño</button>
      </div>

      <div class="info">
        <div class="titulo">
          <div>
            <span class="numero">#${id}</span>
            <h1>${nombre}</h1>
          </div>
          <button type="button" class="corazon" id="corazon"></button>
        </div>
        <span class="tipos">${etiquetasTipo(datos.tipos)}</span>
        <p class="descripcion">${describir(proximos[0], item.is_potentially_hazardous_asteroid)}</p>

        <dl class="datos">
          <div><dt>Diámetro estimado</dt><dd>${formatoMetros(min)} a ${formatoMetros(max)}</dd></div>
          <div><dt>Velocidad</dt><dd>${proximos[0] ? `${Math.round(proximos[0].relative_velocity.kilometers_per_hour).toLocaleString("es")} km/h` : "Sin datos"}</dd></div>
          <div><dt>Vuelta al Sol</dt><dd>${orbita?.orbital_period ? `${Math.round(orbita.orbital_period).toLocaleString("es")} días` : "Sin datos"}</dd></div>
          <div><dt>Primera observación</dt><dd>${orbita?.first_observation_date ? formatoFecha(orbita.first_observation_date, { day: "numeric", month: "short", year: "numeric" }) : "Sin datos"}</dd></div>
        </dl>

        ${
          proximos.length
            ? `<h2>Distancia en próximos acercamientos (Luna = 1)</h2>
        <dl class="estadisticas">
          ${proximos
            .map(
              (a) => `
            <div>
              <dt>${formatoFecha(a.close_approach_date, { day: "numeric", month: "short", year: "numeric" })}</dt>
              <dd>${formatoLunas(a)}</dd>
              <span class="barra" aria-hidden="true"><span style="width:${(a.miss_distance.lunar / masLejano) * 100}%"></span></span>
            </div>`,
            )
            .join("")}
        </dl>`
            : ""
        }
      </div>
    </article>`;

  const corazon = document.getElementById("corazon");
  pintarCorazon(corazon, datos);
  corazon.addEventListener("click", () => {
    alternarFavorito(datos);
    pintarCorazon(corazon, datos);
  });

  const comparar = document.getElementById("comparar");
  comparar.addEventListener("click", () => {
    const activo = comparar.getAttribute("aria-pressed") !== "true";
    comparar.setAttribute("aria-pressed", activo);
    document.getElementById("imagen").src = activo ? urlComparacion(datos) : urlImagen(datos);
  });
}

document.addEventListener("DOMContentLoaded", cargarDetalles);
