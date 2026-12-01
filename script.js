// Al abrir index.html como archivo local, la página funciona en modo visual; la API solo responde al iniciar el backend Flask.
window.MILA_PERU_CONFIG = window.MILA_PERU_CONFIG || {
  catalogEndpoint: "https://ceramica-milano-api-37462974860.us-central1.run.app/api/catalog",
  quoteEndpoint: "",
  purchaseEndpoint: "https://ceramica-milano-api-37462974860.us-central1.run.app/api/purchases"
};

const fallbackProducts = [
  {
    id: 1, name: "Velo", category: "urinarios", label: "Urinario suspendido", badge: "Nuevo",
    sku: "CMP-UR-VEL-01", imageIndex: 0,
    description: "Urinario suspendido de perfil ligero, creado para baños contemporáneos de alto tránsito y fácil mantenimiento.",
    colors: [{ name: "Blanco brillo", hex: "#f5f3ec" }, { name: "Marfil", hex: "#ddd4c6" }, { name: "Grafito mate", hex: "#444541" }],
    features: ["Acabado cerámico", "Diseño de descarga referencial", "Fijación oculta", "52 × 34 × 30 cm"],
    prices: { retail: 289, wholesale: 239, wholesaleMin: 6 }
  },
  {
    id: 2, name: "Línea", category: "urinarios", label: "Urinario compacto", badge: "Profesional",
    sku: "CMP-UR-LIN-02", imageIndex: 1,
    description: "Una pieza compacta de geometría suave, pensada para optimizar el espacio sin sacrificar presencia ni comodidad.",
    colors: [{ name: "Blanco brillo", hex: "#f5f3ec" }, { name: "Arena", hex: "#c8b8a2" }, { name: "Negro satinado", hex: "#292a28" }],
    features: ["Acabado cerámico", "Sifón integrado", "Limpieza rápida", "49 × 32 × 29 cm"],
    prices: { retail: 249, wholesale: 205, wholesaleMin: 6 }
  },
  {
    id: 3, name: "Sfera", category: "lavaderos", label: "Lavatorio de sobreponer", badge: "Favorito",
    sku: "CMP-LV-SFE-03", imageIndex: 2,
    description: "Lavatorio circular de sobreponer con borde fino y profundidad confortable. Un volumen limpio para espacios serenos.",
    colors: [{ name: "Blanco brillo", hex: "#f5f3ec" }, { name: "Blanco mate", hex: "#e9e6de" }, { name: "Terracota", hex: "#a86d53" }],
    features: ["Borde ultrafino", "Sin rebosadero", "Desagüe estándar", "Ø 40 × 14 cm"],
    prices: { retail: 199, wholesale: 159, wholesaleMin: 8 }
  },
  {
    id: 4, name: "Arco", category: "lavaderos", label: "Lavatorio de encimera", badge: "Colección 26",
    sku: "CMP-LV-ARC-04", imageIndex: 3,
    description: "Lavatorio ovalado de gran amplitud, con curvas continuas que aportan ligereza a encimeras residenciales y hoteleras.",
    colors: [{ name: "Blanco brillo", hex: "#f5f3ec" }, { name: "Marfil", hex: "#ddd4c6" }, { name: "Verde salvia", hex: "#899181" }],
    features: ["Formato ovalado", "Acabado esmaltado", "Instalación sobre encimera", "58 × 38 × 15 cm"],
    prices: { retail: 279, wholesale: 225, wholesaleMin: 8 }
  },
  {
    id: 5, name: "Garda", category: "accesorios", label: "Set de baño · 3 piezas", badge: "Esencial",
    sku: "CMP-AC-GAR-05", imageIndex: 4,
    description: "Set coordinado de dosificador, vaso y bandeja en cerámica esmaltada para completar el baño con una misma línea visual.",
    colors: [{ name: "Blanco brillo", hex: "#f5f3ec" }, { name: "Arena", hex: "#c8b8a2" }, { name: "Grafito", hex: "#4b4c48" }],
    features: ["3 piezas coordinadas", "Dosificador con bomba metálica", "Base antideslizante", "Fácil limpieza"],
    prices: { retail: 109, wholesale: 85, wholesaleMin: 12 }
  },
  {
    id: 6, name: "Como", category: "accesorios", label: "Dosificador cerámico", badge: "Nuevo",
    sku: "CMP-AC-COM-06", imageIndex: 5,
    description: "Dosificador de líneas sencillas con vaso complementario. Detalles funcionales con el acabado de la colección Cerámica Milano.",
    colors: [{ name: "Blanco brillo", hex: "#f5f3ec" }, { name: "Rosa arcilla", hex: "#bc8f7d" }, { name: "Negro satinado", hex: "#292a28" }],
    features: ["Capacidad de 350 ml", "Bomba metálica", "Acabado cerámico", "Dosificador + vaso"],
    prices: { retail: 59, wholesale: 45, wholesaleMin: 18 }
  }
];

let products = fallbackProducts;
let activeProduct = null;
let activePriceType = "retail";
let selectedColor = "";

