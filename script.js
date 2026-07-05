const state = {
  user: null,
  products: [],
  cart: [],
  wishlist: new Set(),
  activeCategory: "Semua",
  coupon: "",
  checkout: null,
  shippingService: "regular",
  productImageFile: null
};

const PRODUCT_CATEGORIES = [
  "Poster",
  "Figure",
  "Apparel",
  "Aksesoris",
  "Manga",
  "Stationery",
  "Collectible",
  "Homeware"
];

const SHIPPING_OPTIONS = [
  { code: "hemat", name: "WibuMart Hemat", eta: "4-6 hari", fee: 10000 },
  { code: "regular", name: "WibuMart Regular", eta: "2-3 hari", fee: 15000 },
  { code: "express", name: "WibuMart Express", eta: "besok sampai", fee: 28000 }
];

const SHIPMENT_STATUSES = [
  "Menunggu diproses seller",
  "Dikemas",
  "Dikirim ke kurir",
  "Dalam perjalanan",
  "Selesai"
];

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
});

const qs = (selector, parent = document) => parent.querySelector(selector);
const qsa = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));

async function api(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const fetchOptions = {
    credentials: "same-origin",
    headers: isFormData ? {} : { "Content-Type": "application/json" },
    ...options
  };

  if (fetchOptions.body && typeof fetchOptions.body !== "string" && !(fetchOptions.body instanceof FormData)) {
    fetchOptions.body = JSON.stringify(fetchOptions.body);
  }

  const response = await fetch(path, fetchOptions);
  const text = await response.text();
  let payload = {};
  if (text) {
    payload = JSON.parse(text);
  }

  if (!response.ok) {
    throw new Error(payload.message || "Terjadi kesalahan server.");
  }

  return payload;
}

function setNotice(element, message, type = "success") {
  if (!element) return;
  element.hidden = false;
  element.textContent = message;
  element.className = "notice " + type;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (char) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#039;"
    }[char];
  });
}

