import { PRODUCTS, CATEGORIES, PHOTOS } from "./catalog.js";
import { initPharmacyScene } from "./pharmacyScene.js";
import {
  initScrollAnimations,
  refreshScrollTriggers,
  scrollToTarget,
  setScrollLocked,
} from "./scrollAnimations.js";
import {
  initScrollProgress,
  initButtonFeedback,
  animateHeroEntrance,
  initEntranceReveals,
  animateCatalogFilter,
  pulseCartBadge,
  openDrawerMotion,
  closeDrawerMotion,
  openModalMotion,
  closeModalMotion,
  animateToastIn,
  pulseToast,
  animateToastOut,
} from "./uiMotion.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CART_KEY = "pip.cart.v1";
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/* ---------------------------------------------------------------
   DOM references
--------------------------------------------------------------- */
const header = $("#site-header");
const navToggle = $("#nav-toggle");
const mobileMenu = $("#mobile-menu");
const cartOpenBtn = $("#cart-open");
const cartCount = $("#cart-count");
const progressBar = $("#scroll-progress-bar");
const progressTracker = $("#scroll-progress");
const productGrid = $("#product-grid");
const catalogStatus = $("#catalog-status");
const filterButtons = $$("[data-filter]");
const smoothWrapper = $("#smooth-wrapper");
const skipLink = $(".skip-link");

const cartLayer = $("#cart-layer");
const cartBackdrop = $("#cart-backdrop");
const cartDrawer = $("#cart-drawer");
const cartCloseBtn = $("#cart-close");
const cartItems = $("#cart-items");
const cartEmpty = $("#cart-empty");
const cartFooter = $("#cart-footer");
const cartHeadingCount = $("#cart-heading-count");
const cartSubtotal = $("#cart-subtotal");
const cartBrowseBtn = $("#cart-browse");
const cartRequestBtn = $("#cart-request");

const rxModal = $("#rx-modal");
const rxBackdrop = $("#rx-backdrop");
const rxDialog = $("#rx-dialog");
const rxForm = $("#rx-form");
const rxName = $("#rx-name");
const rxEmail = $("#rx-email");
const rxFile = $("#rx-file");
const rxDropzone = $("#rx-dropzone");
const rxFilePreview = $("#rx-file-preview");
const rxPreviewImg = $("#rx-preview-img");
const rxPreviewPdf = $("#rx-preview-pdf");
const rxPreviewName = $("#rx-preview-name");
const rxPreviewMeta = $("#rx-preview-meta");
const rxFileRemove = $("#rx-file-remove");
const rxSubmit = $("#rx-submit");
const rxSubmitText = $("#rx-submit-text");
const rxCloseBtn = $("#rx-close");
const rxTriggers = $$("[data-open-rx]");

const newsletterForm = $("#newsletter-form");
const newsletterEmail = $("#newsletter-email");
const newsletterError = $("#newsletter-error");
const newsletterSuccess = $("#newsletter-success");
const newsletterSubmit = $("#newsletter-submit");

const toastEl = $("#toast");
const toastMessage = $("#toast-message");
const serviceItems = $$(".service-item");

const productById = new Map(PRODUCTS.map((product) => [product.id, product]));
const CART_ICON =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l1.9 10.2a1.8 1.8 0 0 0 1.8 1.5h8.6a1.8 1.8 0 0 0 1.8-1.4L21 8H6.2"/><circle cx="9.5" cy="20" r="1.2"/><circle cx="17.5" cy="20" r="1.2"/></svg>';

/* ---------------------------------------------------------------
   Small helpers
--------------------------------------------------------------- */
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setInert(element, value) {
  if (!element) return;
  if (value) element.setAttribute("inert", "");
  else element.removeAttribute("inert");
}

function lockBackground(locked) {
  setScrollLocked(locked);
  setInert(smoothWrapper, locked);
  setInert(header, locked);
  setInert(skipLink, locked);
}

/* ---------------------------------------------------------------
   Toast
--------------------------------------------------------------- */
let toastVisible = false;
let toastTimer = 0;
let toastToken = 0;