const grid = document.querySelector("#product-grid");
const count = document.querySelector("#product-count");
const filters = [...document.querySelectorAll(".filter-button")];
const dialog = document.querySelector("#product-dialog");
const dialogPhoto = document.querySelector("#dialog-photo");
const galleryThumbs = [...document.querySelectorAll(".gallery-thumb")];
const priceOptions = [...document.querySelectorAll(".price-option")];

const currency = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" })[character]);
}

function spritePosition(imageIndex = 0) {
  const safeIndex = Math.max(0, Math.min(5, Number(imageIndex) || 0));
  return { x: ["0%", "50%", "100%"][safeIndex % 3], y: safeIndex < 3 ? "0%" : "100%" };
}

function spriteStyle(product) {
  const position = spritePosition(product.imageIndex);
  return `--product-x:${position.x};--product-y:${position.y}`;
}

function categoryName(category) {
  return ({ urinarios: "Urinarios", lavaderos: "Lavatorios", accesorios: "Accesorios de baño" })[category] || category;
}

function normalizeRemoteProducts(remoteProducts) {
  return remoteProducts.map((remote, index) => {
    const local = fallbackProducts.find(item => String(item.id) === String(remote.id))
      || fallbackProducts.find(item => item.name.toLowerCase() === String(remote.name || "").toLowerCase())
      || fallbackProducts[index % fallbackProducts.length];
    return {
      ...local,
      ...remote,
      imageIndex: Number.isInteger(remote.imageIndex) ? remote.imageIndex : local.imageIndex,
      colors: Array.isArray(remote.colors) ? remote.colors : local.colors,
      features: Array.isArray(remote.features) ? remote.features : local.features,
      prices: { ...local.prices, ...(remote.prices || {}) }
    };
  });
}

function renderProducts(filter = "todos") {
  const visible = filter === "todos" ? products : products.filter(product => product.category === filter);
  grid.innerHTML = visible.map(product => `
    <article class="product-card">
      <button class="product-card-button" type="button" data-product-id="${escapeHtml(product.id)}" aria-label="Ver detalles y precios de ${escapeHtml(product.name)}">
        <div class="product-visual">
          <div class="product-photo product-sprite" style="${spriteStyle(product)}" role="img" aria-label="${escapeHtml(product.label)} ${escapeHtml(product.name)}"></div>
          <span class="product-badge">${escapeHtml(product.badge)}</span>
        </div>
        <div class="product-meta">
          <div><p>${escapeHtml(product.label)}</p><h3>${escapeHtml(product.name)}</h3>
          <div class="card-prices"><span>Minorista ${currency.format(product.prices.retail)}</span>
          <strong>Mayorista ${currency.format(product.prices.wholesale)}</strong><small>desde ${product.prices.wholesaleMin} unidades</small></div></div>
          <span class="product-arrow" aria-hidden="true">↗</span>
        </div>
      </button>
    </article>
  `).join("");
  count.textContent = visible.length;
}

async function loadCatalog() {
  const endpoint = window.MILA_PERU_CONFIG.catalogEndpoint;
  if (!endpoint) return renderProducts();
  try {
    const response = await fetch(endpoint);
    if (!response.ok) throw new Error("No se pudo cargar el catálogo");
    const data = await response.json();
    const remoteProducts = Array.isArray(data) ? data : data.products;
    products = normalizeRemoteProducts(remoteProducts);
  } catch (error) {
    console.warn("Usando catálogo local:", error.message);
  }
  renderProducts();
}

function applyProductSprite(element, product) {
  const position = spritePosition(product.imageIndex);
  element.style.setProperty("--product-x", position.x);
  element.style.setProperty("--product-y", position.y);
  // MILANO FOTO ESTATICA V2
  if (element === dialogPhoto) {
    const gallery = element.closest(".product-gallery");

    if (gallery) {
      gallery.classList.add("milano-static-gallery");

      gallery.style.setProperty(
        "--fixed-product-image",
        `url("assets/productos/producto-${product.imageIndex}.png")`
      );

      const layout = gallery.parentElement;
      layout.classList.add("milano-static-layout");
    }
  }

  const tile = Number(product.imageIndex);

  if (Number.isInteger(tile) && tile >= 0 && tile < 6) {
    element.classList.add("milano-isolated");
    element.style.setProperty(
      "--milano-image",
      `url("assets/productos/producto-${tile}.png")`
    );
  }

}

function setGalleryView(view) {
  const selectedView = Number(view);
  dialogPhoto.classList.toggle("view-detail", selectedView === 1);
  dialogPhoto.classList.toggle("view-close", selectedView === 2);
  document.querySelector("#gallery-counter").textContent = `0${selectedView + 1} / 03`;
  galleryThumbs.forEach((thumb, index) => {
    const isActive = index === selectedView;
    thumb.classList.toggle("is-active", isActive);
    thumb.setAttribute("aria-pressed", String(isActive));
  });
}

function updatePrice() {
  if (!activeProduct) return;
  document.querySelector("#dialog-price").textContent = currency.format(activeProduct.prices[activePriceType]);
  updatePurchaseTotal(true);
  document.querySelector("#price-label").textContent = activePriceType === "retail" ? "Precio por menor" : "Precio por mayor";
  priceOptions.forEach(option => {
    const isActive = option.dataset.price === activePriceType;
    option.classList.toggle("is-active", isActive);
    option.setAttribute("aria-pressed", String(isActive));
  });
}