function toast(message) {
  const element = qs("#toast");
  if (!element) return;
  element.textContent = message;
  element.hidden = false;
  window.clearTimeout(window.__toastTimer);
  window.__toastTimer = window.setTimeout(function () {
    element.hidden = true;
  }, 2600);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function goLogin() {
  window.location.href = "login.html";
}

function goAdminLogin() {
  window.location.href = "loginadmin.html";
}

async function requireUser() {
  try {
    const data = await api("/api/me");
    state.user = data.user;
    const userName = qs("#userName");
    if (userName) userName.textContent = state.user.name;
    return state.user;
  } catch (error) {
    goLogin();
    return null;
  }
}

async function requireAdmin() {
  try {
    const data = await api("/api/admin/me");
    state.admin = data.admin;
    const adminName = qs("#adminName");
    const storeInfo = qs("#adminStoreInfo");
    if (adminName) adminName.textContent = state.admin.store_name;
    if (storeInfo) storeInfo.textContent = state.admin.store_name + " - WA " + state.admin.whatsapp;
    return state.admin;
  } catch (error) {
    goAdminLogin();
    return null;
  }
}

function wireLogout() {
  const button = qs("#logoutBtn");
  if (!button) return;
  button.addEventListener("click", async function () {
    await api("/api/logout", { method: "POST" });
    localStorage.removeItem("wibumart_checkout");
    goLogin();
  });
}

function wireAdminLogout() {
  const button = qs("#adminLogoutBtn");
  if (!button) return;
  button.addEventListener("click", async function () {
    await api("/api/logout", { method: "POST" });
    goAdminLogin();
  });
}

function initLogin() {
  const form = qs("#loginForm");
  const message = qs("#loginMessage");
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    try {
      await api("/api/login", { method: "POST", body: formData(form) });
      setNotice(message, "Login berhasil. Mengalihkan ke halaman utama.", "success");
      window.setTimeout(function () {
        window.location.href = "index.html";
      }, 600);
    } catch (error) {
      setNotice(message, error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });
}

function initAdminLogin() {
  const form = qs("#adminLoginForm");
  const message = qs("#adminLoginMessage");
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    try {
      await api("/api/admin/login", { method: "POST", body: formData(form) });
      setNotice(message, "Login admin berhasil. Mengalihkan ke dashboard.", "success");
      window.setTimeout(function () {
        window.location.href = "admin.html";
      }, 600);
    } catch (error) {
      setNotice(message, error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });
}

function initRegister() {
  const form = qs("#registerForm");
  const message = qs("#registerMessage");
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const data = formData(form);

    if (data.password !== data.confirm_password) {
      setNotice(message, "Password dan ulangi password belum sama.", "error");
      return;
    }

    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    try {
      await api("/api/register", { method: "POST", body: data });
      setNotice(message, "Register berhasil. Silakan login.", "success");
      window.setTimeout(function () {
        window.location.href = "login.html";
      }, 1100);
    } catch (error) {
      setNotice(message, error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });
}

function initAdminRegister() {
  const form = qs("#adminRegisterForm");
  const message = qs("#adminRegisterMessage");
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const data = formData(form);

    if (data.password !== data.confirm_password) {
      setNotice(message, "Password dan ulangi password belum sama.", "error");
      return;
    }

    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    try {
      await api("/api/admin/register", { method: "POST", body: data });
      setNotice(message, "Register admin berhasil. Silakan login.", "success");
      window.setTimeout(function () {
        window.location.href = "loginadmin.html";
      }, 1100);
    } catch (error) {
      setNotice(message, error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });
}

async function initIndex() {
  await requireUser();
  wireLogout();
  wireIndexEvents();
  await Promise.all([loadProducts(), loadCart(), loadWishlist()]);
  renderCategories();
  renderProducts();
}

function wireIndexEvents() {
  qs("#searchForm").addEventListener("submit", function (event) {
    event.preventDefault();
    renderProducts();
  });

  qs("#searchInput").addEventListener("input", renderProducts);
  qs("#sortSelect").addEventListener("change", renderProducts);
  qs("#openCartBtn").addEventListener("click", openCart);
  qs("#closeCartBtn").addEventListener("click", closeCart);
  qs("#closeProductModal").addEventListener("click", closeProductModal);
  qs("#checkoutCartBtn").addEventListener("click", checkoutCart);
  qs("#orderHistoryBtn").addEventListener("click", openOrders);
  qs("#closeOrdersModal").addEventListener("click", function () {
    qs("#ordersModal").hidden = true;
  });

  qs("#productGrid").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const productId = Number(button.closest("[data-product-id]").dataset.productId);
    const action = button.dataset.action;
    if (action === "detail") openProductModal(productId);
    if (action === "cart") await addToCart(productId, 1);
    if (action === "buy") buyNow(productId, 1);
    if (action === "wishlist") await toggleWishlist(productId);
  });

  qs("#modalAddCart").addEventListener("click", async function () {
    const productId = Number(qs("#productModal").dataset.productId);
    const qty = Math.max(1, Number(qs("#modalQty").value || 1));
    await addToCart(productId, qty);
    closeProductModal();
  });

  qs("#modalBuyNow").addEventListener("click", function () {
    const productId = Number(qs("#productModal").dataset.productId);
    const qty = Math.max(1, Number(qs("#modalQty").value || 1));
    buyNow(productId, qty);
  });

  qs("#cartList").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-cart-action]");
    if (!button) return;
    const productId = Number(button.closest("[data-product-id]").dataset.productId);
    const item = state.cart.find(function (cartItem) {
      return cartItem.product_id === productId;
    });
    if (!item) return;
    const action = button.dataset.cartAction;
    if (action === "minus") await updateCart(productId, item.quantity - 1);
    if (action === "plus") await updateCart(productId, item.quantity + 1);
    if (action === "remove") await removeCart(productId);
  });
}

async function loadProducts() {
  const data = await api("/api/products");
  state.products = data.products;
}

async function loadCart() {
  const data = await api("/api/cart");
  state.cart = data.items;
  renderCart();
}

async function loadWishlist() {
  const data = await api("/api/wishlist");
  state.wishlist = new Set(data.items.map(function (item) {
    return item.product_id;
  }));
  renderWishlistTotal();
}

