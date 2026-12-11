// =========================================================================
// 1. CONFIGURACIÓN DEL GOOGLE SHEET DE OMAR
// Reemplaza el ID por el de la hoja de Google Sheets de Omar
// =========================================================================
//const GOOGLE_SHEET_ID = "https://docs.google.com/spreadsheets/d/1iSrFJMx8mYQo9Hmo85-TfF7CuAV2A-ENDG0hQ_V3M00/edit?gid=0#gid=0";
// =========================================================================
// 1. CONFIGURACIÓN DEL GOOGLE SHEET DE OMAR
// =========================================================================
const GOOGLE_SHEET_ID = "1iSrFJMx8mYQo9Hmo85-TfF7CuAV2A-ENDG0hQ_V3M00";
const NOMBRE_HOJA = "Hoja 1";

// Dominio armado por partes para evitar recortes al copiar: https://google.com...
const DOMINIO_SHEETS = "https://" + "docs." + "google.com";
const SHEET_URL = `${DOMINIO_SHEETS}/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(NOMBRE_HOJA)}`;

// Namespace SVG armado por partes: http://w3.org
const XMLNS_SVG = "http://" + "www." + "w3.org" + "/2000/svg";

const crearIconoSvg = (emoji, fondo) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="${XMLNS_SVG}" width="80" height="80" viewBox="0 0 80 80">
      <rect width="80" height="80" rx="14" fill="${fondo}"/>
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="38">${emoji}</text>
    </svg>`
  );


// =========================================================================
// 2. CATEGORÍAS ESTILO HISTORIAS (Coinciden con tu Google Sheet)
// =========================================================================
const CATEGORIAS_LISTA = [
  { id: "Todos", nombre: "Todos", img: crearIconoSvg("🛒", "#FEF3C7") },
  { id: "Bebidas", nombre: "Bebidas", img: crearIconoSvg("🥤", "#DBEAFE") },
  { id: "Limpieza", nombre: "Limpieza", img: crearIconoSvg("🧴", "#DCFCE7") },
  { id: "Lácteos y huevos", nombre: "Lácteos y huevos", img: crearIconoSvg("🥛", "#FEF9C3") },
  { id: "Panes", nombre: "Panes", img: crearIconoSvg("🥖", "#FFEDD5") },
  { id: "Despensa", nombre: "Despensa", img: crearIconoSvg("🌾", "#F3E8FF") },
  { id: "Congelados", nombre: "Congelados", img: crearIconoSvg("🧊", "#E0F2FE") }
];

// Datos de respaldo mientras Omar llena productos en su Google Sheet
const IMAGEN_GENERICA = crearIconoSvg("📦", "#F3F4F6");

const DATOS_DEMO = [
  { categoria: "Bebidas", nombre: "Gaseosa Inca Kola 1.5L", precio: 5.50, stock: 24, imagen: crearIconoSvg("🟡", "#FEF9C3") },
  { categoria: "Bebidas", nombre: "Gaseosa Coca-Cola 1.5L", precio: 5.50, stock: 32, imagen: crearIconoSvg("🥤", "#FEE2E2") },
  { categoria: "Bebidas", nombre: "Agua Mineral San Luis 2.5L", precio: 2.80, stock: 40, imagen: crearIconoSvg("💧", "#E0F2FE") },
  { categoria: "Despensa", nombre: "Aceite Vegetal Primor 1L", precio: 8.90, stock: 18, imagen: crearIconoSvg("🫙", "#FEF3C7") }
];
let productosInventario = [];
let categoriaSeleccionada = "Todos";
let textoBusqueda = "";

// =========================================================================
// 3. INICIALIZACIÓN Y LECTURA DE GOOGLE SHEETS
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  renderizarHistorias();
  configurarBuscador();
  cargarProductosDesdeGoogleSheet();
});

async function cargarProductosDesdeGoogleSheet() {
  if (GOOGLE_SHEET_ID === "REEMPLAZAR_CON_EL_ID_DE_GOOGLE_SHEET") {
    productosInventario = DATOS_DEMO;
    aplicarFiltros();
    return;
  }

  try {
    const respuesta = await fetch(SHEET_URL);
    const texto = await respuesta.text();
    // Google devuelve JSON envuelto en google.visualization.Query.setResponse(...)
    const jsonLimpio = JSON.parse(texto.substring(47).slice(0, -2));
    const filas = jsonLimpio.table.rows;

    productosInventario = filas.map(fila => {
      const celdas = fila.c || [];
      return {
        categoria: celdas[0]?.v ? String(celdas[0].v).trim() : "Despensa",
        nombre: celdas[1]?.v ? String(celdas[1].v).trim() : "Producto sin nombre",
        precio: celdas[2]?.v ? parseFloat(celdas[2].v) : 0,
        stock: celdas[3]?.v !== null && celdas[3]?.v !== undefined ? parseInt(celdas[3].v, 10) : 0,
        imagen: celdas[4]?.v ? String(celdas[4].v).trim() : "https://flaticon.com"
      };
    }).filter(p => p.nombre !== "Producto sin nombre" && p.nombre.toLowerCase() !== "nombre");

    aplicarFiltros();
  } catch (error) {
    console.error("Error leyendo Google Sheet:", error);
    productosInventario = DATOS_DEMO;
    aplicarFiltros();
  }
}

// =========================================================================
// 4. RENDERIZADO DE HISTORIAS Y PRODUCTOS
// =========================================================================
function renderizarHistorias() {
  const contenedor = document.getElementById("carrusel-categorias");
  contenedor.innerHTML = CATEGORIAS_LISTA.map(cat => `
    <button type="button" 
            class="historia-item ${cat.id === categoriaSeleccionada ? 'active' : ''}" 
            data-cat="${cat.id}"
            role="tab"
            aria-selected="${cat.id === categoriaSeleccionada}">
      <div class="historia-thumb">
        <img src="${cat.img}" alt="${cat.nombre}" loading="lazy">
      </div>
      <span class="historia-label">${cat.nombre}</span>
    </button>
  `).join("");

  contenedor.querySelectorAll(".historia-item").forEach(btn => {
    btn.addEventListener("click", () => {
      categoriaSeleccionada = btn.dataset.cat;
      document.querySelectorAll(".historia-item").forEach(el => {
        const esActiva = el.dataset.cat === categoriaSeleccionada;
        el.classList.toggle("active", esActiva);
        el.setAttribute("aria-selected", String(esActiva));
      });
      aplicarFiltros();
    });
  });
}

function configurarBuscador() {
  const input = document.getElementById("input-busqueda");
  input.addEventListener("input", (e) => {
    textoBusqueda = e.target.value.toLowerCase().trim();
    aplicarFiltros();
  });
}

function aplicarFiltros() {
  const filtrados = productosInventario.filter(prod => {
    const coincideCat = categoriaSeleccionada === "Todos" || 
                        prod.categoria.toLowerCase() === categoriaSeleccionada.toLowerCase();
    const coincideTexto = !textoBusqueda || 
                          prod.nombre.toLowerCase().includes(textoBusqueda);
    return coincideCat && coincideTexto;
  });

  // Actualizar subtítulo y contador
  document.getElementById("subtitulo-filtro").textContent = 
    categoriaSeleccionada === "Todos" ? "Todos los productos" : categoriaSeleccionada;
  document.getElementById("contador-productos").textContent = 
    `${filtrados.length} ${filtrados.length === 1 ? 'producto' : 'productos'}`;

  renderizarGrilla(filtrados);
}

function renderizarGrilla(lista) {
  const grid = document.getElementById("grid-productos");

  if (lista.length === 0) {
    grid.innerHTML = `<p class="estado-mensaje">No encontramos productos con ese filtro.</p>`;
    notificarAlturaPadre();
    return;
  }

  grid.innerHTML = lista.map(prod => {
    const hayStock = prod.stock > 0;
    const textoStock = hayStock ? `En stock: ${prod.stock} unid.` : "Agotado";
    const claseStock = hayStock ? "stock-disponible" : "stock-agotado";
    const precioFormateado = `S/ ${prod.precio.toFixed(2)}`;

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