function openProduct(productId) {
  activeProduct = products.find(product => String(product.id) === String(productId));
  if (!activeProduct) return;
  activePriceType = "retail";
  selectedColor = activeProduct.colors[0]?.name || "";

  document.querySelector("#dialog-category").textContent = activeProduct.label;
  document.querySelector("#dialog-product-name").textContent = activeProduct.name;
  document.querySelector("#dialog-description").textContent = activeProduct.description;
  document.querySelector("#dialog-sku").textContent = `Código: ${activeProduct.sku}`;
  document.querySelector("#wholesale-min").textContent = `Desde ${activeProduct.prices.wholesaleMin} unidades`;
  document.querySelector("#selected-color").textContent = selectedColor;
  dialogPhoto.setAttribute("aria-label", `${activeProduct.label} ${activeProduct.name}, vista de producto`);
  applyProductSprite(dialogPhoto, activeProduct);
  document.querySelectorAll(".thumb-photo").forEach(photo => applyProductSprite(photo, activeProduct));

  document.querySelector("#color-options").innerHTML = activeProduct.colors.map((color, index) => `
    <button class="color-swatch ${index === 0 ? "is-active" : ""}" type="button"
      style="--swatch:${escapeHtml(color.hex)}" data-color="${escapeHtml(color.name)}"
      aria-label="${escapeHtml(color.name)}" aria-pressed="${index === 0}"></button>
  `).join("");
  document.querySelector("#feature-list").innerHTML = activeProduct.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join("");

  setGalleryView(0);
  document.querySelector("#purchase-quantity").value = 1;
  document.querySelector("#purchase-method").value = "CARD_SIMULATED";
  document.querySelector("#purchase-feedback").textContent = "";
  updatePrice();
  dialog.showModal();
  document.body.classList.add("dialog-open");
}

function closeProduct() {
  dialog.close();
}