function renderCategories() {
  const categories = ["Semua"].concat(Array.from(new Set(state.products.map(function (product) {
    return product.category;
  }))));

  qs("#categoryList").innerHTML = categories.map(function (category) {
    const count = category === "Semua" ? state.products.length : state.products.filter(function (product) {
      return product.category === category;
    }).length;
    const active = category === state.activeCategory ? " active" : "";
    return "<button class='btn category-pill" + active + "' data-category='" + category + "' type='button'><span>" + category + "</span><span>" + count + "</span></button>";
  }).join("");

  qsa(".category-pill").forEach(function (button) {
    button.addEventListener("click", function () {
      state.activeCategory = button.dataset.category;
      renderCategories();
      renderProducts();
    });
  });
}

function filteredProducts() {
  const keyword = qs("#searchInput").value.trim().toLowerCase();
  const sort = qs("#sortSelect").value;
  let products = state.products.slice();

  if (state.activeCategory !== "Semua") {
    products = products.filter(function (product) {
      return product.category === state.activeCategory;
    });
  }

  if (keyword) {
    products = products.filter(function (product) {
      return (product.name + " " + product.category + " " + product.description).toLowerCase().includes(keyword);
    });
  }

  if (sort === "price-low") products.sort(function (a, b) { return a.price - b.price; });
  if (sort === "price-high") products.sort(function (a, b) { return b.price - a.price; });
  if (sort === "stock") products.sort(function (a, b) { return b.stock - a.stock; });
  if (sort === "popular") products.sort(function (a, b) { return b.rating - a.rating; });

  return products;
}

function renderProducts() {
  const products = filteredProducts();
  qs("#productTotal").textContent = products.length;
  qs("#activeFilter").textContent = state.activeCategory === "Semua" ? "Semua kategori" : state.activeCategory;

  if (!products.length) {
    qs("#productGrid").innerHTML = "<div class='empty-state'>Produk tidak ditemukan.</div>";
    return;
  }

  qs("#productGrid").innerHTML = products.map(function (product) {
    const wished = state.wishlist.has(product.id);
    const disabled = product.stock < 1 ? " disabled" : "";
    const wishClass = wished ? " active" : "";
    const wishText = wished ? "Favorit" : "Simpan";
    return "<article class='product-card' data-product-id='" + product.id + "'>" +
      "<figure>" +
        "<img src='" + escapeHtml(product.image_url) + "' alt='" + escapeHtml(product.name) + "'>" +
        "<button class='btn wishlist-btn" + wishClass + "' data-action='wishlist' type='button' aria-label='Wishlist'>" + wishText + "</button>" +
      "</figure>" +
      "<div class='product-info'>" +
        "<div class='tag-row'><span class='tag'>" + escapeHtml(product.category) + "</span><span class='rating'>" + Number(product.rating).toFixed(1) + "</span></div>" +
        "<h3>" + escapeHtml(product.name) + "</h3>" +
        "<p>" + escapeHtml(product.description) + "</p>" +
        "<p class='seller-line'>" + escapeHtml(product.store_name || "WibuMart Seller") + "</p>" +
        "<div class='price-row'><strong>" + rupiah.format(product.price) + "</strong><span>Stok " + product.stock + "</span></div>" +
        "<div class='card-actions'>" +
          "<button class='btn btn-outline' data-action='detail' type='button'>Detail</button>" +
          "<button class='btn btn-primary' data-action='cart' type='button'" + disabled + ">Keranjang</button>" +
        "</div>" +
        "<button class='btn btn-dark' data-action='buy' type='button'" + disabled + ">Beli sekarang</button>" +
      "</div>" +
    "</article>";
  }).join("");
}

function findProduct(productId) {
  return state.products.find(function (product) {
    return product.id === productId;
  });
}

function openProductModal(productId) {
  const product = findProduct(productId);
  if (!product) return;
  const modal = qs("#productModal");
  modal.dataset.productId = String(productId);
  qs("#modalImage").src = product.image_url;
  qs("#modalImage").alt = product.name;
  qs("#modalCategory").textContent = product.category;
  qs("#modalTitle").textContent = product.name;
  qs("#modalDescription").textContent = product.description;
  qs("#modalPrice").textContent = rupiah.format(product.price);
  qs("#modalStock").textContent = "Stok " + product.stock;
  qs("#modalBuyNow").disabled = product.stock < 1;
  qs("#modalBuyNow").textContent = "Beli sekarang";
  qs("#modalQty").value = "1";
  qs("#modalQty").max = String(product.stock);
  modal.hidden = false;
}

