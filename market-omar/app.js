// =========================================================================
// 1. CONFIGURACIÓN DEL GOOGLE SHEET DE OMAR
// Reemplaza el ID por el de la hoja de Google Sheets de Omar
// =========================================================================
//const GOOGLE_SHEET_ID = "https://docs.google.com/spreadsheets/d/1iSrFJMx8mYQo9Hmo85-TfF7CuAV2A-ENDG0hQ_V3M00/edit?gid=0#gid=0";
const GOOGLE_SHEET_ID = "1Upy9h5OUventc1DiStc6BGG2E4zHO2C2i_5Xx1kH60A";
const HOJA_PRODUCTOS = "Catalogo_Final"; // Asegúrate de que coincida con el nombre de tu pestaña
const HOJA_CATEGORIAS = "Categorias";
const NUMERO_WSP_OMAR = "979980120"; // <-- REEMPLAZA CON EL NÚMERO REAL DE OMAR (con 51 adelante)

// Dominio armado por partes para evitar recortes al copiar: https://google.com...
const DOMINIO_SHEETS = "https://" + "docs." + "google.com";
const URL_PRODUCTOS = `${DOMINIO_SHEETS}/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(HOJA_PRODUCTOS)}`;
const URL_CATEGORIAS = `${DOMINIO_SHEETS}/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(HOJA_CATEGORIAS)}`;

// Solo un respaldo transparente por si falla algún enlace de imagen externa
const XMLNS_SVG = "http://" + "www." + "w3.org" + "/2000/svg";

const crearIconoSvg = (emoji, fondo) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="${XMLNS_SVG}" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="20" fill="${fondo}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="38">${emoji}</text></svg>`);
const IMAGEN_GENERICA = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="${XMLNS_SVG}" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="20" fill="#F3F4F6"/></svg>`);

let categoriasLista = [];
let productosInventario = [];
let categoriaSeleccionada = "Todos";
const PRODUCTOS_POR_PAGINA = 30;
let paginaActual = 1;
let textoBusqueda = "";

// =========================================================================
// 3. INICIALIZACIÓN Y LECTURA DE GOOGLE SHEETS
// =========================================================================
document.addEventListener("DOMContentLoaded", async () => {
  configurarBuscador();
  configurarScrollFlecha();
  configurarBotonWhatsapp();
  await Promise.all([
    cargarCategoriasDesdeGoogleSheet(),
    cargarProductosDesdeGoogleSheet()
  ]);
});

function configurarBotonWhatsapp() {
  const urlTienda = "https://" + "enlaza2.pe" + "/index.html?comercio=market-omar";

  // 1. Botón Azul: Compartir / Guardar Market Omar
  const btnCompartir = document.getElementById("btn-guardar-wsp");
  if (btnCompartir) {
    const mensajeCompartir = `🛒 *Market Omar - Catálogo de Ofertas*\nMira los productos disponibles y precios por mayor aquí:\n${urlTienda}`;
    btnCompartir.href = "https://" + "api." + "whatsapp.com" + "/send?text=" + encodeURIComponent(mensajeCompartir);
  }

  // 2. Botón Verde: Consultar directo a Omar
  const btnConsultar = document.getElementById("btn-consultar-wsp");
  if (btnConsultar) {
    const mensajeConsulta = `Hola Market Omar, vi su catálogo web y quisiera hacer una consulta 😊`;
    btnConsultar.href = `https://wa.me/${NUMERO_WSP_OMAR}?text=${encodeURIComponent(mensajeConsulta)}`;
  }
}