filters.forEach(button => button.addEventListener("click", () => {
  filters.forEach(item => {
    const active = item === button;
    item.classList.toggle("is-active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  renderProducts(button.dataset.filter);
}));

grid.addEventListener("click", event => {
  const button = event.target.closest("[data-product-id]");
  if (button) openProduct(button.dataset.productId);
});

document.querySelector("#dialog-close").addEventListener("click", closeProduct);
dialog.addEventListener("click", event => { if (event.target === dialog) closeProduct(); });
dialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
galleryThumbs.forEach(thumb => thumb.addEventListener("click", () => setGalleryView(thumb.dataset.view)));

document.querySelector("#color-options").addEventListener("click", event => {
  const swatch = event.target.closest("[data-color]");
  if (!swatch) return;
  selectedColor = swatch.dataset.color;
  document.querySelector("#selected-color").textContent = selectedColor;
  document.querySelectorAll(".color-swatch").forEach(item => {
    const isActive = item === swatch;
    item.classList.toggle("is-active", isActive);
    item.setAttribute("aria-pressed", String(isActive));
  });
});

priceOptions.forEach(option => option.addEventListener("click", () => {
  activePriceType = option.dataset.price;
  updatePrice();
}));

document.querySelector("#dialog-quote").addEventListener("click", () => {
  if (!activeProduct) return;
  const interest = document.querySelector("[name='interest']");
  const message = document.querySelector("[name='message']");
  interest.value = categoryName(activeProduct.category);
  message.value = `Me interesa ${activeProduct.name} en color ${selectedColor}, con precio ${activePriceType === "retail" ? "por menor" : "por mayor"}.`;
  closeProduct();
  document.querySelector("#contacto").scrollIntoView({ behavior: "smooth" });
  setTimeout(() => message.focus(), 450);
});

const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".main-nav");
function closeMenu() {
  nav.classList.remove("is-open");
  document.body.classList.remove("menu-open");
  menuButton.setAttribute("aria-expanded", "false");
}
menuButton.addEventListener("click", () => {
  const open = !nav.classList.contains("is-open");
  nav.classList.toggle("is-open", open);
  document.body.classList.toggle("menu-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
});
nav.addEventListener("click", event => { if (event.target.closest("a")) closeMenu(); });

const form = document.querySelector("#quote-form");
const formStatus = document.querySelector("#form-status");
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const payload = Object.fromEntries(new FormData(form));
  const submitButton = form.querySelector("button[type='submit']");
  submitButton.disabled = true;
  submitButton.firstChild.textContent = "Enviando… ";
  try {
    if (window.MILA_PERU_CONFIG.quoteEndpoint) {
      const response = await fetch(window.MILA_PERU_CONFIG.quoteEndpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error("No se pudo enviar la solicitud");
    } else {
      window.dispatchEvent(new CustomEvent("milaperu:quote-request", { detail: payload }));
      await new Promise(resolve => setTimeout(resolve, 650));
    }
    formStatus.textContent = window.MILA_PERU_CONFIG.quoteEndpoint
      ? "Solicitud enviada al servicio configurado."
      : "Formulario de demostración: no se ha enviado una solicitud comercial.";
    form.reset();
  } catch (error) {
    formStatus.textContent = "No se pudo procesar el formulario. No se ha enviado ninguna solicitud.";
  } finally {
    submitButton.disabled = false;
    submitButton.firstChild.textContent = "Solicitar asesoría ";
  }
});

let toastTimer;
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

document.querySelector("#year").textContent = new Date().getFullYear();
loadCatalog();


// Compra simulada: el cliente calcula el total para mostrarlo, pero el backend
// vuelve a validar producto, modalidad, cantidad y precio antes de guardar.
const purchaseQuantity = document.querySelector("#purchase-quantity");
const purchaseMethod = document.querySelector("#purchase-method");
const purchaseButton = document.querySelector("#simulate-purchase");
const purchaseFeedback = document.querySelector("#purchase-feedback");


function renderMilanoPerformance(result) {
  if (!Number.isInteger(result.successfulRecords)) return;

  document.getElementById("milano-performance")?.remove();

  const panel = document.createElement("section");
  panel.id = "milano-performance";
  panel.className = "milano-performance";

  const title = document.createElement("h3");
  title.textContent = "MILANO PERFORMANCE";
  panel.appendChild(title);

  const grid = document.createElement("div");
  grid.className = "milano-metrics";

  const metrics = [
    ["Solicitados", result.quantity],
    ["Exitosos", result.successfulRecords],
    ["Fallidos", result.failedRecords],
    ["Sin confirmar", result.unconfirmedRecords],
    ["Tiempo total (ms)", result.durationMs],
    ["Registros por segundo", result.throughputRps]
  ];

  metrics.forEach(([label, value]) => {
    const card = document.createElement("div");
    const name = document.createElement("span");
    const number = document.createElement("strong");

    name.textContent = label;
    number.textContent = value ?? "—";

    card.append(name, number);
    grid.appendChild(card);
  });

  panel.appendChild(grid);

  const status = document.createElement("p");
  status.textContent = "Estado: " + result.status;
  panel.appendChild(status);

  const reference = document.createElement("small");
  reference.textContent = "Ejecucion: " + result.testRunId;
  panel.appendChild(reference);

  purchaseFeedback.insertAdjacentElement("afterend", panel);
}

function updatePurchaseTotal(adjustMinimum = false) {
  if (!activeProduct) return;
  const min = activePriceType === "wholesale" ? activeProduct.prices.wholesaleMin : 1;
  const max = activePriceType === "wholesale" ? 10000 : activeProduct.prices.wholesaleMin - 1;
  purchaseQuantity.min = String(min);
  purchaseQuantity.max = String(max);
  const count = Number(purchaseQuantity.value);
  if (adjustMinimum && (!Number.isInteger(count) || count < min || count > max)) purchaseQuantity.value = String(min);
  const current = Number(purchaseQuantity.value);
  const valid = Number.isInteger(current) && current >= min && current <= max;
  document.querySelector("#purchase-min-hint").textContent = `Cantidad mínima: ${min} ${min === 1 ? "unidad" : "unidades"}. Máximo por compra: ${max}.`;
  document.querySelector("#purchase-total").textContent = valid
    ? currency.format(current * activeProduct.prices[activePriceType]) : "Cantidad no válida";
  purchaseButton.disabled = !valid;
}

purchaseQuantity.addEventListener("input", () => updatePurchaseTotal(false));
priceOptions.forEach(option => option.addEventListener("click", () => {
  purchaseFeedback.textContent = "";
  updatePurchaseTotal(true);
}));

// MILANO PAGO INDIVIDUAL V1
let milanoIndividualBusy = false;
let milanoIndividualUnconfirmed = false;
purchaseButton.addEventListener("click", async () => {
  if (milanoIndividualBusy || !activeProduct) return;
  if (milanoIndividualUnconfirmed) {
    purchaseFeedback.textContent = "Hay un pedido pendiente de verificar. Revisa BigQuery antes de volver a comprar.";
    return;
  }
  updatePurchaseTotal(false);
  if (purchaseButton.disabled) return;
  if (location.protocol === "file:") {
    purchaseFeedback.textContent = "Abre la tienda desde el servidor para finalizar tu pedido.";
    return;
  }
  const endpoint = window.MILA_PERU_CONFIG.purchaseEndpoint;
  if (!endpoint) {
    purchaseFeedback.textContent = "El servicio de compras no está disponible.";
    return;
  }
  const product = activeProduct;
  const quantity = Number(purchaseQuantity.value);
  const unitPrice = Number(quantity >= product.prices.wholesaleMin ? product.prices.wholesale : product.prices.retail);
  const data = {
    productId: product.sku,
    quantity,
    color: selectedColor,
    customerName: "Comprador de prueba",
    customerEmail: "simulacion@example.com"
  };
  milanoIndividualBusy = true;
  purchaseButton.disabled = true;
  purchaseFeedback.textContent = "";
  let sent = false;
  let confirmed = false;
  try {
    const choice = await milanoConfirmPayment([{name: product.name, quantity, unitPrice}]);
    if (!choice) return;
    data.paymentMethod = choice;
    purchaseFeedback.textContent = "Procesando tu pedido…";
    sent = true;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if ([400, 401, 403, 429].includes(response.status)) {
      sent = false;
      const failure = await response.json().catch(() => ({}));
      throw new Error(failure.message || "La solicitud fue rechazada.");
    }
    const result = await response.json();
    if (!response.ok || !result.ok || Number(result.successfulRecords) !== quantity ||
        Number(result.failedRecords || 0) !== 0 || Number(result.unconfirmedRecords || 0) !== 0) {
      throw new Error("Resultado pendiente de verificar. " + (result.testRunId || ""));
    }
    confirmed = true;
    purchaseFeedback.textContent = `Pedido confirmado: ${result.orderId} · ${currency.format(result.total)}. No se realizó ningún cobro.`;
    try { renderMilanoPerformance(result); } catch (error) { console.warn("Panel de rendimiento no disponible", error); }
    try { showToast("Pedido confirmado"); } catch (error) { console.warn(error); }
    milanoShowReceipt([{
      product: result.product || product.name,
      quantity: result.quantity ?? quantity,
      total: Number(result.total),
      orderId: result.orderId,
      testRunId: result.testRunId
    }], Number(result.successfulRecords), choice);
  } catch (error) {
    if (confirmed) {
      purchaseFeedback.textContent += " El resumen visual no está disponible.";
    } else {
      if (sent) milanoIndividualUnconfirmed = true;
      purchaseFeedback.textContent = sent
        ? `No se pudo confirmar todo el pedido: ${error.message}. No repitas la compra sin revisar BigQuery.`
        : `No se completó el pedido: ${error.message}`;
    }
  } finally {
    milanoIndividualBusy = false;
    updatePurchaseTotal(false);
  }
});

// ===== CARRITO CERAMICA MILANO =====
(() => {
  const storageKey = "milano-cart-v1";
  let cart = [];
  let busy = false;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(saved)) cart = saved;
  } catch {}

  function saveCart() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {}
  }

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "milano-cart-trigger";
  document.body.appendChild(trigger);

  const drawer = document.createElement("dialog");
  drawer.className = "milano-cart-drawer";
  drawer.innerHTML = `
    <div class="milano-cart-heading">
      <div><small>CERÁMICA MILANO</small>
      <h2>Mi carrito</h2></div>
      <button type="button" id="cart-close">✕</button>
    </div>
    <div id="cart-items"></div>
    <div class="milano-cart-summary">
      <p>Unidades: <strong id="cart-units">0</strong></p>
      <h3>Total: <span id="cart-total">S/ 0.00</span></h3>
      
      
      <button type="button" id="cart-checkout">
        FINALIZAR COMPRA
      </button>
      <p id="cart-status" role="status"></p>
      <small>No se realizan pagos reales.</small>
    </div>`;
  document.body.appendChild(drawer);

  const add = document.createElement("button");
  add.type = "button";
  add.className = "milano-add-cart";
  add.textContent = "＋ AGREGAR AL CARRITO";
  purchaseButton.insertAdjacentElement("beforebegin", add);

  const findProduct = item =>
    products.find(p => String(p.sku) === item.sku);

  const getPrice = (p, q) =>
    q >= p.prices.wholesaleMin
      ? p.prices.wholesale : p.prices.retail;

  const message = text => {
    drawer.querySelector("#cart-status").textContent = text;
  };

  function renderCart() {
    const list = drawer.querySelector("#cart-items");
    list.replaceChildren();

    let total = 0;
    let units = 0;
    let valid = true;

    cart.forEach((item, index) => {
      const p = findProduct(item);
      if (!p) valid = false;

      const price = p ? getPrice(p, item.quantity) : 0;
      const subtotal = price * item.quantity;
      units += item.quantity;
      total += subtotal;

      const row = document.createElement("div");
      row.className = "milano-cart-item";

      const name = document.createElement("h3");
      name.textContent = p ? p.name : item.sku;

      const detail = document.createElement("p");
      detail.textContent = item.color + " · " +
        (item.review ? "Pendiente de verificar en BigQuery" :
        currency.format(price) + " por unidad");

      const quantity = document.createElement("input");
      quantity.type = "number";
      quantity.min = "1";
      quantity.max = "10000";
      quantity.step = "1";
      quantity.value = item.quantity;
      quantity.disabled = busy || !!item.review;
      quantity.setAttribute("aria-label", "Cantidad");

      quantity.onchange = () => {
        const q = Number(quantity.value);
        if (Number.isInteger(q) && q >= 1 && q <= 10000) {
          item.quantity = q;
          saveCart();
        }
        renderCart();
      };

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Eliminar";
      remove.disabled = busy;
      remove.onclick = () => {
        cart.splice(index, 1);
        saveCart();
        renderCart();
      };

      const amount = document.createElement("strong");
      amount.textContent = currency.format(subtotal);

      
      const template = document.querySelector(".thumb-photo");
      const photo = template
        ? template.cloneNode(false)
        : document.createElement("span");

      photo.removeAttribute("id");
      photo.classList.remove("view-detail", "view-close");
      photo.classList.add("milano-cart-photo");
      photo.setAttribute("aria-hidden", "true");

      if (p) applyProductSprite(photo, p);

      const info = document.createElement("div");
      info.className = "milano-cart-info";

      const mode = document.createElement("span");
      mode.className = "milano-cart-mode";
      mode.textContent = p && item.quantity >= p.prices.wholesaleMin
        ? "PRECIO MAYORISTA" : "PRECIO MINORISTA";

      const controls = document.createElement("div");
      controls.className = "milano-cart-controls";

      function stepButton(text, delta) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = text;
        btn.disabled = busy || !!item.review;
        btn.setAttribute("aria-label",
          delta > 0 ? "Aumentar cantidad" : "Disminuir cantidad");

        btn.onclick = () => {
          const next = item.quantity + delta;
          const units = cart.reduce((n, i) => n + i.quantity, 0);

          if (next < 1 || next > 10000 ||
              units + delta > 10000) return;

          quantity.value = next;
          quantity.onchange();
        };

        return btn;
      }

      controls.append(
        stepButton("-", -1),
        quantity,
        stepButton("+", 1)
      );

      remove.textContent = "Eliminar";
      remove.className = "milano-cart-remove";
      remove.disabled = busy || !!item.review;

      info.append(name, detail, mode, controls);

      const side = document.createElement("div");
      side.className = "milano-cart-amount";
      side.append(amount, remove);

      row.append(photo, info, side);

      list.appendChild(row);
    });

    if (!cart.length) list.textContent = "Tu carrito está vacío.";

    trigger.textContent = `▣ CARRITO (${units})`;
    drawer.querySelector("#cart-units").textContent = units;
    drawer.querySelector("#cart-total").textContent =
      currency.format(total);

    drawer.querySelector("#cart-checkout").disabled =
      busy || !valid || !cart.length ||
      units > 10000 || cart.some(item => item.review);
  }

  add.onclick = () => {
    if (!activeProduct) return;
    const quantity = Number(purchaseQuantity.value);

    if (!Number.isInteger(quantity) ||
        quantity < 1 || quantity > 10000) {
      showToast("Selecciona una cantidad válida.");
      return;
    }

    const sku = String(activeProduct.sku);
    const color = selectedColor || "";
    const previous = cart.find(i =>
      i.sku === sku && i.color === color);

    const units = cart.reduce((n, i) => n + i.quantity, 0);

    if (units + quantity > 10000 || previous?.review) {
      showToast("Revisa el carrito antes de continuar.");
      return;
    }

    if (previous) previous.quantity += quantity;
    else cart.push({ sku, color, quantity });

    saveCart();
    renderCart();
    showToast("Producto agregado al carrito.");
  };

  trigger.onclick = () => {
    renderCart();
    drawer.showModal();
  };

  drawer.querySelector("#cart-close").onclick = () => {
    if (!busy) drawer.close();
  };

  drawer.addEventListener("cancel", event => {
    if (busy) event.preventDefault();
  });

  drawer.addEventListener("close", () => {
  });

  drawer.querySelector("#cart-checkout").onclick = async () => {


    if (busy || cart.some(i => i.review)) return;

    const itemsForPayment = cart.map(item => {
      const p = findProduct(item);
      return p ? {name:p.name, quantity:item.quantity, unitPrice:Number(getPrice(p,item.quantity))} : {};
    });
    const paymentChoice = await milanoConfirmPayment(itemsForPayment);
    if (!paymentChoice || busy || cart.some(i => i.review)) return;

    busy = true;
    renderCart();

    let successful = 0;
    const receiptRows = [];
    message("Procesando pedido simulado...");

    try {
      for (const item of [...cart]) {
        item.review = true;
        saveCart();

        message("Procesando " + item.sku + "...");

        const response = await fetch(
          window.MILA_PERU_CONFIG.purchaseEndpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              productId: item.sku,
              quantity: item.quantity,
              color: item.color,
              customerName: "Comprador de prueba",
              customerEmail: "simulacion@example.com",
              paymentMethod: paymentChoice
            })
          }
        );

        if ([400, 401, 403, 429].includes(response.status)) {
          item.review = false;
          saveCart();
          throw new Error("Solicitud rechazada. Revisa los datos o el límite de la demo.");
        }

        const result = await response.json();

        if (!response.ok || !result.ok ||
            result.successfulRecords !== item.quantity) {
          throw new Error(
            "Resultado pendiente de verificar. " +
            (result.testRunId || "")
          );
        }

        receiptRows.push({product:result.product || item.sku, quantity:result.quantity ?? item.quantity,
          total:Number(result.total), orderId:result.orderId, testRunId:result.testRunId});
        successful += result.successfulRecords;
        cart = cart.filter(i => i !== item);
        saveCart();
        renderCart();
      }

      message("Compra completada: " + successful +
        " registros exitosos.");
      showToast("Carrito procesado correctamente.");
      milanoShowReceipt(receiptRows, successful, paymentChoice);

    } catch (error) {
      message(error.message + " Confirmados: " + successful +
        ". No repitas operaciones pendientes sin revisar BigQuery.");
    } finally {
      busy = false;
      renderCart();
    }
  };

  renderCart();
})();