function closeProductModal() {
  qs("#productModal").hidden = true;
}

async function addToCart(productId, quantity) {
  await api("/api/cart", { method: "POST", body: { product_id: productId, quantity: quantity } });
  await loadCart();
  toast("Produk masuk keranjang.");
}

async function updateCart(productId, quantity) {
  if (quantity < 1) {
    await removeCart(productId);
    return;
  }
  await api("/api/cart/" + productId, { method: "PUT", body: { quantity: quantity } });
  await loadCart();
}

async function removeCart(productId) {
  await api("/api/cart/" + productId, { method: "DELETE" });
  await loadCart();
  toast("Produk dihapus dari keranjang.");
}

function renderCart() {
  const count = state.cart.reduce(function (total, item) {
    return total + item.quantity;
  }, 0);
  const subtotal = state.cart.reduce(function (total, item) {
    return total + item.price * item.quantity;
  }, 0);
  qs("#cartCount").textContent = count;
  qs("#cartSubtotal").textContent = rupiah.format(subtotal);

  if (!state.cart.length) {
    qs("#cartList").innerHTML = "<div class='empty-state'>Keranjang masih kosong.</div>";
    qs("#checkoutCartBtn").disabled = true;
    return;
  }

  qs("#checkoutCartBtn").disabled = false;
  qs("#cartList").innerHTML = state.cart.map(function (item) {
    return "<article class='cart-item' data-product-id='" + item.product_id + "'>" +
      "<img src='" + item.image_url + "' alt='" + item.name + "'>" +
      "<div>" +
        "<h3>" + item.name + "</h3>" +
        "<p>" + rupiah.format(item.price) + " per item</p>" +
        "<div class='cart-controls'>" +
          "<div class='stepper' aria-label='Jumlah produk'>" +
            "<button data-cart-action='minus' type='button'>-</button>" +
            "<span>" + item.quantity + "</span>" +
            "<button data-cart-action='plus' type='button'>+</button>" +
          "</div>" +
          "<button class='remove-item' data-cart-action='remove' type='button'>Hapus</button>" +
        "</div>" +
      "</div>" +
    "</article>";
  }).join("");
}

function openCart() {
  qs("#cartDrawer").hidden = false;
}

function closeCart() {
  qs("#cartDrawer").hidden = true;
}

function checkoutCart() {
  if (!state.cart.length) {
    toast("Keranjang masih kosong.");
    return;
  }
  localStorage.setItem("wibumart_checkout", JSON.stringify({ mode: "cart" }));
  window.location.href = "payment.html";
}

function buyNow(productId, quantity) {
  localStorage.setItem("wibumart_checkout", JSON.stringify({ mode: "direct", product_id: productId, quantity: quantity }));
  window.location.href = "payment.html";
}

function buyViaWhatsApp(productId, quantity) {
  const product = findProduct(productId);
  if (!product || !product.admin_whatsapp) {
    toast("Nomor WhatsApp penjual belum tersedia.");
    return;
  }
  const message = [
    "Halo " + (product.store_name || "WibuMart Seller") + ", saya ingin membeli:",
    product.name,
    "Jumlah: " + quantity,
    "Harga: " + rupiah.format(product.price),
    "Dari WibuMart"
  ].join("\n");
  window.open("https://wa.me/" + product.admin_whatsapp + "?text=" + encodeURIComponent(message), "_blank", "noopener");
}

async function toggleWishlist(productId) {
  if (state.wishlist.has(productId)) {
    await api("/api/wishlist/" + productId, { method: "DELETE" });
    state.wishlist.delete(productId);
  } else {
    await api("/api/wishlist", { method: "POST", body: { product_id: productId } });
    state.wishlist.add(productId);
  }
  renderWishlistTotal();
  renderProducts();
}

function renderWishlistTotal() {
  const element = qs("#wishlistTotal");
  if (element) element.textContent = state.wishlist.size;
}