function renderizarGrilla(lista) {
  const grid = document.getElementById("grid-productos");
  if (!grid) return;

  if (!lista || lista.length === 0) {
    grid.innerHTML = `<p class="estado-mensaje">No encontramos productos con ese filtro.</p>`;
    if (typeof notificarAlturaPadre === "function") notificarAlturaPadre();
    return;
  }

  grid.innerHTML = lista.map(prod => {
    const unitTexto = formatearSoles(prod.precio_unitario);
    const tienePromo = prod.cantidad > 0 && prod.precio_mayorista > 0;
    const etiquetaGrupo = prod.cantidad >= 6 ? `Caja x ${prod.cantidad}` : `Pack x ${prod.cantidad}`;

    const bloquePrecios = tienePromo
      ? `
        <div class="precio-fila">
          <div class="precio-unit-col">
            <span class="precio-unit-label">Unit.</span>
            <strong class="precio-unit-valor">${unitTexto}</strong>
          </div>
          <div class="precio-may-box">
            <span class="precio-may-label">MAYORISTA</span>
            <strong class="precio-may-valor">${formatearSoles(prod.precio_mayorista)} c/u</strong>
          </div>
        </div>
        <div class="precio-caja-pill">${etiquetaGrupo}: ${formatearSoles(prod.precio_caja)}</div>
      `
      : `
        <div class="precio-fila">
          <div class="precio-unit-col">
            <span class="precio-unit-label">Unit.</span>
            <strong class="precio-unit-valor">${unitTexto}</strong>
          </div>
        </div>
      `;

    return `
      <article class="producto-card">
        <div class="producto-img-wrap">
          <img src="${prod.imagen}" alt="${prod.nombre}" loading="lazy" onerror="this.src='${IMAGEN_GENERICA}'">
        </div>
        <h4 class="producto-titulo" title="${prod.nombre}">${prod.nombre}</h4>
        ${bloquePrecios}
      </article>
    `;
  }).join("");

  if (typeof notificarAlturaPadre === "function") notificarAlturaPadre();
}

function leerNumeroCelda(celda) {
  if (!celda || celda.v === null || celda.v === undefined || celda.v === "") return 0;
  const num = Number(String(celda.v).replace(/[^\d.-]/g, ""));
  return Number.isFinite(num) ? num : 0;
}

function formatearSoles(valor) {
  const num = Number(valor || 0);
  return `S/ ${num.toFixed(2)}`;
}

// =========================================================================
// 3. LECTURA DE CATEGORÍAS E IMÁGENES DIRECTO DESDE LA PESTAÑA "Categorias"
// =========================================================================
async function cargarCategoriasDesdeGoogleSheet() {
  try {
    const respuesta = await fetch(URL_CATEGORIAS);
    //const texto = await respuesta.text();
    const texto = await fetchTextoConCache("omar_cat_v4", URL_CATEGORIAS);
    const jsonLimpio = JSON.parse(texto.substring(47).slice(0, -2));
    const filas = jsonLimpio.table.rows || [];

    const todasLasFilas = filas.map(fila => {
      const celdas = fila.c || [];
      const nombre = celdas[0]?.v ? String(celdas[0].v).trim() : "";
      const img = celdas[1]?.v ? String(celdas[1].v).trim() : "";
      return { id: nombre, nombre: nombre, img: img };
    }).filter(c => c.nombre && c.nombre.toLowerCase() !== "nombre");

    const filaLogo = todasLasFilas.find(c => c.nombre.toLowerCase() === "logo");
    if (filaLogo && filaLogo.img) {
      const imgLogo = document.getElementById("logo-tienda");
      const textoFallback = document.getElementById("logo-texto-fallback");
      if (imgLogo) {
        imgLogo.src = filaLogo.img;
        imgLogo.onload = () => {
          imgLogo.style.display = "block";
          if (textoFallback) textoFallback.style.display = "none";
        };
      }
    }

    categoriasLista = todasLasFilas.filter(c => {
      const lower = c.nombre.toLowerCase();
      return lower !== "logo" && lower !== "todos";
    });
    renderizarHistorias();
  } catch (error) {
    console.error("Error leyendo pestaña Categorias de Google Sheet:", error);
  }
}


// =========================================================================
// 4. LECTURA DE PRODUCTOS DESDE "Hoja 1"
// =========================================================================
async function cargarProductosDesdeGoogleSheet() {
  try {
    const texto = await fetchTextoConCache("omar_prod_v1", URL_PRODUCTOS);
    const jsonLimpio = JSON.parse(texto.substring(47).slice(0, -2));
    const filas = jsonLimpio.table.rows || [];

    productosInventario = filas.map(fila => {
      const celdas = fila.c || [];
      const cantidad = leerNumeroCelda(celdas[3]);
      const precioMayorista = leerNumeroCelda(celdas[4]);
      const precioCajaRaw = leerNumeroCelda(celdas[5]);
      const precioCaja = precioCajaRaw > 0
        ? precioCajaRaw
        : (cantidad > 0 && precioMayorista > 0 ? cantidad * precioMayorista : 0);

      return {
        categoria: celdas[0]?.v ? String(celdas[0].v).trim() : "",
        nombre: celdas[1]?.v ? String(celdas[1].v).trim() : "",
        precio_unitario: leerNumeroCelda(celdas[2]),
        cantidad,
        precio_mayorista: precioMayorista,
        precio_caja: precioCaja,
        imagen: celdas[6]?.v ? String(celdas[6].v).trim() : IMAGEN_GENERICA
      };
    }).filter(p => p.nombre && p.nombre.toLowerCase() !== "nombre");

    aplicarFiltros();
  } catch (error) {
    console.error("Error leyendo productos de Google Sheet:", error);
    document.getElementById("grid-productos").innerHTML =
      `<p class="estado-mensaje">No se pudo cargar el inventario en este momento.</p>`;
  }
}