// MILANO ZOOM INTERACTIVO

function updateMilanoZoomSize() {
  const rect = dialogPhoto.getBoundingClientRect();
  const size = Math.min(rect.width, rect.height);

  if (size > 0) {
    dialogPhoto.style.setProperty("--milano-base", size + "px");
  }
}

new ResizeObserver(updateMilanoZoomSize).observe(dialogPhoto);

dialogPhoto.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse") return;

  const rect = dialogPhoto.getBoundingClientRect();

  const x = Math.max(0, Math.min(100,
    (event.clientX - rect.left) / rect.width * 100));

  const y = Math.max(0, Math.min(100,
    (event.clientY - rect.top) / rect.height * 100));

  dialogPhoto.style.setProperty("--milano-focus-x", x + "%");
  dialogPhoto.style.setProperty("--milano-focus-y", y + "%");
});

dialogPhoto.addEventListener("pointerleave", () => {
  dialogPhoto.style.removeProperty("--milano-focus-x");
  dialogPhoto.style.removeProperty("--milano-focus-y");
});


// MILANO CHECKOUT TARJETA V1
function milanoPaymentDialog(title) {
  const d = document.createElement('dialog');
  d.className = 'milano-pay-dialog';
  d.setAttribute('aria-label', title);
  document.body.append(d);
  return d;
}
function milanoConfirmPayment(items) {
  if (document.querySelector('.milano-pay-dialog[open]')) return Promise.resolve(null);
  if (!items.length || items.some(i => !i.name || !Number.isInteger(i.quantity) || i.quantity < 1 || !Number.isFinite(i.unitPrice))) return Promise.resolve(null);
  const d = milanoPaymentDialog('Finalizar compra');
  d.innerHTML = `<div class="mp-top"><span>CERÁMICA MILANO / PAGO</span><button type="button" class="mp-close" aria-label="Cerrar">×</button></div>
  <h2>Finaliza tu compra</h2><p class="mp-muted">Selecciona tu método de pago.</p>
  <div class="mp-methods"><label><input type="radio" name="mp-method" value="SIMULATED_CARD" checked> Tarjeta de crédito o débito</label><label><input type="radio" name="mp-method" value="SIMULATED_TRANSFER"> Transferencia bancaria</label></div>
  <div class="mp-card"><div class="mp-card-brand">MILANO <small>CRÉDITO / DÉBITO</small></div><div class="mp-chip"></div><div class="mp-number">•••• •••• •••• 4242</div><div class="mp-card-bottom"><span>TITULAR DE PRUEBA</span><span>12/30</span></div></div>
  <div class="mp-transfer" hidden>Has seleccionado transferencia bancaria.</div>
  <p class="mp-muted">Entorno de demostración: no se realizarán cobros. Utiliza únicamente datos de prueba.</p>
  <div class="mp-summary"></div><div class="mp-total"><span>Total del pedido</span><strong></strong></div>
  <button type="button" class="mp-primary">CONFIRMAR PAGO →</button><button type="button" class="mp-cancel">Seguir comprando</button>`;
  const fmt = new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'});
  let total = 0;
  items.forEach(i => {
    const row = document.createElement('div'); row.className = 'mp-line';
    const name = document.createElement('span'); name.textContent = `${i.name} × ${i.quantity}`;
    const price = document.createElement('strong'); price.textContent = fmt.format(i.quantity*i.unitPrice);
    row.append(name,price); d.querySelector('.mp-summary').append(row); total += i.quantity*i.unitPrice;
  });
  d.querySelector('.mp-total strong').textContent = fmt.format(total);
  let choice = null;
  return new Promise(resolve => {
    d.addEventListener('close', () => { d.remove(); resolve(choice); }, {once:true});
    d.querySelector('.mp-close').onclick = d.querySelector('.mp-cancel').onclick = () => d.close();
    d.querySelectorAll('input[name="mp-method"]').forEach(r => r.onchange = () => {
      const card = d.querySelector('input[name="mp-method"]:checked').value === 'SIMULATED_CARD';
      d.querySelector('.mp-card').hidden = !card; d.querySelector('.mp-transfer').hidden = card;
    });
    d.querySelector('.mp-primary').onclick = () => { choice = d.querySelector('input[name="mp-method"]:checked').value; d.close(); };
    try { d.showModal(); } catch (e) { d.remove(); resolve(null); }
  });
}
// MILANO BOLETA V3
function milanoReceiptPdf(rows, successful, method, date) {
  const money = v => 'S/ '+Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const escape = v => Array.from(String(v).normalize('NFC')).map(c=>{const x=c.codePointAt(0);return x<32||x>255?'?':x>126||c==='('||c===')'||c==='\\'?'\\'+x.toString(8).padStart(3,'0'):c;}).join('');
  const pages=[]; let content='', y=0;
  const ink='0.10 0.15 0.22', muted='0.32 0.36 0.40', gold='0.61 0.48 0.28';
  const text=(x,yy,s,size=10,bold=false,color=ink)=>{content+=`${color} rg BT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${x} ${yy} Tm (${escape(s)}) Tj ET\n`;};
  const rect=(x,yy,w,h,color)=>{content+=`${color} rg ${x} ${yy} ${w} ${h} re f\n`;};
  const rule=yy=>{content+=`0.84 0.86 0.88 RG 0.6 w 30 ${yy} m 390 ${yy} l S\n`;};
  const pay=method==='SIMULATED_CARD'?'Tarjeta de crédito o débito':method==='SIMULATED_TRANSFER'?'Transferencia bancaria':'No informado';
  function start(){
    content='';rect(30,552,24,24,ink);text(35,560,'M',14,true,'1 1 1');
    text(63,563,'CERÁMICA MILANO',17,true);text(63,550,'CERÁMICA Y DISEÑO',8,false,gold);
    rule(538);text(30,515,'BOLETA DE COMPRA',16,true);text(30,498,'Constancia de pedido',10,false,muted);
    text(30,475,'Fecha de emisión: '+date,10);text(30,458,'Método de pago: '+pay,10);text(30,441,'Moneda: Soles (PEN)',10);
    rect(30,408,360,23,ink);text(38,416,'DESCRIPCIÓN',9,true,'1 1 1');text(202,416,'CANT.',9,true,'1 1 1');text(243,416,'P. UNIT.',9,true,'1 1 1');text(320,416,'IMPORTE',9,true,'1 1 1');y=391;
  }
  function finish(){rule(62);text(30,45,'Documento no tributario. No se realizó ningún cobro real.',9,false,muted);text(30,31,'Cerámica Milano',8,false,muted);text(350,31,'Pág. '+(pages.length+1),8,false,muted);pages.push(content);}
  start();let total=0;
  for(const r of rows){
    if(y<145){finish();start();}
    const q=Number(r.quantity), t=Number(r.total);total+=t;
    text(38,y,String(r.product).slice(0,29),10,true);text(202,y,String(q),10);text(243,y,money(t/q),9);text(320,y,money(t),9);
    text(38,y-15,'Pedido: '+String(r.orderId||'No informado').slice(0,52),8,false,muted);rule(y-23);y-=39;
  }
  if(y<160){finish();start();}
  text(30,y-3,'Total de unidades: '+successful,10,false,muted);
  rect(30,y-60,360,40,'0.94 0.95 0.96');text(42,y-44,'TOTAL DEL PEDIDO',10,true);text(245,y-46,money(total),17,true);
  text(30,y-85,'Gracias por tu compra.',11,true);finish();
  const objs=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[];for(const p of pages){const id=objs.length+1;kids.push(id+' 0 R');objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id+1} 0 R >>`,`<< /Length ${p.length} >>\nstream\n${p}endstream`);}objs[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
  let pdf='%PDF-1.4\n';const offsets=[0];objs.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=pdf.length;pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return new Blob([pdf],{type:'application/pdf'});
}
function milanoShowReceipt(rows, successful, method) {
  try {
    const date=new Intl.DateTimeFormat('es-PE',{dateStyle:'short',timeStyle:'medium',timeZone:'America/Lima'}).format(new Date());
    const fmt=new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'});
    if(!rows.length||rows.some(r=>!Number.isFinite(Number(r.total))||!Number.isInteger(Number(r.quantity))||Number(r.quantity)<1)||rows.reduce((a,r)=>a+Number(r.quantity),0)!==Number(successful))throw new Error('Datos de comprobante incompletos');
    const total=rows.reduce((a,r)=>a+Number(r.total),0),d=milanoPaymentDialog('Pedido confirmado');
    d.innerHTML=`<div class="mp-top"><span>CERÁMICA MILANO / COMPROBANTE</span><button type="button" class="mp-close" aria-label="Cerrar">×</button></div><div class="mp-success">✓</div><h2>¡Pedido confirmado!</h2><p class="mp-muted">Tu pedido se registró correctamente. Gracias por tu compra.</p><div class="mp-receipt-meta"></div><div class="mp-summary"></div><div class="mp-total"><span>Total del pedido</span><strong></strong></div><button type="button" class="mp-primary">DESCARGAR BOLETA PDF</button><button type="button" class="mp-cancel">Cerrar</button><p class="mp-muted">Documento no tributario. No se realizó ningún cobro real.</p>`;
    d.querySelector('.mp-receipt-meta').textContent=`${date} (Perú) · ${successful} unidades · ${method==='SIMULATED_CARD'?'Tarjeta de crédito o débito':method==='SIMULATED_TRANSFER'?'Transferencia bancaria':'Método no informado'}`;
    d.querySelector('.mp-total strong').textContent=fmt.format(total);
    for(const r of rows){const line=document.createElement('div');line.className='mp-receipt-line';const heading=document.createElement('strong'),detail=document.createElement('div');heading.textContent=`${r.product} × ${r.quantity} — ${fmt.format(Number(r.total))}`;detail.textContent=`Pedido: ${r.orderId||'No informado'}`;detail.className='mp-muted';line.append(heading,detail);d.querySelector('.mp-summary').append(line);}
    d.querySelector('.mp-close').onclick=d.querySelector('.mp-cancel').onclick=()=>d.close();
    d.querySelector('.mp-primary').onclick=()=>{const url=URL.createObjectURL(milanoReceiptPdf(rows,successful,method,date));const a=document.createElement('a');a.href=url;a.download='milano-boleta-'+String(rows[0].orderId||Date.now()).replace(/[^a-zA-Z0-9-]/g,'')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);};
    d.addEventListener('close',()=>d.remove(),{once:true});try{d.showModal();}catch(e){d.remove();}
  } catch(e){console.warn('Comprobante visual no disponible',e);}
}