async function openOrders() {
  const modal = qs("#ordersModal");
  const list = qs("#ordersList");
  modal.hidden = false;
  list.innerHTML = "<div class='empty-state'>Memuat pesanan...</div>";

  try {
    const data = await api("/api/orders");
    if (!data.orders.length) {
      list.innerHTML = "<div class='empty-state'>Belum ada pesanan.</div>";
      return;
    }
    list.innerHTML = data.orders.map(function (order) {
      const tracking = order.tracking_number || "Resi belum dibuat";
      const shipment = order.shipment_status || order.status;
      return "<article class='order-card'>" +
        "<header><h3>Order #" + order.id + "</h3><span>" + escapeHtml(shipment) + "</span></header>" +
        "<p>" + escapeHtml(order.created_at) + "</p>" +
        "<p>" + escapeHtml(order.shipping_service || "WibuMart Regular") + " - " + escapeHtml(tracking) + "</p>" +
        "<strong>" + rupiah.format(order.total) + "</strong>" +
      "</article>";
    }).join("");
  } catch (error) {
    list.innerHTML = "<div class='empty-state'>" + error.message + "</div>";
  }
}

async function initPayment() {
  await requireUser();
  wireLogout();
  state.checkout = JSON.parse(localStorage.getItem("wibumart_checkout") || "null");
  if (!state.checkout) {
    window.location.href = "index.html";
    return;
  }

  qs("#shippingAddress").value = state.user.address || "";
  qs("#applyCouponBtn").addEventListener("click", function () {
    state.coupon = qs("#couponInput").value.trim().toUpperCase();
    renderCheckout();
  });
  qs("#shippingService").addEventListener("change", function (event) {
    state.shippingService = event.target.value;
    renderCheckout();
  });

  qs("#paymentForm").addEventListener("submit", submitPayment);
  await buildCheckoutItems();
  renderCheckout();
}

async function buildCheckoutItems() {
  if (state.checkout.mode === "cart") {
    const data = await api("/api/cart");
    state.checkout.items = data.items.map(function (item) {
      return {
        product_id: item.product_id,
        name: item.name,
        image_url: item.image_url,
        price: item.price,
        quantity: item.quantity
      };
    });
    return;
  }

  const data = await api("/api/products");
  const product = data.products.find(function (item) {
    return item.id === Number(state.checkout.product_id);
  });
  if (!product) {
    state.checkout.items = [];
    return;
  }
  state.checkout.items = [{
    product_id: product.id,
    name: product.name,
    image_url: product.image_url,
    price: product.price,
    quantity: Number(state.checkout.quantity || 1)
  }];
}

function getDiscount(subtotal) {
  if (state.coupon === "WELCOME10") return Math.min(subtotal * 0.1, 50000);
  if (state.coupon === "BUNKASAI20") return Math.min(subtotal * 0.2, 100000);
  return 0;
}

function getShippingOption(code) {
  return SHIPPING_OPTIONS.find(function (option) {
    return option.code === code;
  }) || SHIPPING_OPTIONS[1];
}

function getShippingFee(subtotal, code) {
  if (subtotal >= 250000) return 0;
  return getShippingOption(code).fee;
}

function renderCheckout() {
  const items = state.checkout.items || [];
  if (!items.length) {
    qs("#checkoutItems").innerHTML = "<div class='empty-state'>Tidak ada produk untuk dibayar.</div>";
    qs("#paymentForm button[type='submit']").disabled = true;
    return;
  }

  qs("#checkoutItems").innerHTML = items.map(function (item) {
    return "<article class='checkout-item'>" +
      "<img src='" + item.image_url + "' alt='" + item.name + "'>" +
      "<div><h3>" + item.name + "</h3><p>" + item.quantity + " x " + rupiah.format(item.price) + "</p></div>" +
      "<strong>" + rupiah.format(item.price * item.quantity) + "</strong>" +
    "</article>";
  }).join("");

  const subtotal = items.reduce(function (total, item) {
    return total + item.price * item.quantity;
  }, 0);
  const discount = getDiscount(subtotal);
  const shippingOption = getShippingOption(qs("#shippingService").value);
  state.shippingService = shippingOption.code;
  const shipping = getShippingFee(subtotal, shippingOption.code);
  const total = subtotal - discount + shipping;
  qs("#paySubtotal").textContent = rupiah.format(subtotal);
  qs("#payDiscount").textContent = "-" + rupiah.format(discount);
  qs("#payShipping").textContent = rupiah.format(shipping);
  qs("#payTotal").textContent = rupiah.format(total);
  qs("#shippingNote").textContent = shipping === 0
    ? shippingOption.name + " gratis ongkir. Estimasi " + shippingOption.eta + "."
    : shippingOption.name + " - " + shippingOption.eta + " - " + rupiah.format(shipping) + ".";
}