// =========================================================================
// 5. RENDERIZADO DE HISTORIAS Y FLECHA DE SCROLL
// =========================================================================
function renderizarHistorias() {
  const contenedor = document.getElementById("carrusel-categorias");
  if (!contenedor) return;

  const seccionCat = contenedor.closest(".seccion-bloque");
  if (categoriasLista.length <= 1) {
    if (seccionCat) seccionCat.style.display = "none";
    if (categoriaSeleccionada.toLowerCase() !== "todos") {
      categoriaSeleccionada = "Todos";
      aplicarFiltros();
    }
    return;
  }
  if (seccionCat) seccionCat.style.display = "";

  contenedor.innerHTML = categoriasLista.map(cat => `
    <button type="button" 
            class="historia-item ${cat.id.toLowerCase() === categoriaSeleccionada.toLowerCase() ? 'active' : ''}" 
            data-cat="${cat.id}"
            role="tab"
            aria-selected="${cat.id.toLowerCase() === categoriaSeleccionada.toLowerCase()}">
      <div class="historia-thumb">
        <img src="${cat.img}" alt="${cat.nombre}" loading="lazy" onerror="this.src='${IMAGEN_GENERICA}'">
      </div>
      <span class="historia-label">${cat.nombre}</span>
    </button>
  `).join("");

  contenedor.querySelectorAll(".historia-item").forEach(btn => {
    btn.addEventListener("click", () => {
      // Limpiar el buscador si había algo escrito
      const input = document.getElementById("input-busqueda");
      if (input && input.value !== "") {
        input.value = "";
        textoBusqueda = "";
      }

      // Si toca la misma categoría activa, la desmarca y muestra todo
      if (categoriaSeleccionada.toLowerCase() === btn.dataset.cat.toLowerCase()) {
        categoriaSeleccionada = "Todos";
      } else {
        categoriaSeleccionada = btn.dataset.cat;
      }

      document.querySelectorAll(".historia-item").forEach(el => {
        const esActiva = el.dataset.cat.toLowerCase() === categoriaSeleccionada.toLowerCase();
        el.classList.toggle("active", esActiva);
        el.setAttribute("aria-selected", String(esActiva));
      });
      aplicarFiltros();
    });
  });

  setTimeout(actualizarVisibilidadFlecha, 100);
}


function configurarScrollFlecha() {
  const carrusel = document.getElementById("carrusel-categorias");
  const btnFlecha = document.getElementById("btn-scroll-cat");
  if (!carrusel || !btnFlecha) return;

  btnFlecha.addEventListener("click", () => {
    carrusel.scrollBy({ left: 180, behavior: "smooth" });
  });

  carrusel.addEventListener("scroll", actualizarVisibilidadFlecha);
  window.addEventListener("resize", actualizarVisibilidadFlecha);
}

function actualizarVisibilidadFlecha() {
  const carrusel = document.getElementById("carrusel-categorias");
  const btnFlecha = document.getElementById("btn-scroll-cat");
  if (!carrusel || !btnFlecha) return;

  const llegoAlFinal = carrusel.scrollLeft + carrusel.clientWidth >= carrusel.scrollWidth - 8;
  btnFlecha.classList.toggle("oculta", llegoAlFinal);
}