function showToast(message, tone = "success") {
  const token = (toastToken += 1);
  window.clearTimeout(toastTimer);
  toastMessage.textContent = message;
  toastEl.classList.toggle("toast--error", tone === "error");

  if (!toastVisible || toastEl.hidden) {
    toastEl.hidden = false;
    toastVisible = true;
    animateToastIn(toastEl);
  } else {
    pulseToast(toastEl);
  }

  toastTimer = window.setTimeout(async () => {
    if (token !== toastToken) return;
    await animateToastOut(toastEl);
    if (token === toastToken) {
      toastEl.hidden = true;
      toastVisible = false;
    }
  }, 3800);
}

function dismissToast() {
  if (!toastVisible) return;
  toastToken += 1;
  window.clearTimeout(toastTimer);
  toastEl.hidden = true;
  toastVisible = false;
  toastEl.style.opacity = "";
  toastEl.style.transform = "";
}

/* ---------------------------------------------------------------
   Catalog
--------------------------------------------------------------- */
function productCardMarkup(product) {
  const stockClass = product.stock === "low" ? "stock-badge--low" : "stock-badge--in";
  return `
    <article class="product-card" data-id="${product.id}" data-category="${product.category}" data-reveal>
      <div class="product-card__media">
        <img
          src="${PHOTOS.medications.src}"
          alt="${PHOTOS.medications.alt}"
          loading="lazy"
          decoding="async"
          width="1200"
          height="800"
          style="--pos:${product.pos}; --zoom:${product.zoom};"
        >
        <div class="product-card__badges">
          <span class="chip chip--category">${product.categoryLabel}</span>
          <span class="stock-badge ${stockClass}">
            <span class="stock-badge__dot" aria-hidden="true"></span>${product.stockLabel}
          </span>
        </div>
      </div>
      <div class="product-card__body">
        <div class="product-card__heading">
          <h3 class="product-card__name">${product.name}</h3>
          <p class="product-card__form">${product.form}</p>
        </div>
        <div class="product-card__foot">
          <span class="price">${money.format(product.price)}</span>
          <button
            class="add-btn"
            type="button"
            data-add-to-cart="${product.id}"
            aria-label="Add ${product.name} to bag"
          >
            ${CART_ICON}
            <span>Add to bag</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderCatalog() {
  if (!productGrid) return;
  productGrid.innerHTML = PRODUCTS.map(productCardMarkup).join("");
  const counts = PRODUCTS.reduce(
    (acc, product) => {
      acc[product.category] = (acc[product.category] || 0) + 1;
      acc.all += 1;
      return acc;
    },
    { all: 0 }
  );
  filterButtons.forEach((button) => {
    const count = $("[data-filter-count]", button);
    if (count) count.textContent = String(counts[button.dataset.filter] || 0);
  });
}

function applyFilter(filter, { shouldAnimate = true } = {}) {
  if (!productGrid) return;
  const valid = CATEGORIES.some((category) => category.id === filter) ? filter : "all";
  const visible = [];

  $$(".product-card", productGrid).forEach((card) => {
    const show = valid === "all" || card.dataset.category === valid;
    card.hidden = !show;
    if (show) visible.push(card);
  });

  filterButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === valid));
  });

  const label = CATEGORIES.find((category) => category.id === valid)?.label || "All";
  if (catalogStatus) {
    catalogStatus.textContent = `Showing ${visible.length} ${
      visible.length === 1 ? "medication" : "medications"
    } in ${label}.`;
  }

  if (shouldAnimate) {
    animateCatalogFilter(visible);
    requestAnimationFrame(() => refreshScrollTriggers());
  }
}

/* ---------------------------------------------------------------
   Cart state
--------------------------------------------------------------- */
function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const clean = {};
    Object.entries(parsed).forEach(([id, qty]) => {
      const quantity = Math.floor(Number(qty));
      if (productById.has(id) && quantity > 0) clean[id] = Math.min(99, quantity);
    });
    return clean;
  } catch {
    return {};
  }
}

let cart = loadCart();

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    /* Storage can be unavailable in private browsing; cart still works in memory. */
  }
}

function cartEntries() {
  return Object.entries(cart)
    .map(([id, qty]) => {
      const product = productById.get(id);
      if (!product) return null;
      return { product, qty, lineTotal: product.price * qty };
    })
    .filter(Boolean);
}

function cartCountValue() {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

function updateCartBadge() {
  const count = cartCountValue();
  if (cartCount) cartCount.textContent = String(count);
  if (cartOpenBtn) {
    cartOpenBtn.setAttribute(
      "aria-label",
      `Open bag, ${count} ${count === 1 ? "item" : "items"}`
    );
    cartOpenBtn.classList.toggle("has-items", count > 0);
  }
}

function cartItemMarkup({ product, qty, lineTotal }) {
  return `
    <li class="cart-item" data-id="${product.id}">
      <img
        class="cart-item__img"
        src="${PHOTOS.medications.src}"
        alt="${PHOTOS.medications.alt}"
        loading="lazy"
        decoding="async"
        width="76"
        height="76"
      >
      <div class="cart-item__info">
        <div class="cart-item__top">
          <h3 class="cart-item__name">${product.name}</h3>
          <button
            class="cart-item__remove"
            type="button"
            data-cart-action="remove"
            data-id="${product.id}"
            aria-label="Remove ${product.name} from bag"
          >Remove</button>
        </div>
        <p class="cart-item__form">${product.form}</p>
        <div class="cart-item__bottom">
          <div class="qty" role="group" aria-label="Quantity for ${product.name}">
            <button
              class="qty-btn"
              type="button"
              data-cart-action="dec"
              data-id="${product.id}"
              aria-label="Decrease quantity of ${product.name}"
              ${qty <= 1 ? "disabled" : ""}
            >−</button>
            <span class="qty__value" aria-label="Quantity">${qty}</span>
            <button
              class="qty-btn"
              type="button"
              data-cart-action="inc"
              data-id="${product.id}"
              aria-label="Increase quantity of ${product.name}"
            >+</button>
          </div>
          <span class="cart-item__price">${money.format(lineTotal)}</span>
        </div>
      </div>
    </li>
  `;
}

function renderCart() {
  const entries = cartEntries();
  const count = cartCountValue();
  const subtotal = entries.reduce((sum, entry) => sum + entry.lineTotal, 0);

  updateCartBadge();
  if (cartHeadingCount) cartHeadingCount.textContent = String(count);
  if (cartSubtotal) cartSubtotal.textContent = money.format(subtotal);

  if (cartItems) {
    cartItems.innerHTML = entries.map(cartItemMarkup).join("");
    cartItems.hidden = entries.length === 0;
  }
  if (cartEmpty) cartEmpty.hidden = entries.length > 0;
  if (cartFooter) cartFooter.hidden = entries.length === 0;
}

function addToCart(id) {
  const product = productById.get(id);
  if (!product) return;
  cart[id] = Math.min(99, (cart[id] || 0) + 1);
  saveCart();
  renderCart();
  pulseCartBadge(cartCount);
  showToast(`${product.name} added to your bag.`);
}

function updateCartLine(id, action) {
  if (!productById.has(id)) return;
  const current = cart[id] || 0;

  if (action === "remove") {
    delete cart[id];
  } else if (action === "inc") {
    cart[id] = Math.min(99, current + 1);
  } else if (action === "dec") {
    if (current <= 1) delete cart[id];
    else cart[id] = current - 1;
  }

  saveCart();
  renderCart();

  if (current !== (cart[id] || 0)) pulseCartBadge(cartCount);

  // Keep keyboard focus inside the drawer after the list re-renders.
  const active = document.activeElement;
  const lostFocus = !active || active === document.body || !cartDrawer.contains(active);
  if (lostFocus) {
    const next = cartItems?.querySelector(
      `[data-cart-action="${action}"][data-id="${id}"]:not(:disabled)`
    );
    if (next) next.focus({ preventScroll: true });
    else cartCloseBtn?.focus({ preventScroll: true });
  }
}

/* ---------------------------------------------------------------
   Cart drawer
--------------------------------------------------------------- */
let cartOpen = false;
let cartClosing = false;
let cartTrigger = null;

function openCart(trigger) {
  if (cartOpen || cartClosing) return;
  dismissToast();
  closeMobileMenu();
  cartTrigger = trigger || document.activeElement;
  cartOpen = true;
  activeDialog = cartDrawer;
  renderCart();
  cartLayer.hidden = false;
  cartLayer.setAttribute("aria-hidden", "false");
  lockBackground(true);
  openDrawerMotion(cartDrawer, cartBackdrop);
  requestAnimationFrame(() => {
    cartCloseBtn?.focus({ preventScroll: true });
  });
}

async function closeCart({ restoreFocus = true } = {}) {
  if (!cartOpen || cartClosing) return;
  cartClosing = true;
  activeDialog = null;
  await closeDrawerMotion(cartDrawer, cartBackdrop);
  cartOpen = false;
  cartClosing = false;
  cartLayer.hidden = true;
  cartLayer.setAttribute("aria-hidden", "true");
  lockBackground(false);
  if (restoreFocus && cartTrigger?.isConnected) {
    cartTrigger.focus({ preventScroll: true });
  }
  cartTrigger = null;
}

/* ---------------------------------------------------------------
   Services accordion
--------------------------------------------------------------- */
let servicesRefreshTimer = 0;

function scheduleServiceRefresh() {
  window.clearTimeout(servicesRefreshTimer);
  servicesRefreshTimer = window.setTimeout(() => refreshScrollTriggers(), 520);
}

function setOpenService(target) {
  serviceItems.forEach((item) => {
    const open = item === target;
    const trigger = $(".service-trigger", item);
    const panel = $(".service-panel", item);
    item.classList.toggle("is-open", open);
    trigger?.setAttribute("aria-expanded", String(open));
    if (panel) panel.setAttribute("aria-hidden", String(!open));
  });
  scheduleServiceRefresh();
}

/* ---------------------------------------------------------------
   Mobile navigation
--------------------------------------------------------------- */
let mobileMenuOpen = false;

function setMobileMenu(open) {
  if (!mobileMenu || !navToggle) return;
  const next = Boolean(open);
  if (next && window.innerWidth > 1024) return;
  mobileMenuOpen = next;
  navToggle.setAttribute("aria-expanded", String(next));
  navToggle.setAttribute("aria-label", next ? "Close navigation menu" : "Open navigation menu");
  mobileMenu.classList.toggle("is-open", next);
  mobileMenu.setAttribute("aria-hidden", String(!next));
}

function closeMobileMenu() {
  if (mobileMenuOpen) setMobileMenu(false);
}

/* ---------------------------------------------------------------
   Prescription upload modal
--------------------------------------------------------------- */
let rxOpen = false;
let rxClosing = false;
let rxSubmitting = false;
let rxTrigger = null;
let activeDialog = null;
let previewUrl = null;
let rxTimer = 0;

function setFieldError(field, message) {
  const errorEl = $(`[data-error-for="${field}"]`);
  if (errorEl) errorEl.textContent = message;
  const input = field === "name" ? rxName : field === "email" ? rxEmail : rxFile;
  input?.setAttribute("aria-invalid", message ? "true" : "false");
  if (field === "file") rxDropzone?.classList.toggle("has-error", Boolean(message));
  else input?.closest(".field")?.classList.toggle("has-error", Boolean(message));
}

function clearFieldError(field) {
  setFieldError(field, "");
}

function clearRxErrors() {
  ["name", "email", "file"].forEach(clearFieldError);
}

function clearFilePreview() {
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }
  if (rxFilePreview) rxFilePreview.hidden = true;
  if (rxPreviewImg) {
    rxPreviewImg.hidden = true;
    rxPreviewImg.removeAttribute("src");
    rxPreviewImg.alt = "";
  }
  if (rxPreviewPdf) rxPreviewPdf.hidden = true;
  if (rxFileRemove) rxFileRemove.hidden = true;
  if (rxPreviewName) rxPreviewName.textContent = "";
  if (rxPreviewMeta) rxPreviewMeta.textContent = "";
}

function setRxFile(file) {
  if (!file) {
    clearFilePreview();
    clearFieldError("file");
    return;
  }

  const kindByType = file.type ? ALLOWED_MIME.includes(file.type) : false;
  const kindByExt = /\.(jpe?g|png|webp|pdf)$/i.test(file.name);
  if (!(kindByType || (!file.type && kindByExt))) {
    if (rxFile) rxFile.value = "";
    clearFilePreview();
    setFieldError("file", "Choose a JPG, PNG, WebP, or PDF file.");
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    if (rxFile) rxFile.value = "";
    clearFilePreview();
    setFieldError("file", "That file is larger than 8 MB. Choose a smaller scan.");
    return;
  }

  clearFieldError("file");
  clearFilePreview();

  const isImage =
    file.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(file.name);

  if (rxPreviewName) rxPreviewName.textContent = file.name;
  if (rxPreviewMeta) rxPreviewMeta.textContent = `${formatBytes(file.size)} · ready to send`;
  if (rxFilePreview) rxFilePreview.hidden = false;
  if (rxFileRemove) rxFileRemove.hidden = false;

  if (isImage) {
    previewUrl = URL.createObjectURL(file);
    if (rxPreviewImg) {
      rxPreviewImg.src = previewUrl;
      rxPreviewImg.alt = `Preview of ${file.name}`;
      rxPreviewImg.hidden = false;
    }
    if (rxPreviewPdf) rxPreviewPdf.hidden = true;
  } else {
    if (rxPreviewImg) {
      rxPreviewImg.hidden = true;
      rxPreviewImg.removeAttribute("src");
    }
    if (rxPreviewPdf) rxPreviewPdf.hidden = false;
  }
}

function resetRxForm() {
  rxForm?.reset();
  window.clearTimeout(rxTimer);
  rxTimer = 0;
  rxSubmitting = false;
  clearRxErrors();
  clearFilePreview();
  rxDropzone?.classList.remove("is-dragging", "has-error");
  if (rxSubmit) {
    rxSubmit.disabled = false;
    rxSubmit.removeAttribute("aria-busy");
  }
  if (rxSubmitText) rxSubmitText.textContent = "Send for review";
  if (rxCloseBtn) rxCloseBtn.disabled = false;
  rxDialog?.removeAttribute("aria-busy");
}

function validateRxForm() {
  let valid = true;
  const name = rxName.value.trim();
  const email = rxEmail.value.trim();
  const file = rxFile.files?.[0] || null;

  if (name.length < 2) {
    setFieldError("name", "Enter the patient’s full name.");
    valid = false;
  } else {
    clearFieldError("name");
  }

  if (!email) {
    setFieldError("email", "Enter an email address for updates.");
    valid = false;
  } else if (!EMAIL_RE.test(email)) {
    setFieldError("email", "Enter a valid email, like name@example.com.");
    valid = false;
  } else {
    clearFieldError("email");
  }

  if (!file) {
    setFieldError("file", "Add a photo or PDF of your prescription.");
    valid = false;
  } else {
    clearFieldError("file");
  }

  return valid;
}

function openRx(trigger) {
  if (rxOpen || rxClosing) return;
  dismissToast();
  closeMobileMenu();
  rxTrigger = trigger || document.activeElement;
  resetRxForm();
  rxOpen = true;
  activeDialog = rxDialog;
  rxModal.hidden = false;
  rxModal.setAttribute("aria-hidden", "false");
  lockBackground(true);
  openModalMotion(rxDialog, rxBackdrop);
  requestAnimationFrame(() => {
    rxName?.focus({ preventScroll: true });
  });
}

async function closeRx({ restoreFocus = true } = {}) {
  if (!rxOpen || rxClosing || rxSubmitting) return;
  rxClosing = true;
  activeDialog = null;
  await closeModalMotion(rxDialog, rxBackdrop);
  rxOpen = false;
  rxClosing = false;
  rxModal.hidden = true;
  rxModal.setAttribute("aria-hidden", "true");
  lockBackground(false);
  resetRxForm();
  if (restoreFocus && rxTrigger?.isConnected) {
    rxTrigger.focus({ preventScroll: true });
  }
  rxTrigger = null;
}

/* ---------------------------------------------------------------
   Focus trap
--------------------------------------------------------------- */
function focusableIn(container) {
  return $$(
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    container
  ).filter((el) => el.getClientRects().length > 0 && el.getAttribute("aria-hidden") !== "true");
}

function trapTab(event) {
  if (!activeDialog) return;
  const focusables = focusableIn(activeDialog);
  if (!focusables.length) {
    event.preventDefault();
    activeDialog.focus({ preventScroll: true });
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const current = document.activeElement;

  if (event.shiftKey) {
    if (current === first || !activeDialog.contains(current)) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    }
  } else if (current === last || !activeDialog.contains(current)) {
    event.preventDefault();
    first.focus({ preventScroll: true });
  }
}

/* ---------------------------------------------------------------
   Event wiring
--------------------------------------------------------------- */
function bindEvents() {
  /* Header state */
  const updateHeader = () => {
    header?.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  /* Mobile nav */
  navToggle?.addEventListener("click", () => setMobileMenu(!mobileMenuOpen));
  document.addEventListener("click", (event) => {
    if (!mobileMenuOpen || !(event.target instanceof Node)) return;
    if (!header?.contains(event.target)) setMobileMenu(false);
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1024) closeMobileMenu();
  });

  /* Smooth in-page anchor navigation */
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    if (!link) return;
    const hash = link.getAttribute("href");
    if (!hash || hash === "#") return;
    const target = document.querySelector(hash);
    if (!target) return;

    event.preventDefault();
    closeMobileMenu();
    const isSkip = link.classList.contains("skip-link");
    const offset = target.id === "care-story" || isSkip ? 0 : 88;
    scrollToTarget(target, offset);
    if (isSkip) target.focus({ preventScroll: true });
    try {
      history.replaceState(null, "", hash);
    } catch {
      /* Ignore history restrictions on opaque origins. */
    }
  });

  /* Catalog filters + add-to-bag (event delegation) */
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => applyFilter(button.dataset.filter));
  });

  productGrid?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-add-to-cart]") : null;
    if (!button) return;
    addToCart(button.dataset.addToCart);
  });

  /* Cart drawer */
  cartOpenBtn?.addEventListener("click", () => openCart(cartOpenBtn));
  $$("[data-cart-close]").forEach((el) => el.addEventListener("click", () => closeCart()));
  cartItems?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-cart-action]") : null;
    if (!button) return;
    updateCartLine(button.dataset.id, button.dataset.cartAction);
  });
  cartBrowseBtn?.addEventListener("click", async () => {
    await closeCart({ restoreFocus: false });
    scrollToTarget("#catalog", 88);
  });
  cartRequestBtn?.addEventListener("click", async () => {
    if (!cartEntries().length) return;
    await closeCart();
    showToast("Demo order requested — no payment was taken.");
  });

  /* Services accordion */
  serviceItems.forEach((item) => {
    const trigger = $(".service-trigger", item);
    trigger?.addEventListener("click", () => {
      const willOpen = !item.classList.contains("is-open");
      setOpenService(willOpen ? item : null);
    });
  });
  $$("[data-service-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const item = serviceItems.find(
        (entry) => entry.dataset.service === link.dataset.serviceLink
      );
      if (!item) return;
      setMobileMenu(false);
      setOpenService(item);
      scrollToTarget(item, 108);
    });
  });

  /* Prescription modal */
  rxTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => openRx(trigger));
  });
  $$("[data-rx-close]").forEach((el) => el.addEventListener("click", () => closeRx()));
  rxFile?.addEventListener("change", () => setRxFile(rxFile.files?.[0] || null));

  rxDropzone?.addEventListener("dragover", (event) => {
    event.preventDefault();
    rxDropzone.classList.add("is-dragging");
  });
  rxDropzone?.addEventListener("dragleave", (event) => {
    if (!rxDropzone.contains(event.relatedTarget)) {
      rxDropzone.classList.remove("is-dragging");
    }
  });
  rxDropzone?.addEventListener("drop", (event) => {
    event.preventDefault();
    rxDropzone.classList.remove("is-dragging");
    const files = event.dataTransfer?.files;
    if (files?.length && rxFile) {
      try {
        rxFile.files = files;
      } catch {
        /* Some browsers disallow assigning FileList; use the dropped file directly. */
      }
      setRxFile(files[0]);
    }
  });
  rxFile?.addEventListener("dragend", () => rxDropzone?.classList.remove("is-dragging"));

  rxFileRemove?.addEventListener("click", () => {
    if (rxFile) rxFile.value = "";
    clearFilePreview();
    clearFieldError("file");
    rxFile?.focus({ preventScroll: true });
  });

  rxName?.addEventListener("input", () => {
    if (rxName.getAttribute("aria-invalid") === "true" && rxName.value.trim().length >= 2) {
      clearFieldError("name");
    }
  });
  rxEmail?.addEventListener("input", () => {
    if (rxEmail.getAttribute("aria-invalid") === "true" && EMAIL_RE.test(rxEmail.value.trim())) {
      clearFieldError("email");
    }
  });

  rxForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (rxSubmitting) return;

    if (!validateRxForm()) {
      const invalid = [rxName, rxEmail, rxFile].find(
        (input) => input?.getAttribute("aria-invalid") === "true"
      );
      invalid?.focus({ preventScroll: false });
      return;
    }

    rxSubmitting = true;
    rxSubmit.disabled = true;
    rxCloseBtn.disabled = true;
    rxDialog.setAttribute("aria-busy", "true");
    rxSubmitText.textContent = "Sending…";

    await new Promise((resolve) => {
      rxTimer = window.setTimeout(resolve, 850);
    });
    rxTimer = 0;
    rxSubmitting = false;
    rxSubmit.disabled = false;
    rxCloseBtn.disabled = false;
    rxSubmitText.textContent = "Send for review";
    rxDialog.removeAttribute("aria-busy");

    if (!rxOpen) return;
    await closeRx();
    showToast("Prescription received. A pharmacist will confirm within 15 minutes.");
  });

  /* Newsletter */
  newsletterEmail?.addEventListener("input", () => {
    if (newsletterEmail.getAttribute("aria-invalid") === "true") {
      newsletterEmail.removeAttribute("aria-invalid");
      newsletterError.textContent = "";
      newsletterError.hidden = true;
    }
  });

  newsletterForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = newsletterEmail.value.trim();
    if (!email) {
      newsletterError.textContent = "Enter your email address to subscribe.";
      newsletterError.hidden = false;
      newsletterEmail.setAttribute("aria-invalid", "true");
      newsletterEmail.focus();
      return;
    }
    if (!EMAIL_RE.test(email)) {
      newsletterError.textContent = "Enter a valid email, like name@example.com.";
      newsletterError.hidden = false;
      newsletterEmail.setAttribute("aria-invalid", "true");
      newsletterEmail.focus();
      return;
    }

    newsletterEmail.removeAttribute("aria-invalid");
    newsletterError.hidden = true;
    newsletterError.textContent = "";
    newsletterSuccess.textContent = "You're in. Look for The Refill in your inbox each month.";
    newsletterSuccess.hidden = false;
    newsletterForm.reset();
    showToast("Subscribed. Welcome to The Refill.");

    const original = newsletterSubmit.textContent;
    newsletterSubmit.disabled = true;
    newsletterSubmit.textContent = "Subscribed";
    window.setTimeout(() => {
      newsletterSubmit.disabled = false;
      newsletterSubmit.textContent = original;
    }, 2400);
  });

  /* Global keyboard handling for modal/drawer/menu */
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (cartOpen) {
        event.preventDefault();
        closeCart();
      } else if (rxOpen) {
        event.preventDefault();
        closeRx();
      } else if (mobileMenuOpen) {
        closeMobileMenu();
        navToggle?.focus();
      }
      return;
    }
    if (event.key === "Tab" && activeDialog) trapTab(event);
  });
}

/* ---------------------------------------------------------------
   Init
--------------------------------------------------------------- */
function init() {
  renderCatalog();
  applyFilter("all", { shouldAnimate: false });
  renderCart();
  bindEvents();

  initButtonFeedback();
  initScrollProgress(progressBar, progressTracker);
  initEntranceReveals();
  animateHeroEntrance();

  let scene = null;
  try {
    scene = initPharmacyScene($("#hero-scene"), { reducedMotion });
  } catch {
    scene = null;
  }

  initScrollAnimations({
    onHeroProgress(progress) {
      scene?.setProgress(progress);
    },
  });

  window.addEventListener("pagehide", () => scene?.dispose(), { once: true });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => refreshScrollTriggers());
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