async function submitPayment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = qs("#paymentMessage");
  const submit = form.querySelector("button[type='submit']");
  submit.disabled = true;

  const payload = {
    ...state.checkout,
    payment_method: qs("#paymentMethod").value,
    shipping_service: qs("#shippingService").value,
    shipping_address: qs("#shippingAddress").value,
    notes: qs("#orderNotes").value,
    coupon_code: state.coupon
  };

  try {
    const data = await api("/api/orders", { method: "POST", body: payload });
    localStorage.removeItem("wibumart_checkout");
    setNotice(message, "Payment berhasil. Order #" + data.order_id + " dibuat, resi " + data.tracking_number + ", estimasi " + data.shipping_eta + ". Total " + rupiah.format(data.total) + ".", "success");
    window.setTimeout(function () {
      window.location.href = "index.html";
    }, 1800);
  } catch (error) {
    setNotice(message, error.message, "error");
  } finally {
    submit.disabled = false;
  }
}

async function initAdminDashboard() {
  await requireAdmin();
  wireAdminLogout();
  wireAdminProductForm();
  await loadAdminProducts();
  await loadAdminOrders();
}

function wireAdminProductForm() {
  populateAdminCategorySelect();
  wireProductImageUpload();
  qs("#productForm").addEventListener("submit", saveAdminProduct);
  qs("#resetProductBtn").addEventListener("click", resetAdminProductForm);
  qs("#adminProductList").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-admin-action]");
    if (!button) return;
    const id = Number(button.closest("[data-product-id]").dataset.productId);
    if (button.dataset.adminAction === "edit") fillAdminProductForm(id);
    if (button.dataset.adminAction === "delete") await deleteAdminProduct(id);
  });
  qs("#adminOrdersList").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-order-action]");
    if (!button) return;
    const orderId = Number(button.closest("[data-order-id]").dataset.orderId);
    if (button.dataset.orderAction === "shipment") await updateAdminShipment(orderId);
  });
}

function populateAdminCategorySelect() {
  const select = qs("#productCategory");
  if (!select) return;
  select.innerHTML = "<option value=''>Pilih kategori</option>" + PRODUCT_CATEGORIES.map(function (category) {
    return "<option value='" + escapeHtml(category) + "'>" + escapeHtml(category) + "</option>";
  }).join("");
}

function wireProductImageUpload() {
  const dropzone = qs("#productImageDrop");
  const input = qs("#productImageFile");
  if (!dropzone || !input) return;

  input.addEventListener("change", function () {
    const file = input.files && input.files[0];
    if (file) previewProductImageFile(file);
  });

  ["dragenter", "dragover"].forEach(function (eventName) {
    dropzone.addEventListener(eventName, function (event) {
      event.preventDefault();
      dropzone.classList.add("is-dragover");
    });
  });

  ["dragleave", "drop"].forEach(function (eventName) {
    dropzone.addEventListener(eventName, function (event) {
      event.preventDefault();
      dropzone.classList.remove("is-dragover");
    });
  });

  dropzone.addEventListener("drop", function (event) {
    const file = event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) return;
    if (!setProductImageInputFile(file)) return;
    previewProductImageFile(file);
  });
}

function setProductImageInputFile(file) {
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    state.productImageFile = null;
    qs("#productImageFile").value = "";
    toast("Gambar harus JPG atau PNG.");
    return false;
  }
  if (file.size > 3 * 1024 * 1024) {
    state.productImageFile = null;
    qs("#productImageFile").value = "";
    toast("Ukuran gambar maksimal 3MB.");
    return false;
  }
  const input = qs("#productImageFile");
  if (window.DataTransfer) {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    input.files = dataTransfer.files;
  }
  state.productImageFile = file;
  return true;
}

function previewProductImageFile(file) {
  if (!setProductImageInputFile(file)) return;
  renderProductImagePreview(URL.createObjectURL(file), file.name);
}