// =========================================================================
// 6. BUSCADOR Y FILTROS EN VIVO
// =========================================================================
// 1. Reemplaza configurarBuscador() por este:
function configurarBuscador() {
  const input = document.getElementById("input-busqueda");

  const resetearCategoriaAlBuscar = () => {
    if (categoriaSeleccionada.toLowerCase() !== "todos") {
      categoriaSeleccionada = "Todos";
      document.querySelectorAll(".historia-item").forEach(el => {
        el.classList.remove("active");
        el.setAttribute("aria-selected", "false");
      });
    }
  };

  // Al tocar el input o empezar a escribir, quita el filtro de categoría y busca en toda la tienda
  input.addEventListener("focus", () => {
    resetearCategoriaAlBuscar();
    aplicarFiltros();
  });

  input.addEventListener("input", (e) => {
    resetearCategoriaAlBuscar();
    textoBusqueda = e.target.value.toLowerCase().trim();
    aplicarFiltros();
  });
}


function aplicarFiltros(resetearPagina = true) {
  if (resetearPagina) {
    paginaActual = 1;
  }

  const filtrados = productosInventario.filter(prod => {
    const coincideCat = categoriaSeleccionada.toLowerCase() === "todos" ||
      prod.categoria.toLowerCase() === categoriaSeleccionada.toLowerCase();
    const coincideTexto = !textoBusqueda ||
      prod.nombre.toLowerCase().includes(textoBusqueda);
    return coincideCat && coincideTexto;
  });

  document.getElementById("subtitulo-filtro").textContent = categoriaSeleccionada.toLowerCase() === "todos" ? "Ofertas Navidad y Año Nuevo"
      : categoriaSeleccionada;

  document.getElementById("contador-productos").textContent =
    `${filtrados.length} ${filtrados.length === 1 ? 'producto' : 'productos'}`;

  // Calcular corte de 30 productos por página
  const totalPaginas = Math.ceil(filtrados.length / PRODUCTOS_POR_PAGINA);
  if (paginaActual > totalPaginas) paginaActual = totalPaginas || 1;

  const inicio = (paginaActual - 1) * PRODUCTOS_POR_PAGINA;
  const fin = inicio + PRODUCTOS_POR_PAGINA;
  const productosPagina = filtrados.slice(inicio, fin);

  renderizarGrilla(productosPagina);
  renderizarPaginacion(totalPaginas);
}

function renderizarPaginacion(totalPaginas) {
  const nav = document.getElementById("paginacion-catalogo");
  if (!nav) return;

  // Si hay 30 productos o menos, oculta los botones de paginación
  if (totalPaginas <= 1) {
    nav.innerHTML = "";
    notificarAlturaPadre();
    return;
  }

  let html = `<button type="button" class="pag-btn" data-pag="${paginaActual - 1}" ${paginaActual === 1 ? "disabled" : ""}>‹ Ant.</button>`;

  for (let i = 1; i <= totalPaginas; i++) {
    html += `<button type="button" class="pag-btn ${i === paginaActual ? "active" : ""}" data-pag="${i}">${i}</button>`;
  }

  html += `<button type="button" class="pag-btn" data-pag="${paginaActual + 1}" ${paginaActual === totalPaginas ? "disabled" : ""}>Sig. ›</button>`;

  nav.innerHTML = html;

  nav.querySelectorAll(".pag-btn:not(:disabled)").forEach(btn => {
    btn.addEventListener("click", () => {
      paginaActual = parseInt(btn.dataset.pag, 10);
      aplicarFiltros(false);
      // Subir suavemente al inicio de los productos al cambiar de página
      document.getElementById("input-busqueda")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  notificarAlturaPadre();
}

// =========================================================================
// 5. COMUNICACIÓN AUTOMÁTICA DE ALTURA CON EL IFRAME DE ENLAZA2.PE
// =========================================================================
function notificarAlturaPadre() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({
    tipo: "ajustarAlturaCatalogo",
    altura: altura
  }, "*");
}

window.addEventListener("load", notificarAlturaPadre);
window.addEventListener("resize", notificarAlturaPadre);
if ("ResizeObserver" in window) {
  new ResizeObserver(notificarAlturaPadre).observe(document.body);
}


/*helper de 10 líneas en localStorage*/
const CACHE_TTL_MS = 15 * 60 * 1000;
async function fetchTextoConCache(clave, url) {
  const guardado = JSON.parse(localStorage.getItem(clave) || "null");
  if (guardado && Date.now() - guardado.ts < CACHE_TTL_MS) return guardado.texto;
  const texto = await (await fetch(url)).text();
  try {
    localStorage.setItem(clave, JSON.stringify({ ts: Date.now(), texto }));
  } catch (e) { }
  return texto;
}
