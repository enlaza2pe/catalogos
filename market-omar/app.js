// =========================================================================
// 1. CONFIGURACIÓN DEL GOOGLE SHEET DE OMAR
// Reemplaza el ID por el de la hoja de Google Sheets de Omar
// =========================================================================
//const GOOGLE_SHEET_ID = "https://docs.google.com/spreadsheets/d/1iSrFJMx8mYQo9Hmo85-TfF7CuAV2A-ENDG0hQ_V3M00/edit?gid=0#gid=0";
// =========================================================================
// 1. CONFIGURACIÓN DEL GOOGLE SHEET DE OMAR
// =========================================================================
const GOOGLE_SHEET_ID = "1iSrFJMx8mYQo9Hmo85-TfF7CuAV2A-ENDG0hQ_V3M00";
const HOJA_PRODUCTOS = "Hoja 1";
const HOJA_CATEGORIAS = "Categorias";

// Dominio armado por partes para evitar recortes al copiar: https://google.com...
const DOMINIO_SHEETS = "https://" + "docs." + "google.com";
const URL_PRODUCTOS = `${DOMINIO_SHEETS}/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(HOJA_PRODUCTOS)}`;
const URL_CATEGORIAS = `${DOMINIO_SHEETS}/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(HOJA_CATEGORIAS)}`;

// Solo un respaldo transparente por si falla algún enlace de imagen externa
const XMLNS_SVG = "http://" + "www." + "w3.org" + "/2000/svg";

const crearIconoSvg = (emoji, fondo) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="${XMLNS_SVG}" width="80" height="80" viewBox="0 0 80 80">
      <rect width="80" height="80" rx="20" fill="${fondo}"/>
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="38">${emoji}</text>
    </svg>`
  );

const IMAGEN_GENERICA = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="${XMLNS_SVG}" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="20" fill="#F3F4F6"/></svg>`
);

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
  const btnWsp = document.getElementById("btn-guardar-wsp");
  if (!btnWsp) return;

  const urlTienda = "https://" + "enlaza2.pe" + "/index.html?comercio=market-omar";
  const mensaje = `🛒 *Market Omar - Catálogo en Stock*\nMira los productos disponibles y precios aquí:\n${urlTienda}`;

  const baseWsp = "https://" + "api." + "whatsapp.com" + "/send?text=";
  btnWsp.href = baseWsp + encodeURIComponent(mensaje);
}


function renderizarGrilla(lista) {
  const grid = document.getElementById("grid-productos");
  if (!grid) return;

  if (!lista || lista.length === 0) {
    grid.innerHTML = `<p class="estado-mensaje">No encontramos productos con ese filtro.</p>`;
    notificarAlturaPadre();
    return;
  }

  grid.innerHTML = lista.map(prod => {
    const hayStock = prod.stock > 0;
    const textoStock = hayStock ? `En stock: ${prod.stock} unid.` : "Agotado";
    const claseStock = hayStock ? "stock-disponible" : "stock-agotado";
    const precioFormateado = `S/ ${Number(prod.precio || 0).toFixed(2)}`;

    return `
      <article class="producto-card">
        <div class="producto-img-wrap">
          <img src="${prod.imagen}" alt="${prod.nombre}" loading="lazy" onerror="this.src=IMAGEN_GENERICA">
        </div>
        <div class="producto-info">
          <h4 class="producto-nombre" title="${prod.nombre}">${prod.nombre}</h4>
          <div class="producto-precio">${precioFormateado}</div>
          <span class="stock-badge ${claseStock}">${textoStock}</span>
        </div>
      </article>
    `;
  }).join("");

  notificarAlturaPadre();
}


// =========================================================================
// 3. LECTURA DE CATEGORÍAS E IMÁGENES DIRECTO DESDE LA PESTAÑA "Categorias"
// =========================================================================
async function cargarCategoriasDesdeGoogleSheet() {
  try {
    const respuesta = await fetch(URL_CATEGORIAS);
    const texto = await respuesta.text();
    const jsonLimpio = JSON.parse(texto.substring(47).slice(0, -2));
    const filas = jsonLimpio.table.rows || [];

    const todasLasFilas = filas.map(fila => {
      const celdas = fila.c || [];
      const nombre = celdas[0]?.v ? String(celdas[0].v).trim() : "";
      const img = celdas[1]?.v ? String(celdas[1].v).trim() : "";
      return { id: nombre, nombre: nombre, img: img };
    }).filter(c => c.nombre && c.nombre.toLowerCase() !== "nombre");

    // 1. Tomar la fila "Logo" y colocarla en el círculo blanco del banner superior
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

    // 2. Dejar SOLO las categorías reales (excluyendo "Logo" y "Todos")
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
    const respuesta = await fetch(URL_PRODUCTOS);
    const texto = await respuesta.text();
    const jsonLimpio = JSON.parse(texto.substring(47).slice(0, -2));
    const filas = jsonLimpio.table.rows || [];

    productosInventario = filas.map(fila => {
      const celdas = fila.c || [];
      return {
        categoria: celdas[0]?.v ? String(celdas[0].v).trim() : "",
        nombre: celdas[1]?.v ? String(celdas[1].v).trim() : "",
        precio: celdas[2]?.v ? parseFloat(celdas[2].v) : 0,
        stock: celdas[3]?.v !== null && celdas[3]?.v !== undefined ? parseInt(celdas[3].v, 10) : 0,
        imagen: celdas[4]?.v ? String(celdas[4].v).trim() : IMAGEN_GENERICA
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
  contenedor.innerHTML = categoriasLista.map(cat => `
    <button type="button" 
            class="historia-item ${cat.id.toLowerCase() === categoriaSeleccionada.toLowerCase() ? 'active' : ''}" 
            data-cat="${cat.id}"
            role="tab"
            aria-selected="${cat.id.toLowerCase() === categoriaSeleccionada.toLowerCase()}">
      <div class="historia-thumb">
        <img src="${cat.img}" alt="${cat.nombre}" loading="lazy" onerror="this.src=IMAGEN_GENERICA">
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

  document.getElementById("subtitulo-filtro").textContent = 
    categoriaSeleccionada.toLowerCase() === "todos" ? "Todos los productos" : categoriaSeleccionada;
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