function renderProductImagePreview(src, label) {
  const preview = qs("#productImagePreview");
  const copy = qs(".dropzone-copy");
  if (!preview || !copy) return;
  preview.src = src;
  preview.hidden = false;
  copy.innerHTML = "<strong>" + escapeHtml(label || "Gambar produk siap") + "</strong><small>Drag file baru untuk mengganti gambar.</small>";
}

function clearProductImagePreview() {
  const preview = qs("#productImagePreview");
  const copy = qs(".dropzone-copy");
  if (preview) {
    preview.hidden = true;
    preview.removeAttribute("src");
  }
  if (copy) {
    copy.innerHTML = "<strong>Drag file JPG/PNG ke sini</strong><small>atau klik untuk memilih dari file manager</small>";
  }
}

async function loadAdminProducts() {
  const data = await api("/api/admin/products");
  state.adminProducts = data.products;
  renderAdminProducts();
}

async function loadAdminOrders() {
  const list = qs("#adminOrdersList");
  if (!list) return;
  list.innerHTML = "<div class='empty-state'>Memuat pesanan...</div>";
  try {
    const data = await api("/api/admin/orders");
    state.adminOrders = data.orders;
    renderAdminOrders();
  } catch (error) {
    qs("#adminOrderTotal").textContent = "0";
    list.innerHTML = "<div class='empty-state'>" + escapeHtml(error.message) + "</div>";
  }
}

function renderAdminProducts() {
  const products = state.adminProducts || [];
  qs("#adminProductTotal").textContent = products.length;
  qs("#adminActiveTotal").textContent = products.filter(function (product) {
    return Number(product.is_active) === 1;
  }).length;

  if (!products.length) {
    qs("#adminProductList").innerHTML = "<div class='empty-state'>Belum ada produk. Tambahkan produk pertama kamu.</div>";
    return;
  }

  qs("#adminProductList").innerHTML = products.map(function (product) {
    const status = Number(product.is_active) === 1 ? "Aktif" : "Draft";
    return "<article class='admin-product-card' data-product-id='" + product.id + "'>" +
      "<img src='" + escapeHtml(product.image_url) + "' alt='" + escapeHtml(product.name) + "'>" +
      "<div>" +
        "<div class='tag-row'><span class='tag'>" + escapeHtml(product.category) + "</span><span class='rating'>" + status + "</span></div>" +
        "<h3>" + escapeHtml(product.name) + "</h3>" +
        "<p>" + escapeHtml(product.description) + "</p>" +
        "<div class='price-row'><strong>" + rupiah.format(product.price) + "</strong><span>Stok " + product.stock + "</span></div>" +
        "<div class='card-actions'>" +
          "<button class='btn btn-outline' data-admin-action='edit' type='button'>Edit</button>" +
          "<button class='btn btn-dark' data-admin-action='delete' type='button'>Hapus</button>" +
        "</div>" +
      "</div>" +
    "</article>";
  }).join("");
}

function renderAdminOrders() {
  const orders = state.adminOrders || [];
  qs("#adminOrderTotal").textContent = orders.length;

  if (!orders.length) {
    qs("#adminOrdersList").innerHTML = "<div class='empty-state'>Belum ada pesanan masuk.</div>";
    return;
  }

  qs("#adminOrdersList").innerHTML = orders.map(function (order) {
    const itemSummary = order.items.map(function (item) {
      return escapeHtml(item.name) + " x" + item.quantity;
    }).join(", ");
    const currentStatus = order.shipment_status || SHIPMENT_STATUSES[0];
    const statusOptions = SHIPMENT_STATUSES.map(function (status) {
      const selected = status === currentStatus ? " selected" : "";
      return "<option value='" + escapeHtml(status) + "'" + selected + ">" + escapeHtml(status) + "</option>";
    }).join("");

    return "<article class='admin-order-card' data-order-id='" + order.id + "'>" +
      "<header><div><h3>Order #" + order.id + "</h3><p>" + escapeHtml(order.created_at) + "</p></div><span class='tag'>" + escapeHtml(currentStatus) + "</span></header>" +
      "<p>" + itemSummary + "</p>" +
      "<div class='order-meta-grid'>" +
        "<div><span>Pembeli</span><strong>" + escapeHtml(order.customer_name) + "</strong></div>" +
        "<div><span>Total</span><strong>" + rupiah.format(order.total) + "</strong></div>" +
        "<div><span>Kurir</span><strong>" + escapeHtml(order.shipping_service) + "</strong></div>" +
        "<div><span>Resi</span><strong>" + escapeHtml(order.tracking_number || "-") + "</strong></div>" +
      "</div>" +
      "<div class='shipment-actions'>" +
        "<select data-shipment-select>" + statusOptions + "</select>" +
        "<button class='btn btn-outline' data-order-action='shipment' type='button'>Update pengiriman</button>" +
      "</div>" +
    "</article>";
  }).join("");
}

async function updateAdminShipment(orderId) {
  const card = qs("[data-order-id='" + orderId + "']");
  const status = qs("[data-shipment-select]", card).value;
  try {
    await api("/api/admin/orders/" + orderId + "/shipment", {
      method: "PUT",
      body: { shipment_status: status }
    });
    toast("Status pengiriman diperbarui.");
    await loadAdminOrders();
  } catch (error) {
    toast(error.message);
  }
}

async function saveAdminProduct(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = qs("#adminProductMessage");
  const submit = qs("#saveProductBtn");
  const data = new FormData(form);
  data.set("is_active", qs("#productActive").checked ? "1" : "0");
  if (state.productImageFile) {
    data.set("image_file", state.productImageFile);
  }

  submit.disabled = true;
  try {
    const id = qs("#productId").value;
    if (id) {
      await api("/api/admin/products/" + id, { method: "PUT", body: data });
      setNotice(message, "Produk berhasil diperbarui.", "success");
    } else {
      await api("/api/admin/products", { method: "POST", body: data });
      setNotice(message, "Produk berhasil diposting.", "success");
    }
    resetAdminProductForm();
    await loadAdminProducts();
  } catch (error) {
    setNotice(message, error.message, "error");
  } finally {
    submit.disabled = false;
  }
}

function fillAdminProductForm(productId) {
  const product = (state.adminProducts || []).find(function (item) {
    return item.id === productId;
  });
  if (!product) return;
  qs("#productId").value = product.id;
  qs("#productSku").value = product.sku || "";
  qs("#productName").value = product.name;
  if (!PRODUCT_CATEGORIES.includes(product.category)) {
    qs("#productCategory").insertAdjacentHTML("beforeend", "<option value='" + escapeHtml(product.category) + "'>" + escapeHtml(product.category) + "</option>");
  }
  qs("#productCategory").value = product.category;
  qs("#productPrice").value = Math.round(product.price);
  qs("#productStock").value = product.stock;
  qs("#productImage").value = product.image_url;
  qs("#productImageFile").value = "";
  state.productImageFile = null;
  renderProductImagePreview(product.image_url, "Gambar produk saat ini");
  qs("#productBadge").value = product.badge || "";
  qs("#productDescription").value = product.description;
  qs("#productActive").checked = Number(product.is_active) === 1;
  qs("#productFormTitle").textContent = "Edit produk";
  qs("#saveProductBtn").textContent = "Simpan perubahan";
  window.scrollTo({ top: qs("#productForm").offsetTop - 100, behavior: "smooth" });
}

function resetAdminProductForm() {
  qs("#productForm").reset();
  qs("#productId").value = "";
  qs("#productImage").value = "";
  state.productImageFile = null;
  clearProductImagePreview();
  qs("#productActive").checked = true;
  qs("#productFormTitle").textContent = "Tambah produk";
  qs("#saveProductBtn").textContent = "Posting produk";
}

async function deleteAdminProduct(productId) {
  if (!window.confirm("Hapus produk ini dari toko?")) return;
  try {
    await api("/api/admin/products/" + productId, { method: "DELETE" });
    toast("Produk berhasil dihapus.");
    await loadAdminProducts();
  } catch (error) {
    toast(error.message);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  const page = document.body.dataset.page;
  if (page === "login") initLogin();
  if (page === "register") initRegister();
  if (page === "loginadmin") initAdminLogin();
  if (page === "registeradmin") initAdminRegister();
  if (page === "index") initIndex();
  if (page === "payment") initPayment();
  if (page === "admin") initAdminDashboard();
});
