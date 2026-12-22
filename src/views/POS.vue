<script setup>
import { cdnThumb } from '@/utils/cdnImage';
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/auth';
import { useCartStore } from '../stores/cart';
import { useShiftStore } from '../stores/shift';
import { useCashierStore } from '../stores/cashier';
import { productsApi } from '../services/productsApi';
import { inventoryApi } from '../services/inventoryApi';
import { catalogApi } from '../services/catalogApi';
import { ordersApi } from '../services/ordersApi';
import { cotizacionesApi } from '../services/cotizacionesApi';
import { paymentLinksApi } from '../services/paymentLinksApi';
import { mercadoPagoPosApi } from '../services/mercadoPagoPosApi';
import { netsuiteStockApi } from '../services/netsuiteStockApi';
import { mockCustomersApi } from '../api/mockCustomers';
import { useSavedSalesStore } from '../stores/savedSales';
import { buildCustomerPayload as buildCustomerPayloadFrom } from '../composables/useDocumentLookup';
import { cashMovementsApi } from '../services/cashMovementsApi';
import CustomerSearchModal from '../components/CustomerSearchModal.vue';
import CustomerCaptureModal from '../components/CustomerCaptureModal.vue';
import PaymentModal from '../components/PaymentModal.vue';
import SavedSalesModal from '../components/SavedSalesModal.vue';
import PaymentLinkModal from '../components/PaymentLinkModal.vue';
import StartSaleModal from '../components/StartSaleModal.vue';
import SupervisorAuthModal from '../components/SupervisorAuthModal.vue';
import ConfirmProductsModal from '../components/ConfirmProductsModal.vue';
import MergeSalesModal from '../components/MergeSalesModal.vue';
import BarcodeScanner from '../components/BarcodeScanner.vue';
import ProductVariantModal from '../components/ProductVariantModal.vue';
import WeightEntryModal from '../components/WeightEntryModal.vue';
import BillingDocumentModal from '../components/BillingDocumentModal.vue';
import ProcessingOverlay from '../components/ProcessingOverlay.vue';
import StockValidationErrorModal from '../components/StockValidationErrorModal.vue';
import NetsuiteCustomerIssueModal from '../components/NetsuiteCustomerIssueModal.vue';
import BonificationWarningModal from '../components/BonificationWarningModal.vue';
import CashierAuthModal from '../components/CashierAuthModal.vue';
import DeliveryModal from '../components/DeliveryModal.vue';
import ReferralPicker from '../components/ReferralPicker.vue';
import { shippingApi } from '../services/shippingApi';
import { customersApi } from '../services/customersApi';
import QuantityStepperInput from '../components/QuantityStepperInput.vue';
import ToastNotification from '../components/ToastNotification.vue';
import { useBillingStore } from '../stores/billing.js';
import { useToast } from '../composables/useToast';
import { formatCurrency } from '../utils/formatters.js';

const { showToast } = useToast();

const route = useRoute();

// Cotización de origen del carrito actual (si se retomó una). Al completar la
// venta, se sella la conversión (cotización → venta) con este id.
const activeCotizacionId = ref(null);
const savingQuote = ref(false);
// Link de pago: el POS como toma-pedidos. Ver `cobrarConLink`.
const creatingPaymentLink = ref(false);
const showPaymentLinkModal = ref(false);
const paymentLink = ref(null);
// El modal de WhatsApp sirve a dos flujos: el link del checkout (la venta se
// crea al pagar) y el de Mercado Pago (la venta ya existe). Cambia el texto.
const paymentLinkModalTitle = ref('Cobrar por WhatsApp');
const paymentLinkModalSubtitle = ref('La venta se registra cuando el cliente pague.');

// Stores
const authStore = useAuthStore();

// Cobro por link gateado por el mismo módulo que en el backoffice: sin él, el
// API responde 403 y el botón sería una promesa rota.
const canPaymentLinks = computed(() => !!authStore.accessFlags?.paymentLinks);
const savedSalesStore = useSavedSalesStore();
// Cuántos tickets hay esperando en el mostrador (badge del botón "En espera").
// Excluye la venta en curso: el autoguardado la persiste igual, pero no está
// esperando — está en la caja.
const heldSalesCount = computed(
  () => savedSalesStore.savedSales.filter(sale => sale.id !== currentSaleId.value).length
);
const cartStore = useCartStore();
const shiftStore = useShiftStore();
const cashierStore = useCashierStore();
const billingStore = useBillingStore();

// Cart store refs (reactivos)
const { items: cartItems, payments, customer: selectedCustomer, status: cartStatus, currentSaleId, documentType } = storeToRefs(cartStore);

// Local state (no relacionado con carrito)
const customers = ref([]);
// Catálogo del modal "Lista de Productos": categorías y marcas se cargan de sus
// propios endpoints (/categories, /brands), NO se derivan de los productos.
const categories = ref([]); // [{ id, name }]
const brands = ref([]);     // [{ id, name }]
const allProducts = ref([]);
const barcode = ref('');
const barcodeInput = ref(null);
const searchQuery = ref('');
const searchResults = ref([]);
const highlightedIndex = ref(-1);
const resultsList = ref(null);
let searchDebounce = null;
const productSearchQuery = ref('');
const productCategoryFilter = ref(''); // id de categoría (filtro server-side)
const productBrandFilter = ref('');    // id de marca (filtro server-side)
const productSearchResults = ref([]);
const searchLoading = ref(false);
const searchAttempted = ref(false);
const searchSource = ref(null);

// Sale state tracking
const saleHasUnsavedChanges = ref(false);

// Modals
const showProductModal = ref(false);
const showPaymentModal = ref(false);
const showCustomerSearch = ref(false);
const showSavedSalesModal = ref(false);
const showStartSaleModal = ref(false);
const showDeliveryModal = ref(false);
const showSupervisorAuth = ref(false);
const showTicket = ref(false);
const showConfirmProducts = ref(false);
const showMergeSales = ref(false);
const showBarcodeScanner = ref(false);
const showVariantModal = ref(false);
const variantModalProduct = ref(null);
const showWeightModal = ref(false);
const weightModalProduct = ref(null);
const showBillingModal = ref(false);
const showStockValidationError = ref(false);
const showNetsuiteCustomerIssue = ref(false);
const netsuiteCustomerIssue = ref({ customer: null, issues: [], documentNumber: '' });
const showBonificationWarning = ref(false);
const validatingStock = ref(false);
const showMobileSummary = ref(false);

// Datos para el modal de fusión
const existingSaleForMerge = ref(null);

// Stock validation error data
const stockValidationErrors = ref([]);
const unavailableBonifications = ref([]);
const availableBonifications = ref([]); // 🔥 NUEVO: Bonificaciones con stock disponible

// 🔥 OPTIMIZATION: Store inventory_numbers from stock validation
// to reuse in order creation (avoids ~10s duplicate NetSuite call)
const validatedInventoryNumbers = ref(null);

// 🔥 OPTIMIZATION: Track if stock has been validated for current cart
// to avoid re-validating when adding multiple payment methods
const stockValidatedForCurrentCart = ref(false);

// 🔥 NUEVO: Flag para rastrear si el usuario aceptó continuar sin bonificaciones
const skipBonificationsForCurrentOrder = ref(false);

// Tipo de comprobante seleccionado al inicio de la venta
// Fuente única del tipo de comprobante: el store. Antes convivía un ref local
// (el que viajaba al backend) con cartStore.documentType (el que ve PaymentModal
// y el que se serializa en getSnapshot/restoreSnapshot, pero que nadie escribía)
// → el ticket del modal de pago siempre decía "boleta" y retomar una cotización
// de factura perdía el tipo. Este proxy mantiene la API local y un solo estado.
const billingDocumentType = computed({
  get: () => documentType.value,
  set: (value) => cartStore.setDocumentType(value)
});

// Autorización pendiente
const pendingAction = ref({ type: null, data: null });

// Completed order data (for billing)
const completedOrder = ref(null);

// Snapshot of completed sale data (for ticket display)
const completedSaleSnapshot = ref(null);

// Billing document info (from legacy API)
const billingDocumentInfo = ref(null);

// Computed properties
// El filtrado real (texto + categoría + marca) lo hace el backend en
// searchProductList(). Aquí solo refinamos el texto en cliente para dar
// respuesta instantánea mientras corre el debounce de la búsqueda por API.
const filteredProducts = computed(() => {
  let filtered = [...allProducts.value];

  if (productSearchQuery.value) {
    const search = productSearchQuery.value.toLowerCase();
    filtered = filtered.filter(product =>
      product.nombre.toLowerCase().includes(search) ||
      (product.sku ? String(product.sku).toLowerCase().includes(search) : false)
    );
  }

  return filtered;
});

// Detectar el estado actual de la venta (A, B o C)
const saleState = computed(() => {
  const hasProducts = cartItems.value.length > 0;
  const hasCustomerDocument = selectedCustomer.value && selectedCustomer.value.documento;

  if (!hasProducts && !hasCustomerDocument) {
    return 'A'; // Carrito vacío, sin documento
  }

  if (hasProducts && !hasCustomerDocument) {
    return 'B'; // Carrito con productos, sin documento
  }

  if (hasProducts && hasCustomerDocument) {
    return 'C'; // Carrito con productos y documento registrado
  }

  // Caso: no hay productos pero hay documento (iniciado venta, sin productos aún)
  return 'A';
});

// Usar getters del cart store
const subtotal = computed(() => cartStore.subtotal);
const tax = computed(() => cartStore.tax);
// ICBPER (Ley 30884): tributo fijo por bolsa. Aparte de subtotal/tax porque no es
// base imponible ni IGV; `total` ya lo incluye.
const icbper = computed(() => cartStore.icbper);
const hasIcbper = computed(() => cartStore.hasIcbper);
const icbperRate = computed(() => cartStore.icbperRate);
const total = computed(() => cartStore.total);
const totalPaid = computed(() => cartStore.totalPaid);
const remainingAmount = computed(() => cartStore.remainingAmount);
const totalChange = computed(() => cartStore.totalChange);

// Promociones V2 (descuento automático). El backend ya resta el descuento de
// subtotal/tax/total; estos exponen el monto para mostrar la línea "Descuento".
const hasPromoV2Discount = computed(() => cartStore.hasPromoV2Discount);
const promoV2Discount = computed(() => cartStore.promoV2Discount);

// Cupón V2: input del cajero + feedback (válido/rechazo) que devuelve el backend.
const couponInput = ref('');
const applyingCoupon = ref(false);
const couponFeedback = computed(() => cartStore.promoV2Coupon);
const bonificationItems = computed(() => cartStore.bonificationItems);
const bonificationShortages = computed(() => cartStore.bonificationShortages);
const applyCoupon = async () => {
  if (!couponInput.value || !couponInput.value.trim()) return;
  applyingCoupon.value = true;
  try {
    await cartStore.setCouponCode(couponInput.value);
  } finally {
    applyingCoupon.value = false;
  }
};
const removeCoupon = async () => {
  couponInput.value = '';
  await cartStore.clearCoupon();
};

// Methods
// formatCurrency is now imported from utils/formatters.js

// Precio de la línea tal como se cobra. Si el producto no trajo la promoción desde el
// buscador (p. ej. una con mínimo de compra que recién se alcanzó), la toma del cálculo
// del backend. Solo es para mostrar: el payload de la venta sigue mandando item.precio.
const linePrice = (item) => {
  if (item.precio_original) {
    return { precio: item.precio, precio_original: item.precio_original, promocion: item.promocion };
  }
  const promo = cartStore.linePromotions[String(item.id)];
  return promo ?? { precio: item.precio, precio_original: null, promocion: null };
};

const calculateSubtotal = (item) => {
  const precio = parseFloat(linePrice(item).precio) || 0;
  // parseFloat (no parseInt) para soportar venta al peso (ej. 0.250).
  const cantidad = parseFloat(item.quantity) || 0;
  return precio * cantidad;
};

// Formatea el peso para mostrar: hasta 3 decimales, sin ceros de relleno
// innecesarios (0.250 → "0.25", 1.000 → "1", 0.5 → "0.5").
const formatWeight = (value) => {
  const n = Number(value) || 0;
  return parseFloat(n.toFixed(3)).toString();
};

// Un escaneo en vuelo. Las pistolas configuradas con sufijo CR+LF mandan DOS
// eventos Enter (el navegador reporta 'Enter' para los dos), y el segundo
// llegaba mientras el primero esperaba la respuesta del servidor: el producto
// se agregaba dos veces de un solo escaneo.
const escaneoEnCurso = ref(false);

const handleBarcodeInput = async () => {
  if (!barcode.value || escaneoEnCurso.value) return;

  // El campo se vacía ACÁ, no al terminar: así el segundo Enter del sufijo no
  // encuentra nada que procesar. Es la misma limpieza de siempre, adelantada.
  const scannedCode = barcode.value;
  barcode.value = '';
  escaneoEnCurso.value = true;

  try {

    // 1. Resolución exacta del código de barras (producto o variación). Si el código
    // pertenece a una variación, la agregamos directo sin pasar por el selector
    // (escaneo retail-grade). Tolerante a fallos: si el endpoint no existe aún
    // (migración no desplegada) cae al flujo de búsqueda por SKU/texto.
    try {
      const resolved = await productsApi.resolveBarcode(scannedCode);

      if (resolved.matched === 'variant' && resolved.product && resolved.variant) {
        const base = mapResolvedProduct(resolved.product);
        const v = resolved.variant;
        const available = v.unlimited_stock || Number(v.stock) > 0;
        if (!available) {
          showToast('warning', 'Esta variación está agotada');
        } else {
          addToCart({
            ...base,
            precio: v.price != null ? Number(v.price) : base.precio,
            stock: v.unlimited_stock ? base.stock : Number(v.stock) || 0,
            unlimited_stock: v.unlimited_stock === true,
            sku: v.sku ? String(v.sku) : base.sku,
            variant_id: v.id,
            variant_name: v.names || '',
            variant_sku: v.sku || null,
          });
        }
        barcodeInput.value?.focus();
        return;
      }

      if (resolved.matched === 'product' && resolved.product) {
        const prod = mapResolvedProduct(resolved.product);
        // addToCart abre el selector si el producto tiene variaciones (fallback híbrido).
        if (prod.unlimited_stock || prod.stock > 0) {
          addToCart(prod);
        } else {
          showToast('warning', 'Este producto está agotado');
        }
        barcodeInput.value?.focus();
        return;
      }
    } catch (resolveError) {
      console.warn('resolveBarcode no disponible o falló, usando búsqueda por SKU/texto:', resolveError);
    }

    // 2. Fallback: búsqueda por SKU/texto (también encuentra por barcode con LIKE).
    const response = await productsApi.searchByCode(scannedCode);

    if (response.success && response.data) {
      const product = {
        id: response.data.id,
        sku: response.data.sku || '',
        nombre: response.data.name,
        precio: response.data.price,
        precio_original: response.data.original_price || null,
        promocion: response.data.promotion || null,
        stock: response.data.stock,
        unlimited_stock: response.data.unlimited_stock,
        categoria: response.data.category?.name || 'Sin categoría',
        has_variants: response.data.has_variants === true,
        sold_by_weight: response.data.sold_by_weight === true,
        sale_unit: response.data.sale_unit || null,
        images: response.data.images || []
      };

      if (product.unlimited_stock || product.stock > 0) {
        addToCart(product);
      } else {
        showToast('warning', 'Este producto está agotado');
      }
    } else {
      showToast('warning', 'Producto no encontrado');
    }

    barcodeInput.value?.focus();
  } catch (error) {
    console.error('Error searching product:', error);
    showToast('error', 'Error al buscar el producto');
  } finally {
    // Se libera pase lo que pase: si quedara trabado, la caja dejaría de
    // responder a la pistola y el cajero no tendría cómo darse cuenta.
    escaneoEnCurso.value = false;
  }
};

// Mapea el producto lean del resolver de barcode al formato del POS.
const mapResolvedProduct = (p) => ({
  id: p.id,
  sku: p.sku ? String(p.sku) : '',
  nombre: p.name,
  precio: p.price,
  // Promoción vigente: el backend ya rebajó `price`; esto pinta el tachado.
  precio_original: p.original_price || null,
  promocion: p.promotion || null,
  stock: p.stock,
  unlimited_stock: p.unlimited_stock === true,
  categoria: p.category?.name || 'Sin categoría',
  has_variants: p.has_variants === true,
  sold_by_weight: p.sold_by_weight === true,
  sale_unit: p.sale_unit || null,
  images: p.images || []
});

// Abrir scanner de código de barras con cámara
const openBarcodeScanner = () => {
  showBarcodeScanner.value = true;
};

// Manejar código detectado por el scanner
const handleBarcodeDetected = async (code) => {
  console.log('📦 Barcode detected:', code);

  // Establecer el código en el input
  barcode.value = code;

  // Buscar y agregar el producto
  await handleBarcodeInput();
};

const addToCart = (product) => {
  try {
    // Producto con variaciones (talla/color, etc.): abrir el selector antes de
    // agregarlo. Una vez elegida la variación, addToCart se vuelve a llamar con
    // variant_id ya seteado y cae al flujo normal.
    if (product.has_variants && !product.variant_id) {
      variantModalProduct.value = product;
      showVariantModal.value = true;
      return;
    }

    // Venta al peso: abrir el modal de peso para capturar la cantidad (kg) antes
    // de agregar. Al confirmar, handleWeightConfirmed agrega con __weight seteado
    // y cae al flujo normal (sin reabrir el modal).
    if (product.sold_by_weight && product.__weight == null) {
      weightModalProduct.value = product;
      showWeightModal.value = true;
      return;
    }

    // Si el carrito está bloqueado, requiere autorización
    if (cartStore.status === 'BLOQUEADO') {
      pendingAction.value = { type: 'add_item_blocked', data: product };
      showSupervisorAuth.value = true;
      return;
    }

    cartStore.addItem(product);

    // 🔥 OPTIMIZATION: Reset stock validation flag when cart changes
    // This ensures stock is re-validated if products are added after initial validation
    stockValidatedForCurrentCart.value = false;
  } catch (error) {
    alert(error.message);
  }
};

// Variación elegida en el selector: arma el producto con datos de la variación
// (precio, stock, sku) y lo agrega al carrito como una línea propia.
const handleVariantSelected = (variant) => {
  const base = variantModalProduct.value;
  showVariantModal.value = false;
  variantModalProduct.value = null;
  if (!base) return;

  const productWithVariant = {
    ...base,
    precio: variant.price != null ? Number(variant.price) : base.precio,
    stock: variant.unlimited_stock ? base.stock : Number(variant.stock) || 0,
    unlimited_stock: variant.unlimited_stock === true,
    sku: variant.sku ? String(variant.sku) : base.sku,
    variant_id: variant.id,
    variant_name: variant.names || '',
    variant_sku: variant.sku || null,
  };

  addToCart(productWithVariant);
};

// Línea del carrito que se está editando (peso), o null si es una pesada nueva.
const editingWeightLineId = ref(null);
// Autorización capturada cuando se edita el peso con el carrito bloqueado.
const weightEditAuth = ref(null);

// Abrir el modal para editar el peso de una línea ya agregada (con o sin auth).
const openWeightEditor = (item, authorization = null) => {
  editingWeightLineId.value = item.lineId ?? String(item.id);
  weightEditAuth.value = authorization;
  weightModalProduct.value = { ...item, __initialWeight: item.quantity };
  showWeightModal.value = true;
};

const handleEditWeight = (item) => {
  // Carrito bloqueado: requiere PIN del cajero antes de editar.
  if (!cartStore.canEditQuantity) {
    pendingAction.value = { type: 'edit_weight', data: item };
    showSupervisorAuth.value = true;
    return;
  }
  openWeightEditor(item);
};

// Peso confirmado en el modal: si se está editando una línea, actualiza su
// cantidad; si no, agrega el producto al peso como una línea propia (cada pesada
// es una línea independiente).
const handleWeightConfirmed = (weight) => {
  const base = weightModalProduct.value;
  const editingLineId = editingWeightLineId.value;
  const auth = weightEditAuth.value;
  showWeightModal.value = false;
  weightModalProduct.value = null;
  editingWeightLineId.value = null;
  weightEditAuth.value = null;
  if (!base) return;

  const w = Number(weight);
  if (!w || w <= 0) return;

  if (editingLineId) {
    cartStore.updateItemQuantity(editingLineId, w, auth);
    stockValidatedForCurrentCart.value = false;
    return;
  }

  addToCart({ ...base, __weight: w });
};

const closeWeightModal = () => {
  showWeightModal.value = false;
  weightModalProduct.value = null;
  editingWeightLineId.value = null;
  weightEditAuth.value = null;
};

const incrementQuantity = (item) => {
  try {
    // Si el carrito está bloqueado, requiere autorización
    if (!cartStore.canEditQuantity) {
      pendingAction.value = { type: 'increment_quantity', data: item };
      showSupervisorAuth.value = true;
      return;
    }

    cartStore.incrementQuantity(item.lineId ?? item.id);

    // 🔥 OPTIMIZATION: Reset stock validation when quantity changes
    stockValidatedForCurrentCart.value = false;
  } catch (error) {
    alert(error.message);
  }
};

const decrementQuantity = (item) => {
  try {
    // Si el carrito está bloqueado, requiere autorización
    if (!cartStore.canEditQuantity) {
      pendingAction.value = { type: 'decrement_quantity', data: item };
      showSupervisorAuth.value = true;
      return;
    }

    cartStore.decrementQuantity(item.lineId ?? item.id);

    // 🔥 OPTIMIZATION: Reset stock validation when quantity changes
    stockValidatedForCurrentCart.value = false;
  } catch (error) {
    alert(error.message);
  }
};

const updateQuantity = (item, newQuantity) => {
  try {
    // Si el carrito está bloqueado, requiere autorización
    if (!cartStore.canEditQuantity) {
      pendingAction.value = { type: 'update_quantity', data: { item, newQuantity } };
      showSupervisorAuth.value = true;
      return;
    }

    cartStore.updateItemQuantity(item.lineId ?? item.id, newQuantity);

    // 🔥 OPTIMIZATION: Reset stock validation when quantity changes
    stockValidatedForCurrentCart.value = false;
  } catch (error) {
    alert(error.message);
  }
};

const handleConfirmRemove = (item) => {
  // Mostrar confirmación personalizada
  if (confirm(`¿Desea eliminar "${item.nombre}" del carrito?`)) {
    removeItem(item);
  }
};

const removeItem = (item) => {
  try {
    // Si el carrito está bloqueado o pagado, SIEMPRE requiere supervisor
    if (!cartStore.canRemoveProducts) {
      pendingAction.value = { type: 'remove_item', data: item };
      showSupervisorAuth.value = true;
      return;
    }

    cartStore.removeItem(item.lineId ?? item.id);

    // 🔥 OPTIMIZATION: Reset stock validation when item is removed
    stockValidatedForCurrentCart.value = false;
  } catch (error) {
    alert(error.message);
  }
};

// Poner la venta actual en espera (Botón "Poner en espera").
//
// No exige cliente ni documento: la venta en espera es anónima y se le puede
// poner nombre después desde el listado. Antes, sin documento, este botón abría
// StartSaleModal en vez de guardar — una exigencia puramente de UI, porque el
// autoguardado (watch de más abajo) ya venía persistiendo esas mismas ventas.
const saveSaleForLater = () => {
  if (!cartItems.value.length) {
    showToast('warning', 'Agrega productos antes de poner la venta en espera.');
    return;
  }

  // Con documento, ofrecer fusionar con otra venta en espera del mismo cliente
  // en vez de dejar dos tickets sueltos del mismo comprador.
  const customerDoc = selectedCustomer.value?.documento;
  if (customerDoc) {
    const existingSales = savedSalesStore
      .findSalesByCustomer(customerDoc)
      .filter(sale => sale.id !== currentSaleId.value);

    if (existingSales.length > 0) {
      existingSaleForMerge.value = existingSales[0]; // La más reciente
      showMergeSales.value = true;
      return;
    }
  }

  autoSaveSale();
  saleHasUnsavedChanges.value = false;
  // Poner en espera libera la caja para el siguiente cliente; la venta queda en
  // el listado "En espera" y se retoma desde ahí.
  resetSale();
  showToast('success', 'Venta puesta en espera');
};

// Iniciar una nueva venta (Botón "Nueva Venta")
const newSale = () => {
  const state = saleState.value;

  // Estado A: Carrito vacío, sin documento
  if (state === 'A') {
    // Simplemente mostrar el modal "Iniciar Nueva Venta"
    resetSale();
    currentSaleId.value = null;
    showStartSaleModal.value = true;
    return;
  }

  // Estado B: Carrito con productos, sin documento
  if (state === 'B') {
    // Mostrar modal de confirmación personalizado
    showConfirmProducts.value = true;
    return;
  }

  // Estado C: Carrito con productos y documento registrado
  if (state === 'C') {
    // Guardar venta anterior y crear nueva con modal
    autoSaveSale();
    saleHasUnsavedChanges.value = false;
    alert('✅ Venta anterior guardada correctamente');

    // Limpiar y abrir modal para nueva venta
    resetSale();
    currentSaleId.value = null;
    showStartSaleModal.value = true;
  }
};

// Manejar la respuesta del modal de confirmación de productos
const handleKeepProducts = () => {
  // Mantener productos, solo abrir modal para capturar documento
  showStartSaleModal.value = true;
};

const handleDeleteProducts = () => {
  // Eliminar productos y abrir modal para nueva venta
  resetSale();
  currentSaleId.value = null;
  showStartSaleModal.value = true;
};

// Manejar fusión de ventas
const handleMergeSales = (data) => {
  const { existingSaleId, mergedItems } = data;

  // Actualizar la venta guardada con los items fusionados
  savedSalesStore.updateSale(existingSaleId, {
    items: mergedItems,
    customer: selectedCustomer.value,
    payments: payments.value,
    documentType: documentType.value
  });

  // Limpiar el carrito actual
  resetSale();
  saleHasUnsavedChanges.value = false;

  showToast('success', 'Ventas fusionadas. Quedó en "En espera".');
};

// Manejar creación de nueva venta independiente
const handleCreateNewSale = () => {
  // Guardar la venta actual como una nueva venta independiente
  autoSaveSale();
  saleHasUnsavedChanges.value = false;
  alert('✅ Nueva venta independiente guardada correctamente.');
};

// Manejar inicio de venta desde el modal
const handleStartSale = (data) => {
  const state = saleState.value;

  // Si estamos en Estado B (productos sin documento), NO limpiar el carrito
  // Solo agregar el cliente
  if (state === 'B') {
    if (data.customer) {
      selectedCustomer.value = data.customer;
    }
    if (data.billingDocumentType) {
      billingDocumentType.value = data.billingDocumentType;
      console.log('📄 [POS] Billing document type selected:', billingDocumentType.value);
    }
    applyDeliveryMode(data.deliveryMode);
    saleHasUnsavedChanges.value = true; // Marcar como cambios sin guardar
    return;
  }

  // En cualquier otro caso (A o C), limpiar y empezar de nuevo
  resetSale(); // resetSale() deja el tipo de comprobante en 'boleta'
  if (data.customer) {
    selectedCustomer.value = data.customer;
  }
  // FIX: Aplicar tipo de comprobante DESPUÉS de resetSale() para no perder la selección del usuario
  if (data.billingDocumentType) {
    billingDocumentType.value = data.billingDocumentType;
    console.log('📄 [POS] Billing document type selected:', billingDocumentType.value);
  }
  applyDeliveryMode(data.deliveryMode);
  saleHasUnsavedChanges.value = false;
};

/**
 * Aplica la modalidad elegida en StartSaleModal. Si es domicilio, abre de
 * inmediato el modal de dirección: sin destino no se puede cotizar el envío ni,
 * por lo tanto, cobrar.
 */
const applyDeliveryMode = (mode) => {
  cartStore.setDeliveryMode(mode);
  if (cartStore.isHomeDelivery) {
    showDeliveryModal.value = true;
  }
};

const handleDeliveryConfirmed = ({ address, quote }) => {
  cartStore.setDeliveryAddress(address);
  cartStore.setShippingQuote(quote);
  saleHasUnsavedChanges.value = true;
};

/**
 * Vuelve a venta de mostrador. Limpia destino, cotización y contra-entrega.
 */
const cancelDelivery = () => {
  cartStore.setDeliveryMode('mostrador');
  saleHasUnsavedChanges.value = true;
};

/**
 * Recotiza el envío del destino ya elegido. Se usa al retomar una cotización o
 * una venta guardada: la tarifa del snapshot puede tener días y el tarifario de
 * la tienda pudo cambiar.
 *
 * Si el destino perdió cobertura, se limpia la cotización y el chip del carrito
 * queda pidiendo completar la dirección.
 */
const refreshShippingQuote = async () => {
  if (!cartStore.isHomeDelivery || !cartStore.deliveryAddress?.ubigeo_id) return;

  try {
    const result = await shippingApi.quote(
      cartStore.deliveryAddress.ubigeo_id,
      cartStore.itemsTotal
    );

    if (!result?.success) {
      cartStore.setShippingQuote(null);
      showToast('warning', result?.mensaje || 'El destino guardado ya no tiene cobertura de reparto.');
      return;
    }

    if (result.service_types_enabled) {
      const code = cartStore.shippingQuote?.service_type_code;
      const opciones = result.opciones || [];
      const elegida =
        opciones.find((o) => o.service_type_code === code && o.disponible !== false) ||
        opciones.find((o) => o.disponible !== false);

      if (!elegida) {
        cartStore.setShippingQuote(null);
        showToast('warning', 'No hay servicios de envío disponibles a esta hora para el destino guardado.');
        return;
      }

      cartStore.setShippingQuote({
        cost: elegida.envio_gratis ? 0 : parseFloat(elegida.precio || 0),
        free: !!elegida.envio_gratis,
        service_type_code: elegida.service_type_code,
        service_type_name: elegida.service_type_nombre
      });
      return;
    }

    cartStore.setShippingQuote({
      cost: parseFloat(result.costo_envio || 0),
      free: !!result.envio_gratis,
      service_type_code: null,
      service_type_name: null
    });
  } catch (e) {
    console.error('[POS] No se pudo recotizar el envío:', e);
  }
};

// Contra-entrega solo tiene sentido en reparto, con destino ya cotizado y sin
// pagos parciales registrados (si el cliente ya adelantó algo, se cobra normal).
const canRegisterCod = computed(
  () =>
    cartStore.isHomeDelivery &&
    !!cartStore.deliveryAddress &&
    cartItems.value.length > 0 &&
    payments.value.length === 0
);

/**
 * Registra la venta sin cobrar. El cobro se hace al entregar, desde el detalle
 * de la venta (POST pos/orders/{id}/collect). El comprobante SÍ se emite ahora:
 * la mercadería sale de la tienda con el pedido.
 */
const registerCodSale = async () => {
  const monto = formatCurrency(cartStore.totalWithRounding);
  const confirmado = confirm(
    `La venta se registrará SIN COBRAR.\n\n` +
    `Se debe cobrar ${monto} al momento de la entrega.\n\n` +
    `¿Confirmas el pedido contra-entrega?`
  );

  if (!confirmado) return;

  cartStore.setPaymentMode('cod');
  await handlePaymentCompleted();
};

// Link de Mercado Pago para cobrar después: la venta se registra impaga (el
// comprobante sale cuando el cliente paga) y el link se manda por WhatsApp.
// Vale en mostrador y en reparto.
// Se dispara desde el botón "Link" del PaymentModal ("el cliente paga después").
const registerMpLinkSale = async () => {
  if (!cartItems.value.length || payments.value.length > 0) return;

  const monto = formatCurrency(cartStore.totalWithRounding);
  const confirmado = confirm(
    `La venta se registrará SIN COBRAR y se generará un link de Mercado Pago por ${monto}.\n\n` +
    `El pago se registra solo cuando el cliente pague. El comprobante se emite en ese momento.\n\n` +
    `¿Continuar?`
  );

  if (!confirmado) return;

  cartStore.setPaymentMode('mp_link');
  await handlePaymentCompleted();
};

/**
 * Genera el link de Mercado Pago de una venta impaga y lo muestra en el modal
 * de WhatsApp. Si falla, la venta ya quedó registrada: el link se puede volver
 * a generar desde el detalle de la venta.
 */
const openMpLinkForOrder = async (orderId, total, customer) => {
  const result = await mercadoPagoPosApi.createOrderLink(orderId, {
    cajero_id: cashierStore.cashier?.empleado_id || null,
  });

  if (!result.success) {
    showToast('error', `${result.error}. La venta quedó registrada: genera el link desde el detalle de la venta.`);
    return;
  }

  paymentLink.value = {
    url: result.data.url,
    totales: { total: result.data.monto ?? total },
    cliente: { telefono: customer?.phone || customer?.telefono || '' },
  };
  paymentLinkModalTitle.value = 'Cobrar con Mercado Pago';
  paymentLinkModalSubtitle.value = 'La venta quedó registrada. El pago se registra solo cuando el cliente pague.';
  showPaymentLinkModal.value = true;
};

// Re-autenticación de cajero forzada por el guard del checkout (sesión expirada)
const showCashierReauth = ref(false);

// Número de caja para el modal de re-autenticación. caja_numero puede venir
// como "Caja 1" o como número; lo normalizamos a Number (lo que espera el modal).
const reauthCajaNumero = computed(() => {
  const raw = cashierStore.cajaNumero ?? shiftStore.activeShift?.caja_numero;
  if (raw == null) return null;
  if (typeof raw === 'number') return raw;
  const m = String(raw).match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
});

const onCashierReauthed = () => {
  showCashierReauth.value = false;
  // Reintentar el cobro ahora que hay un cajero autenticado
  handlePaymentCompleted();
};

// Captura del documento del cliente cuando el checkout lo exige (factura sin RUC,
// boleta >= S/700 sin documento). Mismo patrón que la re-autenticación: se pide
// el dato que falta sin tocar el carrito y se reintenta el cobro.
const showCustomerCapture = ref(false);
const customerCaptureKind = ref('DNI');
const customerCaptureTitle = ref('');
const customerCaptureReason = ref('');

const requestCustomerDocument = (docKind, title, reason) => {
  customerCaptureKind.value = docKind;
  customerCaptureTitle.value = title;
  customerCaptureReason.value = reason;
  showCustomerCapture.value = true;
};

const onCustomerCaptured = (customer) => {
  selectedCustomer.value = customer;
  showCustomerCapture.value = false;
  // Reintentar el cobro con el documento ya cargado
  handlePaymentCompleted();
};

// Retomar una venta guardada
const resumeSavedSale = async (sale) => {
  // Si hay una venta en curso, preguntar si se desea guardar
  if (cartItems.value.length > 0) {
    if (confirm('¿Desea guardar la venta actual antes de cargar la venta guardada?')) {
      saveSaleForLater();
    }
  }

  // Cargar la venta guardada
  cartItems.value = [...sale.items];
  selectedCustomer.value = sale.customer;
  currentSaleId.value = sale.id;
  // Las ventas guardadas antes de este cambio no traen el tipo: caen a boleta.
  cartStore.setDocumentType(sale.documentType === 'factura' ? 'factura' : 'boleta');

  // Cargar los pagos si existen
  if (sale.payments && Array.isArray(sale.payments)) {
    payments.value = [...sale.payments];
  } else {
    payments.value = [];
  }

  // Entrega. Las ventas guardadas antes de que existiera el envío no traen estos
  // campos y caen a mostrador, que es el comportamiento correcto para ellas.
  cartStore.deliveryMode = sale.deliveryMode === 'domicilio' ? 'domicilio' : 'mostrador';
  cartStore.deliveryAddress = sale.deliveryAddress ? { ...sale.deliveryAddress } : null;
  cartStore.shippingQuote = sale.shippingQuote ? { ...sale.shippingQuote } : null;
  cartStore.paymentMode = 'immediate';
  cartStore.referral = sale.referral ? { ...sale.referral } : null;
  await refreshShippingQuote();

  // Marcar como guardada (no tiene cambios sin guardar)
  saleHasUnsavedChanges.value = false;
};

// ========== Cotizaciones / Proformas ==========

// Cliente en el shape que espera el backend (customer{}). El mapeo vive en el
// composable porque también lo necesita la emisión posterior del comprobante.
const buildCustomerPayload = () => buildCustomerPayloadFrom(selectedCustomer.value);

// Items en el shape que espera el backend. ÚNICO mapeo: lo usan tanto la orden
// como la cotización (antes estaba duplicado y las dos copias divergían).
const buildItemsPayload = () => cartItems.value.map(item => {
  // Afectación IGV por producto: exonerado(2)/inafecto(3) NO tributan.
  // Para exentos el precio ya es sin IGV; para afectos se desincrusta 18%.
  const exento = parseInt(item.tax_affectation) === 2 || parseInt(item.tax_affectation) === 3;
  const unitSinIgv = exento ? item.precio : item.precio / 1.18;
  return {
    product_id: item.id,
    // Variación elegida (productoatributo_id). 0/ausente = producto simple.
    // El backend (nativo y proxy legacy) usa este id para precio y descuento de stock.
    productoatributo_id: item.variant_id || 0,
    sku: item.sku,
    name: item.variant_name ? `${item.nombre} (${item.variant_name})` : item.nombre,
    quantity: item.quantity,
    // Precio de línea con IGV (variación si aplica). El backend nativo lo usa como
    // precio efectivo; el proxy legacy lo ignora y resuelve el precio por atributoId.
    price: item.precio,
    unit_price: unitSinIgv, // Precio sin IGV
    subtotal: unitSinIgv * item.quantity, // Subtotal sin IGV
    tax: exento ? 0 : (unitSinIgv * item.quantity) * 0.18, // IGV del subtotal (0 si exento)
    total: item.precio * item.quantity, // Total con IGV (precio original * cantidad)
    // Información de promoción para trazabilidad en NetSuite
    promotion_id: item.promotion?.id || null,
    unit_price_original: item.originalPrice || null, // Precio original antes del descuento (con IGV)
    // Venta al peso: la cantidad ya es el peso (decimal). El nativo resuelve la
    // unidad SUNAT server-side; estos campos son para el proxy legacy y trazabilidad.
    sold_by_weight: item.sold_by_weight === true,
    sale_unit: item.sale_unit || null,
    // ICBPER (Ley 30884): informativo. El backend resuelve el flag y el monto
    // desde el catálogo (server-trusted); el POS no decide tributos.
    icbper: item.icbper === true
  };
});

// Guardar el carrito actual como cotización (NO descuenta stock, NO cobra).
const saveAsQuote = async () => {
  if (!cartItems.value.length) {
    showToast('warning', 'Agrega productos al carrito antes de guardar la cotización');
    return;
  }
  savingQuote.value = true;
  try {
    const payload = {
      source: 'pos',
      tiendadireccion_id: shiftStore.activeShift?.tiendadireccion_id || null,
      cajero_id: cashierStore.cashier?.empleado_id || null,
      customer: buildCustomerPayload(),
      document_type: billingDocumentType.value,
      items: buildItemsPayload(),
      // Snapshot crudo del carrito para retomar/editar tal cual desde el listado.
      pos_snapshot: cartStore.getSnapshot()
    };

    let resp;
    if (activeCotizacionId.value) {
      // Editar la cotización que se está retomando.
      resp = await cotizacionesApi.update(activeCotizacionId.value, payload);
      showToast('success', 'Cotización actualizada');
    } else {
      resp = await cotizacionesApi.create(payload);
      activeCotizacionId.value = resp.data?.id || null;
      showToast('success', `Cotización ${resp.data?.codigo || ''} guardada`);
    }
  } catch (e) {
    showToast('error', e.message || 'No se pudo guardar la cotización');
  } finally {
    savingQuote.value = false;
  }
};

/**
 * Cobrar el carrito por WhatsApp: crea un link de pago y lo comparte.
 *
 * NO crea la venta ni descuenta stock. El link solo describe qué se cobra; la
 * venta la crea el checkout cuando el cliente paga, con su comprobante y su
 * kardex. Por eso no se toca la caja del turno ni se imprime ticket: si el
 * cliente paga, entra como cualquier otra venta web.
 *
 * Es lo que convierte al POS en toma-pedidos para las tiendas que venden por
 * WhatsApp, sin obligar al vendedor a cobrar en el momento.
 */
const cobrarConLink = async () => {
  if (!cartItems.value.length) {
    showToast('warning', 'Agrega productos al carrito antes de generar el link');
    return;
  }
  creatingPaymentLink.value = true;
  try {
    const cliente = buildCustomerPayload() || {};
    const resp = await paymentLinksApi.create({
      origen: 'pos',
      tiendadireccion_id: shiftStore.activeShift?.tiendadireccion_id || null,
      cajero_id: cashierStore.cashier?.empleado_id || null,
      // El backend solo mira product_id y quantity, y reprecia contra el catálogo.
      items: buildItemsPayload(),
      // Un link de mostrador es de un solo uso: es el cobro de ESTE pedido.
      max_usos: 1,
      // Lo que se sepa del cliente se precarga en el checkout: menos tipeo para
      // quien paga desde el celular. Es editable, el que paga puede no ser el
      // mismo al que se le facturó.
      cliente: {
        nombres: cliente.name || cliente.business_name || undefined,
        telefono: cliente.phone || undefined,
        correo: cliente.email || undefined,
        documento: cliente.document_number || undefined,
        tipo_documento: cliente.document_type || undefined,
      },
    });

    paymentLink.value = resp.data;
    paymentLinkModalTitle.value = 'Cobrar por WhatsApp';
    paymentLinkModalSubtitle.value = 'La venta se registra cuando el cliente pague.';
    showPaymentLinkModal.value = true;
  } catch (e) {
    showToast('error', e.message || 'No se pudo generar el link de pago');
  } finally {
    creatingPaymentLink.value = false;
  }
};

// Retomar una cotización en el POS: restaura el carrito desde el snapshot crudo.
const loadCotizacion = async (cotizacionId) => {
  try {
    const resp = await cotizacionesApi.get(cotizacionId);
    const q = resp.data;
    if (!q) return;

    if (q.estado === 'convertida') {
      showToast('info', 'Esta cotización ya fue convertida en venta');
      return;
    }

    const snap = q.pos_snapshot;
    if (snap && Array.isArray(snap.items)) {
      // Restaurar tal cual el carrito guardado (items, cliente, tipo de documento).
      // Los pagos NO se restauran: una cotización aún no se cobró, y el
      // contra-entrega se vuelve a elegir al momento de convertirla en venta.
      cartStore.restoreSnapshot({ ...snap, payments: [], status: 'ABIERTO', paymentMode: 'immediate' });
      await refreshShippingQuote();
    }
    activeCotizacionId.value = q.id;
    showToast('success', `Cotización ${q.codigo || ''} cargada. Edita y cobra para convertirla en venta.`);
  } catch (e) {
    showToast('error', 'No se pudo cargar la cotización');
  }
};

const processPayment = async () => {
  // Validar que hay turno de caja abierto
  if (!shiftStore.hasActiveShift) {
    console.error('❌ [POS] No active shift - cannot process payment');
    alert('⚠️ No hay turno de caja abierto. No se pueden registrar pagos.\n\nDebes abrir un turno primero desde el menú principal.');
    return;
  }

  // Una venta a domicilio sin destino no tiene tarifa cotizada y el servidor la
  // rechazaría al registrarla. Se corta acá para no llevar al cajero al modal de
  // pago con un total incompleto.
  if (cartStore.isHomeDelivery && !cartStore.deliveryAddress) {
    showMobileSummary.value = false;
    showDeliveryModal.value = true;
    return;
  }

  showMobileSummary.value = false;

  // 🔧 FIX: Asegurar que los totales vienen del backend (no cálculo local impreciso)
  // Esto previene discrepancias entre lo que el cliente paga y lo que NetSuite recibe
  if (!cartStore.hasBackendTotals) {
    console.warn('⚠️ [POS] No hay totales del backend, recalculando...');
    await cartStore.recalculateTotals();

    // Si sigue sin haber totales, mostrar error y no permitir pagar
    if (!cartStore.hasBackendTotals) {
      console.error('❌ [POS] No se pudieron calcular los totales');
      alert('⚠️ Error al calcular totales. Verifica tu conexión e intenta de nuevo.');
      return;
    }
    console.log('✅ [POS] Totales recalculados desde backend:', cartStore.calculatedTotals);
  }

  // 🔥 OPTIMIZATION: Skip stock validation if already validated for this cart
  // This happens when adding multiple payment methods (e.g., cash + card)
  if (stockValidatedForCurrentCart.value && payments.value.length > 0) {
    console.log('✨ [OPTIMIZATION] Stock already validated for this cart, skipping re-validation');
    // Solo mostrar el modal si hay un saldo pendiente
    if (remainingAmount.value > 0) {
      showPaymentModal.value = true;
    } else if (payments.value.length > 0) {
      // Si ya está pagado completamente, procesar la venta
      handlePaymentCompleted();
    }
    return;
  }

  // Mostrar overlay de "Consultando Stock"
  validatingStock.value = true;

  // Validar stock ANTES de abrir el modal de pago
  console.log('🔍 [POS] Validating stock before payment...');
  try {
    const items = cartItems.value.map(item => ({
      product_id: item.id,
      productoatributo_id: item.variant_id || 0,
      sku: item.sku,
      quantity: item.quantity
    }));

    const response = await ordersApi.validateStock({ items });

    if (!response.success) {
      console.error('❌ [POS] Stock validation failed:', response);

      // Ocultar overlay de validación
      validatingStock.value = false;

      // Show stock validation error modal
      const unavailableItems = response.unavailable_items || response.messages?.unavailable_items;
      if (unavailableItems && Array.isArray(unavailableItems)) {
        // Enriquecer con nombre del producto desde el carrito
        stockValidationErrors.value = unavailableItems.map(item => {
          const cartItem = cartItems.value.find(ci => ci.id === item.product_id || ci.sku === item.sku);
          // Priorizar nombre del carrito, luego backend, luego fallback
          const productName = cartItem?.nombre || item.product_name || 'Producto desconocido';
          return {
            ...item,
            product_name: productName
          };
        });
        showStockValidationError.value = true;
        return;
      }

      // Generic error fallback
      alert('No se puede procesar la venta. Por favor, verifica el stock de los productos.');
      return;
    }

    console.log('✅ [POS] Stock validation passed');

    // 🔥 OPTIMIZATION: Save inventory_numbers from validation response
    // These will be reused in createOrder() to avoid duplicate NetSuite API call (~10s saved)
    if (response.inventory_numbers) {
      validatedInventoryNumbers.value = response.inventory_numbers;
      const invCount = Object.keys(response.inventory_numbers).length;
      console.log(`🚀 [OPTIMIZATION] Saved ${invCount} inventory_numbers from validation for reuse`);
      if (response.timing) {
        console.log(`⏱️ [TIMING] Stock validation took ${response.timing.total_ms}ms (${response.timing.avg_per_item_ms}ms per item)`);
      }
    }

    // 🔥 OPTIMIZATION: Mark stock as validated for this cart
    // Subsequent payment additions won't trigger re-validation
    stockValidatedForCurrentCart.value = true;

    // Ocultar overlay de validación
    validatingStock.value = false;

  } catch (error) {
    console.error('❌ [POS] Error validating stock:', error);

    // Ocultar overlay de validación
    validatingStock.value = false;

    // Check if error contains unavailable_items
    const errorData = error.response?.data;
    const unavailableItems = errorData?.unavailable_items || errorData?.messages?.unavailable_items;

    // ✅ NUEVO: Detectar bonificaciones sin stock
    // IMPORTANTE: CI4 fail() retorna los datos dentro de 'messages'
    const hasBonificationIssues = errorData?.has_bonification_issues || errorData?.messages?.has_bonification_issues || false;
    const unavailableBonifs = errorData?.unavailable_bonifications || errorData?.messages?.unavailable_bonifications || [];
    const availableBonifs = errorData?.available_bonifications || errorData?.messages?.available_bonifications || [];

    if (unavailableItems && Array.isArray(unavailableItems)) {
      // ✅ NUEVO: Si SOLO hay problemas con bonificaciones, mostrar modal de advertencia
      if (hasBonificationIssues && unavailableBonifs.length > 0) {
        const regularItemsWithIssues = unavailableItems.filter(item => !item.is_bonification);

        // Si NO hay problemas con productos regulares, solo con bonificaciones
        if (regularItemsWithIssues.length === 0) {
          console.log('⚠️ [POS] Only bonifications have stock issues, showing warning modal');
          unavailableBonifications.value = unavailableBonifs;
          availableBonifications.value = availableBonifs; // 🔥 NUEVO: Pasar bonificaciones disponibles
          showBonificationWarning.value = true;
          return;
        }

        // Si hay problemas TANTO en productos regulares COMO en bonificaciones
        console.log('⚠️ [POS] Both regular products and bonifications have stock issues');
        // Mostrar modal de error de stock (incluye productos regulares + bonificaciones)
      }

      // Show stock validation error modal (productos regulares sin stock)
      // Enriquecer con nombre del producto desde el carrito
      stockValidationErrors.value = unavailableItems.map(item => {
        const cartItem = cartItems.value.find(ci => ci.id === item.product_id || ci.sku === item.sku);
        // Priorizar nombre del carrito, luego backend, luego fallback
        const productName = cartItem?.nombre || item.product_name || 'Producto desconocido';
        return {
          ...item,
          product_name: productName
        };
      });
      showStockValidationError.value = true;
      return;
    }

    // If validation endpoint is not available (404) or validation is disabled, continue
    if (error.response?.status === 404 || errorData?.validation_skipped) {
      console.log('⚠️ [POS] Stock validation skipped or not available');
    } else {
      // Other errors - show generic message
      alert('Error al validar stock. Por favor, intente nuevamente.');
      return;
    }
  }

  // Solo mostrar el modal si hay un saldo pendiente
  if (remainingAmount.value > 0) {
    showPaymentModal.value = true;
  } else if (payments.value.length > 0) {
    // Si ya está pagado completamente, procesar la venta
    handlePaymentCompleted();
  }
};

const handlePaymentAdded = (paymentData) => {
  // Validar turno abierto antes de agregar pago
  if (!shiftStore.hasActiveShift) {
    console.error('❌ [POS] No active shift - cannot add payment');
    alert('⚠️ No hay turno de caja abierto. No se pueden registrar pagos.');
    return;
  }

  try {
    console.log('💳 [POS] Adding payment - shift active:', shiftStore.activeShift?.id);
    console.log('📦 [POS] paymentData received:', paymentData);
    // Con un pago registrado la venta ya no es "cobrar después con link".
    if (cartStore.isMpLink) cartStore.setPaymentMode('immediate');

    cartStore.addPayment({
      method: paymentData.method,
      methodName: paymentData.methodName || getPaymentMethodName(paymentData.method),
      amount: paymentData.amount,
      reference: paymentData.reference,
      roundingAmount: paymentData.roundingAmount, // 🔧 FIX: Pass roundingAmount through
      mpChargeRef: paymentData.mpChargeRef
    });

    // Auto-finalizar si el pago completa el total y el modal se cerró
    // (el modal se cierra solo cuando newRemaining <= 0.01)
    if (remainingAmount.value <= 0.01) {
      console.log('✅ [POS] Pago completo detectado, auto-finalizando venta...');
      // Dar un pequeño delay para que el usuario vea que se agregó el pago
      setTimeout(() => {
        handlePaymentCompleted();
      }, 300);
    }
  } catch (error) {
    alert(error.message);
  }
};

// ✅ NUEVO: Handlers para modal de advertencia de bonificaciones
const handleBonificationWarningProceed = async () => {
  console.log('✅ [POS] User accepted to proceed without bonifications');

  // 🔥 NUEVO: Marcar que esta orden debe crearse SIN bonificaciones
  skipBonificationsForCurrentOrder.value = true;

  // Cerrar modal
  showBonificationWarning.value = false;

  // 🔥 NUEVO: Reintentar validación de stock SIN bonificaciones
  // Esto evita el loop infinito enviando skip_bonification_validation: true
  console.log('🔍 [POS] Retrying stock validation without bonifications...');
  validatingStock.value = true;

  try {
    const items = cartItems.value.map(item => ({
      product_id: item.id,
      productoatributo_id: item.variant_id || 0,
      sku: item.sku,
      quantity: item.quantity
    }));

    // 🔥 NUEVO: Enviar IDs específicos de bonificaciones a excluir
    const payload = { items };
    if (unavailableBonifications.value.length > 0) {
      payload.excluded_bonification_ids = unavailableBonifications.value.map(b => b.product_id);
      console.log('🔍 [POS] Re-validating stock excluding bonifications:', payload.excluded_bonification_ids);
    }

    const response = await ordersApi.validateStock(payload);

    if (!response.success) {
      console.error('❌ [POS] Stock validation failed even without bonifications:', response);
      validatingStock.value = false;

      // Si falla incluso sin bonificaciones, es un problema con productos regulares
      const unavailableItems = response.unavailable_items || [];
      if (unavailableItems.length > 0) {
        stockValidationErrors.value = unavailableItems.map(item => {
          const cartItem = cartItems.value.find(ci => ci.id === item.product_id || ci.sku === item.sku);
          return {
            ...item,
            product_name: cartItem?.nombre || item.product_name || 'Producto desconocido'
          };
        });
        showStockValidationError.value = true;
        return;
      }

      alert('No se puede procesar la venta. Por favor, verifica el stock de los productos.');
      return;
    }

    console.log('✅ [POS] Stock validation passed without bonifications');

    // 🔥 OPTIMIZATION: Save inventory_numbers from validation response
    if (response.inventory_numbers) {
      validatedInventoryNumbers.value = response.inventory_numbers;
      const invCount = Object.keys(response.inventory_numbers).length;
      console.log(`🚀 [OPTIMIZATION] Saved ${invCount} inventory_numbers from validation for reuse`);
    }

    // 🔥 OPTIMIZATION: Mark stock as validated for this cart
    stockValidatedForCurrentCart.value = true;

    // Ocultar overlay de validación
    validatingStock.value = false;

    // Continuar con el flujo de pago
    // La exclusión de bonificaciones ocurrirá automáticamente en el backend
    // después de que el Legacy API cree la orden
    if (remainingAmount.value > 0) {
      showPaymentModal.value = true;
    } else if (payments.value.length > 0) {
      handlePaymentCompleted();
    }

  } catch (error) {
    console.error('❌ [POS] Error retrying stock validation:', error);
    validatingStock.value = false;

    // Check if error contains unavailable_items
    const errorData = error.response?.data;
    const unavailableItems = errorData?.unavailable_items || [];

    if (unavailableItems.length > 0) {
      stockValidationErrors.value = unavailableItems.map(item => {
        const cartItem = cartItems.value.find(ci => ci.id === item.product_id || ci.sku === item.sku);
        return {
          ...item,
          product_name: cartItem?.nombre || item.product_name || 'Producto desconocido'
        };
      });
      showStockValidationError.value = true;
      return;
    }

    alert('Error al validar stock. Por favor, intente nuevamente.');
  }
};

const handleBonificationWarningCancel = () => {
  console.log('⚠️ [POS] User cancelled sale due to bonification issues');

  // Cerrar modal
  showBonificationWarning.value = false;

  // No hacer nada más - el usuario puede ajustar el carrito o cancelar la venta
};

const processingOrder = ref(false);

const handleNetsuiteCustomerFixed = () => {
  showNetsuiteCustomerIssue.value = false;
  netsuiteCustomerIssue.value = { customer: null, issues: [], documentNumber: '' };
  // Reintentar la venta ahora que el cliente fue corregido
  handlePaymentCompleted();
};

const handlePaymentCompleted = async () => {
  // Prevenir múltiples clics
  if (processingOrder.value) {
    console.log('Order already being processed, ignoring duplicate request');
    return;
  }

  showMobileSummary.value = false;
  processingOrder.value = true;

  try {
    // Guard de cajero: la orden viaja con cajero_id desde cashierStore. Si la
    // sesión del cajero expiró (ventana de 12h) o no hay cajero autenticado, NO
    // cobramos: de lo contrario NetSuite recibe la venta sin vendedor (salesrep).
    // El modo admin (isAdminToken) opera legítimamente sin cajero y el backend
    // usa el sales rep por defecto de la tienda.
    if (!cashierStore.cashier?.empleado_id && !authStore.isAdminToken) {
      console.warn('⚠️ [POS] Sin cajero autenticado al cobrar — solicitando re-autenticación');
      processingOrder.value = false;
      showCashierReauth.value = true;
      return;
    }

    // Validación: Boleta >= S/700 requiere DNI/RUC (requisito SUNAT, no se puede
    // saltar). Antes se avisaba con un alert() y el cajero tenía que volver a
    // "Nueva Venta"; ahora se pide el documento sobre el carrito vivo.
    if (billingDocumentType.value === 'boleta' && total.value >= 700) {
      if (!selectedCustomer.value || !selectedCustomer.value.document_number) {
        processingOrder.value = false;
        requestCustomerDocument(
          'DNI',
          'Documento obligatorio',
          'Las boletas de S/ 700 o más exigen el DNI o RUC del cliente (norma SUNAT).'
        );
        return;
      }
    }

    // Validación: Factura siempre requiere RUC
    if (billingDocumentType.value === 'factura') {
      // Normalizar document_type: puede venir como 'ruc', 'RUC', '2', '6'
      const docType = selectedCustomer.value?.document_type?.toString().toLowerCase();
      const isRuc = docType === 'ruc' || docType === '2' || docType === '6';

      if (!selectedCustomer.value || !isRuc) {
        processingOrder.value = false;
        requestCustomerDocument(
          'RUC',
          'Falta el RUC',
          'Una factura se emite a nombre de una empresa: ingresa el RUC del cliente.'
        );
        return;
      }
    }

    // Pre-validación NetSuite: detectar inconsistencias antes de crear la orden
    if (selectedCustomer.value?.document_number) {
      const checkResult = await customersApi.netSuiteCheck(
        selectedCustomer.value.document_number,
        billingDocumentType.value
      );

      if (checkResult.success && checkResult.data?.issues?.length > 0) {
        const errorIssues = checkResult.data.issues.filter(i => i.severity === 'error');
        if (errorIssues.length > 0) {
          netsuiteCustomerIssue.value = {
            customer: checkResult.data.customer,
            issues: errorIssues,
            documentNumber: selectedCustomer.value.document_number,
          };
          showNetsuiteCustomerIssue.value = true;
          processingOrder.value = false;
          return;
        }
      }
    }

    // Debug: Ver qué contiene selectedCustomer antes de crear la orden
    console.log('🔍 [DEBUG] selectedCustomer.value:', selectedCustomer.value);
    console.log('🔍 [DEBUG] selectedCustomer.value?.email:', selectedCustomer.value?.email);
    console.log('🔍 [DEBUG] selectedCustomer.value?.correo:', selectedCustomer.value?.correo);
    console.log('🔍 [DEBUG] selectedCustomer.value?.phone:', selectedCustomer.value?.phone);
    console.log('🔍 [DEBUG] selectedCustomer.value?.telefono:', selectedCustomer.value?.telefono);
    console.log('🔍 [DEBUG] selectedCustomer.value?.document_type:', selectedCustomer.value?.document_type);
    console.log('🔍 [DEBUG] selectedCustomer.value?.document_number:', selectedCustomer.value?.document_number);

    // Preparar datos de la orden
    const orderData = {
      source: 'pos', // Identificar que la venta viene del POS
      pasarela_id: 98, // ID especial para ventas del POS
      tiendadireccion_id: shiftStore.activeShift?.tiendadireccion_id || null, // ID de la sucursal desde el turno activo
      cajero_id: cashierStore.cashier?.empleado_id || null, // ID del cajero (empleado local, no NetSuite)
      // Mismo mapeo que la cotizacion (incluye el domicilio fiscal en Facturas).
      customer: buildCustomerPayload(),
      document_type: billingDocumentType.value, // 'boleta' o 'factura'
      items: buildItemsPayload(),
      payments: payments.value.map(payment => ({
        method: payment.method,
        method_name: payment.methodName,
        amount: payment.amount,
        reference: payment.reference || null,
        // Cobro de Mercado Pago hecho en caja: el backend exige que figure
        // pagado y lo enlaza a la venta.
        ...(payment.mpChargeRef ? { mp_charge_ref: payment.mpChargeRef } : {})
        // authorization_number NO se envía al API legacy - causa error
      })),
      subtotal: subtotal.value,
      tax: tax.value,
      tax_rate: 0.18,
      // ICBPER (Ley 30884): ya incluido en `total`. Va explícito para el ticket y
      // la trazabilidad; el backend lo recalcula del catálogo, no confía en esto.
      icbper: icbper.value,
      total: total.value, // Total original (antes de redondeo)
      rounding_amount: cartStore.appliedRounding, // Redondeo aplicado (puede ser positivo o negativo)
      total_after_rounding: cartStore.totalWithRounding, // Total final después de redondeo
      currency: 'PEN',
      notes: '', // Campo para notas adicionales
      // Promociones V2: cupón ingresado por el cajero (el backend nativo lo valida y aplica).
      v2_coupon_codes: cartStore.couponCode ? [cartStore.couponCode] : [],
      // Referido elegido por el cajero. Se manda aunque la tienda haya apagado el
      // campo después de elegirlo: el servidor lo valida igual.
      referral_code: cartStore.referral?.code || null,
      // Entrega. En mostrador es { mode: 'mostrador' } y el backend no hace nada.
      // El costo de envío NO va acá: lo resuelve el servidor con el tarifario de la
      // tienda (PosShippingResolver). `shipping_cost_quoted` es solo lo que vio el
      // cajero en pantalla, para poder comparar si hubo diferencia.
      delivery: cartStore.buildDeliveryPayload(),
      payment_mode: cartStore.paymentMode,
      shipping_cost_quoted: cartStore.shippingCost
    };

    // 🔥 NUEVO: Enviar IDs específicos de bonificaciones a excluir (no todas)
    // Solo se envía si el usuario aceptó continuar sin algunas bonificaciones
    if (skipBonificationsForCurrentOrder.value && unavailableBonifications.value.length > 0) {
      // Extraer los IDs de las bonificaciones sin stock
      orderData.excluded_bonification_ids = unavailableBonifications.value.map(b => b.product_id);
      console.log('🔍 [POS] Excluding specific bonifications:', orderData.excluded_bonification_ids);
    }

    // 🔥 OPTIMIZATION DISABLED: inventory_numbers causes error in legacy API
    // The legacy API doesn't recognize this field and throws 'subtract_array()' error
    // TODO: Re-enable when migrating to new order creation endpoint (CI4)
    // if (validatedInventoryNumbers.value) {
    //   orderData.inventory_numbers = validatedInventoryNumbers.value;
    //   const invCount = Object.keys(validatedInventoryNumbers.value).length;
    //   console.log(`🚀 [OPTIMIZATION] Including ${invCount} inventory_numbers in order payload (skips re-validation)`);
    // }

    // Log del payload que se enviará
    console.log('📤 [POS] Enviando orden al API:', JSON.stringify(orderData, null, 2));

    // Crear la orden en el backend.
    // TEMPORAL (revert 4380535): se fuerza el proxy legacy para TODAS las tiendas.
    // El ruteo por `canNetsuite` quedaba stale en sesiones abiertas antes del deploy
    // (accessFlags vacío => canNetsuite=false), mandando tiendas NetSuite al endpoint
    // nativo y perdiendo ventas. Re-habilitar el nativo solo tras corregir el fallo de
    // /orders/native y garantizar que canNetsuite no quede stale (re-fetch de /pos/access).
    // NOTA: El backend valida stock con NetSuite si la tienda tiene la validación activa.
    const response = await ordersApi.createOrder(orderData);

    console.log('📥 [POS] Response from API:', response);
    console.log('📥 [POS] Response.error:', response.error);
    console.log('📥 [POS] Response.success:', response.success);
    console.log('📥 [POS] Response.message:', response.message);
    console.log('📥 [POS] Response.data:', response.data);
    console.log('📥 [POS] Response.data type:', typeof response.data);
    console.log('📥 [POS] Response.data keys:', Object.keys(response.data || {}));

    // El backend puede devolver dos formatos:
    // 1. {error: 0, message: '...', data: {...}} (formato estándar)
    // 2. {success: true, message: '...', data: {...}} (formato alternativo)
    const isSuccess = response.error === 0 || response.error === false || response.success === true;

    if (isSuccess) {
      console.log('Orden creada exitosamente:', response.data);

      // Datos de entrega para el ticket. Se capturan ACÁ porque resetSale() limpia
      // el carrito antes de imprimir. El costo y el estado de cobro se toman de la
      // respuesta del servidor —que recotizó— y no de lo que se mostró en pantalla.
      const deliveryInfo = cartStore.isHomeDelivery
        ? {
            mode: 'domicilio',
            address: cartStore.deliveryAddress ? { ...cartStore.deliveryAddress } : null,
            shippingCost: parseFloat(response.data?.delivery?.shipping_cost ?? cartStore.shippingCost),
            freeShipping: response.data?.delivery?.free_shipping ?? cartStore.isFreeShipping,
            paymentPending: response.data?.delivery?.payment_pending ?? cartStore.isCod
          }
        : { mode: 'mostrador', paymentPending: response.data?.payment_pending === true };
      if (response.data?.payment_mode === 'mp_link') {
        deliveryInfo.pendingLabel = 'PAGO CON LINK MERCADO PAGO';
      }

      // Si el servidor cobró una tarifa distinta a la cotizada, el cajero debe
      // enterarse antes de entregar el ticket al cliente.
      if (deliveryInfo.mode === 'domicilio') {
        const cotizado = Math.round(cartStore.shippingCost * 100) / 100;
        const cobrado = Math.round(deliveryInfo.shippingCost * 100) / 100;
        if (Math.abs(cotizado - cobrado) > 0.009) {
          alert(
            `⚠️ El costo de envío cambió al registrar la venta.\n\n` +
            `Cotizado: ${formatCurrency(cotizado)}\n` +
            `Cobrado: ${formatCurrency(cobrado)}\n\n` +
            `El ticket muestra el monto correcto.`
          );
        }
      }

      // El backend legacy ya actualiza el stock automáticamente
      // No necesitamos hacerlo manualmente desde el frontend

      // Registrar movimientos de caja (solo si el backend no lo hizo)
      const backendRegisteredMovements = response.data?.cash_movements_registered === true;

      if (shiftStore.hasActiveShift && !backendRegisteredMovements) {
        const shiftId = shiftStore.activeShift.id;
        const saleReference = `VENTA-${response.data.order_id || response.data.id || Date.now()}`;
        const customerName = selectedCustomer.value?.name || 'Cliente General';

        console.log('💰 [POS] Backend did not register cash movements, registering from frontend...');

        for (const payment of payments.value) {
          try {
            await cashMovementsApi.registerSale(
              shiftId,
              payment.method,
              payment.amount,
              saleReference,
              customerName
            );
            console.log(`✅ [POS] Movement registered: ${payment.method} - S/ ${payment.amount}`);
          } catch (movementError) {
            console.error('❌ [POS] Error registering movement:', movementError);
          }
        }
      } else if (backendRegisteredMovements) {
        console.log('✅ [POS] Cash movements already registered by backend, skipping frontend registration');
      }

      // Actualizar turno activo para reflejar los nuevos totales
      if (shiftStore.hasActiveShift) {
        try {
          await shiftStore.fetchActiveShift();
        } catch (shiftError) {
          console.error('Error updating shift data:', shiftError);
        }
      }

      // Si esta venta estaba guardada, eliminarla de las ventas guardadas
      if (currentSaleId.value) {
        savedSalesStore.deleteSavedSale(currentSaleId.value);
      }

      // Guardar datos de la orden para facturación
      // Intentar extraer el ID de diferentes posibles ubicaciones en la respuesta
      const orderId = response.data?.order_id
                   || response.data?.id
                   || response.data?.tiendaventa_id
                   || response.order_id
                   || response.id;

      const orderNumber = response.data?.order_number
                       || response.data?.order_code
                       || response.data?.tiendaventa_codigoreferencia
                       || response.order_number
                       || response.order_code;

      console.log('🔍 [POS] Extracted orderId:', orderId);
      console.log('🔍 [POS] Extracted orderNumber:', orderNumber);

      // Venta registrada impaga para cobrar con link de Mercado Pago: se genera
      // el link de ESTA venta y se abre el modal para mandarlo por WhatsApp.
      if (response.data?.payment_mode === 'mp_link' && orderId) {
        await openMpLinkForOrder(orderId, response.data?.totals?.total, selectedCustomer.value);
      }

      // Si esta venta proviene de una cotización, sellar la conversión
      // (cotización → venta). No bloqueante: un fallo aquí no afecta la venta.
      if (activeCotizacionId.value && orderId) {
        try {
          await cotizacionesApi.convert(activeCotizacionId.value, parseInt(orderId, 10));
          console.log('✅ [POS] Cotización convertida:', activeCotizacionId.value, '→ venta', orderId);
        } catch (convErr) {
          console.error('⚠️ [POS] No se pudo sellar la conversión de la cotización:', convErr);
        } finally {
          activeCotizacionId.value = null;
        }
      }

      const orderInfo = {
        order_id: orderId ? parseInt(orderId, 10) : null,
        order_code: orderNumber || (orderId ? `VENTA-${orderId}` : `VENTA-${Date.now()}`),
        total: total.value,
        customer: selectedCustomer.value
      };

      console.log('📦 [POS] Order info prepared:', orderInfo);

      // Si tenemos order_id, obtener datos completos del backend
      // Si no, usar datos locales (fallback)
      if (orderId) {
        try {
          console.log('🔍 [POS] Fetching complete order data from backend...');
          const orderDetails = await ordersApi.getOrder(orderId);
          console.log('✅ [POS] Order details received:', orderDetails);
          console.log('🔍 [POS] orderDetails.subtotal:', orderDetails.subtotal);
          console.log('🔍 [POS] orderDetails.tax:', orderDetails.tax);
          console.log('🔍 [POS] orderDetails.tiendaventa_totalpagar:', orderDetails.tiendaventa_totalpagar);
          console.log('🔍 [POS] orderDetails.total_amount:', orderDetails.total_amount);
          console.log('🔍 [POS] orderDetails.payments:', orderDetails.payments);
          if (orderDetails.payments && orderDetails.payments.length > 0) {
            console.log('🔍 [POS] First payment:', orderDetails.payments[0]);
          }
          console.log('🔍 [POS] orderDetails.products:', orderDetails.products);
          console.log('🔍 [POS] orderDetails.order_items:', orderDetails.order_items);
          if (orderDetails.order_items && orderDetails.order_items.length > 0) {
            console.log('🔍 [POS] First item:', orderDetails.order_items[0]);
          }

          // Mapear los datos del backend al formato que espera el modal
        completedSaleSnapshot.value = {
          orderId: parseInt(orderDetails.tiendaventa_id || orderId),
          orderNumber: orderDetails.tiendaventa_codigoreferencia || orderNumber,
          customer: {
            name: `${orderDetails.tiendaventa_nombres || ''} ${orderDetails.tiendaventa_apellidos || ''}`.trim() || 'Cliente General',
            email: orderDetails.tiendaventa_correoelectronico || '',
            phone: orderDetails.tiendaventa_telefono || '',
            document_number: orderDetails.customer?.document_number || '',
            document_type: orderDetails.customer?.document_type || 'dni'
          },
          items: (orderDetails.products || orderDetails.order_items || []).map(item => ({
            id: item.id,
            nombre: item.name || item.product_name || item.tittle || 'Producto',
            quantity: item.quantity || item.cantidad || 1,
            precio: parseFloat(item.price || item.precio || 0),
            precio_original: item.original_price ? parseFloat(item.original_price) : null,
            discount_percent: item.discount_percent || null,
            // El ticket desglosa GRAVADAS/EXONERADAS/INAFECTAS con este campo; sin
            // él todo caía a gravado en la reimpresión.
            tax_affectation: item.tax_affectation || 1,
            total: parseFloat(item.total || 0)
          })),
          // Usar pagos locales en lugar de los del backend (que pueden venir como 'unknown')
          payments: payments.value.map(payment => ({
            method: payment.method,
            methodName: payment.methodName,
            amount: payment.amount,
            reference: payment.reference || '',
            authorization_number: payment.authorization_number || null
          })),
          subtotal: parseFloat(orderDetails.subtotal || 0),
          tax: parseFloat(orderDetails.tax || 0),
          // ICBPER (Ley 30884): el backend lo devuelve aparte de subtotal/tax.
          icbper: parseFloat(orderDetails.icbper || 0),
          total: parseFloat(orderDetails.tiendaventa_totalpagar || orderDetails.total || 0),
          roundingAmount: cartStore.appliedRounding, // Redondeo aplicado desde el cart store
          totalAfterRounding: cartStore.totalWithRounding, // Total después del redondeo
          documentType: billingDocumentType.value,
          createdAt: orderDetails.tiendaventa_fecha || new Date().toISOString(),
          // El cajero de la sesión manda sobre authStore: si no hay cajero_nombre
          // del backend, caer al dueño de la tienda ponía SU nombre en el ticket
          // de una venta hecha por un cajero.
          cajero: orderDetails.cajero_nombre || cashierStore.cashierName || authStore.user?.name || '',
          // Información del comprobante electrónico (si está facturado)
          billingDocument: orderDetails.billing_info?.['e-billing'] ? {
            serie: orderDetails.billing_info['e-billing'].serie,
            correlative: orderDetails.billing_info['e-billing'].correlative,
            status: orderDetails.billing_info['e-billing'].status,
            billingDate: orderDetails.billing_info['e-billing'].billing_date,
            files: {
              pdf: orderDetails.billing_info['e-billing'].url_pdf,
              xml: orderDetails.billing_info['e-billing'].url_xml
            }
          } : null,
          delivery: deliveryInfo,
          _rawData: orderDetails // Guardar datos originales por si se necesitan
        };

        console.log('📸 [POS] Sale data fetched and mapped:', completedSaleSnapshot.value);
        if (completedSaleSnapshot.value.billingDocument) {
          console.log('📄 [POS] Billing document found:', completedSaleSnapshot.value.billingDocument);
        }

        // Limpiar carrito ANTES de mostrar ticket para evitar re-envíos
        resetSale();

        // Mostrar el ticket
        showTicket.value = true;

        console.log('✅ [POS] Sale completed successfully. Billing document was emitted by legacy API.');
        } catch (fetchError) {
          console.error('❌ [POS] Error fetching order details:', fetchError);
          // Limpiar carrito incluso si falla getOrder — la venta YA se creó
          resetSale();
          alert('La venta se completó exitosamente, pero no se pudieron obtener todos los detalles.\n\nPuede consultar la venta en el módulo de Ventas.');
        }
      } else {
        // No hay order_id - usar datos locales como fallback
        console.warn('⚠️ [POS] No order_id received, using local data for ticket');
        completedSaleSnapshot.value = {
          orderId: null,
          orderNumber: orderNumber || `VENTA-${Date.now()}`,
          customer: selectedCustomer.value ? { ...selectedCustomer.value } : null,
          items: [
            ...cartItems.value.map(item => ({ ...item, ...linePrice(item) })),
            // Regalos a S/ 0 (en el camino normal vienen en el detalle de la orden).
            ...bonificationItems.value.map(gift => ({
              id: `bonif-${gift.producto_id}`,
              nombre: gift.titulo,
              sku: gift.sku,
              quantity: gift.cantidad,
              precio: 0,
              precio_original: null,
            })),
          ],
          payments: payments.value.map(payment => ({ ...payment })),
          subtotal: subtotal.value,
          tax: tax.value,
          icbper: icbper.value,
          total: total.value,
          roundingAmount: cartStore.appliedRounding, // Redondeo aplicado desde el cart store
          totalAfterRounding: cartStore.totalWithRounding, // Total después del redondeo
          documentType: billingDocumentType.value,
          createdAt: new Date().toISOString(),
          cajero: cashierStore.cashierName || authStore.user?.name || '',
          delivery: deliveryInfo,
        };

        // Limpiar carrito ANTES de mostrar ticket
        resetSale();

        showTicket.value = true;
        console.log('✅ [POS] Sale completed successfully with local data.');
      }
    } else {
      // Si error no es 0, es un error del backend
      const errorMsg = response.message || response.error_message || 'Error al crear la orden';
      const errorDetails = response.messages?.mensaje || response.details || '';
      throw new Error(errorMsg + (errorDetails ? `\n\n${errorDetails}` : ''));
    }
  } catch (error) {
    console.error('Error al procesar el pago:', error);
    console.error('Error response:', error.response);
    console.error('Error response data:', error.response?.data);

    // Detectar error de stock insuficiente en NetSuite
    const errorData = error.response?.data;
    const unavailableItems = errorData?.unavailable_items || errorData?.messages?.unavailable_items;

    if (unavailableItems && Array.isArray(unavailableItems)) {
      // Mostrar modal especializado para errores de stock
      console.log('🚨 [POS] Stock validation failed:', unavailableItems);
      // Enriquecer con nombre del producto desde el carrito
      stockValidationErrors.value = unavailableItems.map(item => {
        const cartItem = cartItems.value.find(ci => ci.id === item.product_id || ci.sku === item.sku);
        // Priorizar nombre del carrito, luego backend, luego fallback
        const productName = cartItem?.nombre || item.product_name || 'Producto desconocido';
        return {
          ...item,
          product_name: productName
        };
      });
      showStockValidationError.value = true;
    } else {
      // Error genérico
      const errorMessage = error.response?.data?.message || error.message || 'Error al procesar la venta';
      const errorDetails = error.response?.data?.errors || error.response?.data?.data || '';
      const fullMessage = errorDetails ? `${errorMessage}\n\nDetalles: ${JSON.stringify(errorDetails)}` : errorMessage;
      alert(`Error: ${fullMessage}\n\nPor favor, intente nuevamente.`);
    }
  } finally {
    // En caso de error, desbloquear para que el cajero pueda reintentar.
    // En caso de éxito, resetSale() ya se encargó de esto.
    if (processingOrder.value) {
      processingOrder.value = false;
    }
  }
};

const cancelSale = () => {
  if (confirm('¿Está seguro de cancelar la venta?')) {
    showMobileSummary.value = false;
    resetSale();
  }
};

const resetSale = (orderData = null) => {
  // Desbloquear el botón de cobrar al limpiar la venta
  processingOrder.value = false;
  showMobileSummary.value = false;

  // If we have order data, store it for billing and show billing modal
  if (orderData && orderData.order_id) {
    completedOrder.value = orderData;
    // Show billing modal after a short delay
    setTimeout(() => {
      showBillingModal.value = true;
    }, 300);
  }

  cartStore.reset();
  searchQuery.value = '';
  searchResults.value = [];
  saleHasUnsavedChanges.value = false;
  // El tipo de comprobante lo resetea cartStore.reset() (fuente única)
  activeCotizacionId.value = null; // Ya no hay cotización de origen para esta venta

  // 🔥 OPTIMIZATION: Clear validated inventory numbers and stock validation flag
  validatedInventoryNumbers.value = null;
  stockValidatedForCurrentCart.value = false;

  // 🔥 NUEVO: Resetear flag de bonificaciones
  skipBonificationsForCurrentOrder.value = false;
};

const handleBillingSuccess = (billingData) => {
  console.log('Comprobante emitido:', billingData);
  // You could show a notification here
  alert('Comprobante emitido exitosamente');
};

const handleBillingError = (error) => {
  console.error('Error al emitir comprobante:', error);
  // You could show an error notification here
  alert('Error al emitir comprobante: ' + error);
};

const fetchCustomers = async () => {
  try {
    const response = await mockCustomersApi.getCustomers();
    customers.value = response.data;
  } catch (error) {
    console.error('Error fetching customers:', error);
  }
};

// Search methods
const BARCODE_PATTERN = /^\d{8,14}$/;
// Pausa sin teclas que da por terminado un código sin Enter. Una pistola manda
// cada dígito a pocos ms del anterior; una persona que lo tipea, mucho más lento.
const BARCODE_IDLE_MS = 400;

const searchProducts = () => {
  if (searchDebounce) {
    clearTimeout(searchDebounce);
    searchDebounce = null;
  }

  if (!barcode.value) {
    searchResults.value = [];
    highlightedIndex.value = -1;
    searchLoading.value = false;
    searchAttempted.value = false;
    return;
  }

  // Barcode: NO se busca en cada tecla. La pistola "teclea" el código dígito a
  // dígito y el patrón ya coincide en el 8.º: buscar ahí mandaba un código
  // cortado (`77501060` de `7750106003377`) y vaciaba el campo, así que el resto
  // de los dígitos caía suelto. Se espera al Enter de la pistola (onSearchEnter)
  // o, si no manda sufijo, a una pausa sin teclas.
  if (BARCODE_PATTERN.test(barcode.value)) {
    searchResults.value = [];
    highlightedIndex.value = -1;
    searchLoading.value = false;
    searchAttempted.value = false;
    searchDebounce = setTimeout(() => {
      searchDebounce = null;
      handleBarcodeInput();
    }, BARCODE_IDLE_MS);
    return;
  }

  const query = barcode.value;
  searchLoading.value = true;
  searchAttempted.value = false;
  searchDebounce = setTimeout(async () => {
    try {
      const response = await productsApi.getProducts({
        search: query,
        limit: 20
      });

      if (barcode.value !== query) return; // input cambió mientras esperábamos

      if (response.success) {
        searchResults.value = response.data.map(item => ({
          id: item.id,
          sku: item.sku ? String(item.sku) : '',
          nombre: item.name,
          precio: item.price,
          stock: item.stock,
          unlimited_stock: item.unlimited_stock,
          categoria: item.category?.name || 'Sin categoría',
          barcode: item.barcode || null,
          has_variants: item.has_variants === true,
          sold_by_weight: item.sold_by_weight === true,
          sale_unit: item.sale_unit || null,
          tax_affectation: item.tax_affectation || 1,
          // Bolsa plástica afecta a ICBPER (Ley 30884)
          icbper: item.icbper === true,
          images: item.images || []
        }));
        highlightedIndex.value = -1;
        searchSource.value = response.meta?.source || null;
      }
    } catch (error) {
      console.error('Error searching products:', error);
      searchResults.value = [];
      highlightedIndex.value = -1;
    } finally {
      if (barcode.value === query) {
        searchLoading.value = false;
        searchAttempted.value = true;
      }
    }
  }, 250);
};

const scrollHighlightedIntoView = () => {
  nextTick(() => {
    const el = resultsList.value?.children?.[highlightedIndex.value];
    el?.scrollIntoView({ block: 'nearest' });
  });
};

const onSearchKeydown = (e) => {
  if (!searchResults.value.length) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    highlightedIndex.value = (highlightedIndex.value + 1) % searchResults.value.length;
    scrollHighlightedIntoView();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    highlightedIndex.value = highlightedIndex.value <= 0
      ? searchResults.value.length - 1
      : highlightedIndex.value - 1;
    scrollHighlightedIntoView();
  } else if (e.key === 'Escape') {
    searchResults.value = [];
    highlightedIndex.value = -1;
  }
};

const onSearchEnter = (e) => {
  // El Enter adelanta la búsqueda que searchProducts dejó programada: si no se
  // cancela, el temporizador la repetiría con el campo ya vacío.
  if (searchDebounce) {
    clearTimeout(searchDebounce);
    searchDebounce = null;
  }

  if (highlightedIndex.value >= 0 && searchResults.value[highlightedIndex.value]) {
    e.preventDefault();
    selectProduct(searchResults.value[highlightedIndex.value]);
  } else {
    handleBarcodeInput();
  }
};

const selectProduct = (product) => {
  // Asegurarse de que el SKU sea un string
  const safeProduct = {
    ...product,
    sku: product.sku ? String(product.sku) : ''
  };

  if (safeProduct.unlimited_stock || safeProduct.stock > 0) {
    addToCart(safeProduct);
    searchResults.value = [];
    highlightedIndex.value = -1;
    barcode.value = '';
    closeProductModal();
  } else {
    showToast('warning', 'Este producto está agotado');
  }
};

const showProductList = async () => {
  try {
    // Cargar categorías y marcas desde sus propios endpoints (una sola vez si ya
    // están cargadas), no derivadas de los 50 productos del listado.
    const [catRes, brandList] = await Promise.all([
      categories.value.length ? Promise.resolve(null) : inventoryApi.getCategories(),
      brands.value.length ? Promise.resolve(null) : catalogApi.getBrands()
    ]);

    if (catRes && catRes.success) {
      categories.value = catRes.data;
    }
    if (Array.isArray(brandList)) {
      brands.value = brandList
        .filter(b => Number(b.tiendamarca_id) > 0)
        .map(b => ({ id: b.tiendamarca_id, name: b.tiendamarca_nombre }));
    }

    // Cargar el primer set de productos (sin filtros) vía la búsqueda por API.
    await searchProductList({ immediate: true });

    showProductModal.value = true;
  } catch (error) {
    console.error('Error loading product list:', error);
    showToast('error', 'Error al cargar la lista de productos');
  }
};

// Helper para mapear productos al formato del POS
const mapProductsToFormat = (products) => {
  return products.map(item => ({
    id: item.id,
    sku: item.sku ? String(item.sku) : '',
    nombre: item.name,
    precio: item.price,
    precio_original: item.original_price,
    promocion: item.promotion,
    stock: item.stock,
    unlimited_stock: item.unlimited_stock,
    categoria: item.category?.name || 'Sin categoría',
    has_variants: item.has_variants === true,
    sold_by_weight: item.sold_by_weight === true,
    sale_unit: item.sale_unit || null,
    tax_affectation: item.tax_affectation || 1,
    // Bolsa plástica afecta a ICBPER (Ley 30884)
    icbper: item.icbper === true,
    images: item.images || []
  }));
};

const closeProductModal = () => {
  showProductModal.value = false;
  productSearchQuery.value = '';
  productCategoryFilter.value = '';
  productBrandFilter.value = '';
};

// Búsqueda en modal de catálogo: filtra por texto + categoría + marca vía API.
let searchTimeout = null;
const fetchProductList = async () => {
  try {
    const params = {
      limit: 50
    };

    // Si hay texto de búsqueda (min 2 caracteres), buscar por API
    if (productSearchQuery.value && productSearchQuery.value.trim().length >= 2) {
      params.search = productSearchQuery.value.trim();
    }
    if (productCategoryFilter.value) {
      params.category_id = productCategoryFilter.value;
    }
    if (productBrandFilter.value) {
      params.brand_id = productBrandFilter.value;
    }

    const productsResponse = await productsApi.getProducts(params);

    if (productsResponse.success) {
      allProducts.value = mapProductsToFormat(productsResponse.data);
    }
  } catch (error) {
    console.error('Error searching products:', error);
  }
};

// El input de texto usa debounce; los selects de categoría/marca disparan
// la búsqueda de inmediato ({ immediate: true }).
const searchProductList = async ({ immediate = false } = {}) => {
  if (searchTimeout) {
    clearTimeout(searchTimeout);
    searchTimeout = null;
  }
  if (immediate) {
    await fetchProductList();
    return;
  }
  searchTimeout = setTimeout(fetchProductList, 300);
};

// Click outside to close search results
const handleClickOutside = (event) => {
  if (!event.target.closest('.search-container')) {
    searchResults.value = [];
  }
};

const handleCustomerSelect = (customer) => {
  console.log('🎯 POS: Customer selected:', customer);
  console.log('🎯 POS: Customer name:', customer?.name);
  selectedCustomer.value = customer;
  console.log('🎯 POS: selectedCustomer updated:', selectedCustomer.value);
};

// Lifecycle hooks
onMounted(async () => {
  fetchCustomers();

  // Retomar una cotización si se llegó con ?cotizacion=<id> (desde el listado).
  const cotizacionId = route.query.cotizacion;
  if (cotizacionId) {
    await loadCotizacion(cotizacionId);
  }

  // Esperar a que el DOM se actualice y luego intentar hacer focus
  await nextTick();
  if (barcodeInput.value) {
    barcodeInput.value.focus();
  }

  document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
});

// Watcher para guardar automáticamente la venta cuando cambia el carrito o los pagos
watch([cartItems, payments, selectedCustomer], () => {
  // Solo guardar si hay productos en el carrito
  if (cartItems.value.length > 0) {
    autoSaveSale();
    // Marcar que hay cambios guardados automáticamente
    saleHasUnsavedChanges.value = false;
  }
}, { deep: true });

// Función para guardar automáticamente la venta
const autoSaveSale = () => {
  // No guardar si no hay productos en el carrito
  if (!cartItems.value.length) return;

  const saleData = {
    customer: selectedCustomer.value,
    items: [...cartItems.value],
    subtotal: subtotal.value,
    tax: tax.value,
    total: total.value,
    payments: [...payments.value],
    // Sin esto, retomar una venta en espera de factura la devolvía como boleta.
    documentType: documentType.value,
    // Metadato: cajero que inició/editó la venta guardada. La atribución del
    // salesrep en NetSuite usa el cajero que COMPLETA el cobro (cashierStore en
    // vivo), no este; se guarda como referencia y para diagnóstico.
    cajero_id: cashierStore.cashier?.empleado_id || null,
    // Entrega: sin esto, guardar un pedido a domicilio y retomarlo lo convertía
    // en venta de mostrador sin avisar. La tarifa se recotiza al retomar.
    deliveryMode: cartStore.deliveryMode,
    deliveryAddress: cartStore.deliveryAddress ? { ...cartStore.deliveryAddress } : null,
    shippingQuote: cartStore.shippingQuote ? { ...cartStore.shippingQuote } : null,
    referral: cartStore.referral ? { ...cartStore.referral } : null,
  };

  // Si ya existe un ID para esta venta, actualizar en lugar de crear una nueva
  if (currentSaleId.value) {
    savedSalesStore.updateSale(currentSaleId.value, saleData);
  } else {
    // Guardar la venta y obtener el nuevo ID
    const saleId = savedSalesStore.saveSale(saleData);
    currentSaleId.value = saleId;
  }
};

// Watcher para showPaymentModal
watch(showPaymentModal, (newValue) => {
  if (!newValue) {
    // No reseteamos la venta automáticamente
    // La venta solo debe resetearse cuando el usuario explícitamente finaliza la venta
    // con el botón "Completar venta"
  }
});

// Watcher para showTicket - limpiar snapshot cuando se cierra el ticket
watch(showTicket, (newValue) => {
  if (!newValue && completedSaleSnapshot.value) {
    console.log('🧹 [POS] Cleaning up sale snapshot after ticket closed');
    completedSaleSnapshot.value = null;
  }
});

const removePayment = (index) => {
  // SIEMPRE requiere PIN de supervisor
  pendingAction.value = { type: 'remove_payment', data: { index } };
  showSupervisorAuth.value = true;
};

// Handler para cuando el supervisor autoriza
const onSupervisorAuthorized = (authData) => {
  const { type, data } = pendingAction.value;

  console.log('✅ [POS] Supervisor authorized:', {
    action: type,
    authData,
    pendingData: data
  });

  try {
    switch (type) {
      case 'add_item_blocked':
        // Agregar producto con autorización de cajero
        console.log('➕ [POS] Adding item with authorization');
        cartStore.addItem(data, authData);
        break;

      case 'increment_quantity':
        console.log('⬆️ [POS] Incrementing quantity with authorization');
        cartStore.incrementQuantity(data.lineId ?? data.id, authData);
        break;

      case 'decrement_quantity':
        console.log('⬇️ [POS] Decrementing quantity with authorization');
        cartStore.decrementQuantity(data.lineId ?? data.id, authData);
        break;

      case 'update_quantity':
        console.log('✏️ [POS] Updating quantity with authorization');
        cartStore.updateItemQuantity(data.item.lineId ?? data.item.id, data.newQuantity, authData);
        break;

      case 'edit_weight':
        // Editar el peso de una línea con el carrito bloqueado: abrir el modal con
        // la autorización capturada; el update se aplica al confirmar el peso.
        console.log('⚖️ [POS] Editing weight with authorization');
        openWeightEditor(data, authData);
        break;

      case 'remove_item':
        // Quitar producto requiere supervisor
        console.log('🗑️ [POS] Removing item with supervisor authorization');
        cartStore.removeItem(data.lineId ?? data.id, authData);
        break;

      case 'remove_payment':
        // Quitar pago requiere supervisor
        console.log('💳 [POS] Removing payment with supervisor authorization');
        cartStore.removePayment(data.index, authData);
        break;

      default:
        console.warn('⚠️ [POS] Unhandled action:', type);
    }

    // Limpiar acción pendiente
    pendingAction.value = { type: null, data: null };
  } catch (error) {
    console.error('❌ [POS] Error executing authorized action:', error);
    alert(error.message);
  }
};

// Handler para cuando se cancela la autorización
const onSupervisorCancelled = () => {
  pendingAction.value = { type: null, data: null };
};

const getPaymentMethodName = (method) => {
  const methods = {
    'efectivo': 'Efectivo',
    'tarjeta': 'Tarjeta de crédito/débito',
    'qr': 'Pago con QR',
    'mercadopago': 'Mercado Pago',
    'credito': 'Crédito',
    'giftcard': 'Gift Card',
    'puntos': 'Puntos'
  };

  return methods[method] || '';
};
</script>

<template>
  <div class="h-[calc(100dvh-4rem)] flex flex-col">
    <!-- Main Content -->
    <div class="flex-1 flex flex-col md:flex-row overflow-hidden">
      <!-- Left Panel - Cart -->
      <div class="w-full md:w-2/3 bg-white flex flex-col overflow-hidden">
        <!-- Header -->
        <header class="bg-white shadow px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0 flex justify-between items-center gap-2">
          <h1 class="text-lg sm:text-2xl font-bold text-gray-900">Ventas</h1>
          <!-- Mobile action buttons (icons only) -->
          <div class="flex md:hidden items-center gap-1">
            <button @click="newSale" class="p-2 text-green-600 hover:bg-green-50 rounded-md" title="Nueva venta" aria-label="Nueva venta">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </button>
            <button @click="saveSaleForLater" :disabled="!cartItems.length" class="p-2 text-primary-600 hover:bg-primary-50 rounded-md disabled:opacity-40 disabled:hover:bg-transparent" title="Poner en espera" aria-label="Poner en espera">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2v8" />
                <path d="m16 6-4 4-4-4" />
                <rect width="20" height="8" x="2" y="14" rx="2" />
                <path d="M6 18h.01" />
                <path d="M10 18h.01" />
              </svg>
            </button>
            <button @click="saveAsQuote" :disabled="!cartItems.length || savingQuote" class="p-2 text-teal-600 hover:bg-teal-50 rounded-md disabled:opacity-40 disabled:hover:bg-transparent" title="Guardar como cotización" aria-label="Guardar como cotización">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="13" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
            </button>
            <button v-if="canPaymentLinks" @click="cobrarConLink" :disabled="!cartItems.length || creatingPaymentLink" class="p-2 text-green-600 hover:bg-green-50 rounded-md disabled:opacity-40 disabled:hover:bg-transparent" title="Cobrar por WhatsApp" aria-label="Cobrar por WhatsApp">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </button>
            <button @click="showSavedSalesModal = true" class="relative p-2 text-primary-600 hover:bg-primary-50 rounded-md" title="Ventas en espera" aria-label="Ventas en espera">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
              <span v-if="heldSalesCount" class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-primary-600 text-white text-[10px] font-bold">
                {{ heldSalesCount }}
              </span>
            </button>
          </div>
        </header>

        <!-- Content -->
        <div class="flex-1 overflow-auto p-4 sm:p-6 pb-24 md:pb-6">
          <!-- Barcode Scanner -->
          <div class="mb-6 search-container relative">
            <div class="flex gap-2">
              <div class="flex-grow relative">
                <input ref="barcodeInput" v-model="barcode" type="text"
                  placeholder="Escanear código de barras o buscar producto..."
                  class="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                  @keydown="onSearchKeydown"
                  @keydown.enter="onSearchEnter"
                  @input="searchProducts">

                <!-- Indicador fallback MySQL -->
                <div v-if="searchSource === 'mysql'"
                  class="absolute -bottom-5 left-0 text-[11px] text-amber-600 flex items-center gap-1">
                  <svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4a2 2 0 00-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                  </svg>
                  Búsqueda limitada
                </div>

                <!-- Search Results Dropdown -->
                <div v-if="barcode && (searchResults.length > 0 || searchLoading || searchAttempted)"
                  class="absolute z-10 mt-1 w-full bg-white shadow-lg rounded-lg max-h-80 overflow-auto border border-gray-200">
                  <!-- Loading -->
                  <div v-if="searchLoading && searchResults.length === 0" class="p-4 flex items-center justify-center text-gray-500 text-sm">
                    <svg class="animate-spin h-4 w-4 mr-2 text-primary-500" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                    Buscando...
                  </div>

                  <!-- Empty state -->
                  <div v-else-if="searchAttempted && searchResults.length === 0" class="p-4 text-center text-gray-500 text-sm">
                    <svg class="h-8 w-8 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    No se encontraron productos
                  </div>

                  <!-- Results -->
                  <ul v-else ref="resultsList">
                    <li v-for="(product, idx) in searchResults" :key="product.id"
                      :class="['p-2 cursor-pointer flex gap-3 items-center', idx === highlightedIndex ? 'bg-primary-50' : 'hover:bg-gray-100']"
                      @click="selectProduct(product)"
                      @mouseenter="highlightedIndex = idx">
                      <!-- Thumbnail -->
                      <div class="flex-shrink-0 w-10 h-10 rounded bg-gray-100 overflow-hidden flex items-center justify-center">
                        <img v-if="product.images && product.images[0]?.thumbnail"
                          :src="cdnThumb(product.images[0].thumbnail)"
                          :alt="product.nombre"
                          class="w-full h-full object-cover"
                          loading="lazy"
                          @error="$event.target.style.display='none'">
                        <svg v-else class="h-5 w-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>

                      <!-- Info -->
                      <div class="flex-grow min-w-0">
                        <div class="flex justify-between items-start gap-2">
                          <span class="font-medium text-gray-900 truncate">{{ product.nombre }}</span>
                          <span class="text-gray-700 flex-shrink-0">
                            {{ formatCurrency(product.precio) }}<span v-if="product.sold_by_weight" class="text-xs text-gray-400"> / {{ product.sale_unit || 'kg' }}</span>
                          </span>
                        </div>
                        <div class="text-xs text-gray-500 flex items-center gap-2 mt-0.5 flex-wrap">
                          <span v-if="product.sku">SKU: {{ product.sku }}</span>
                          <span v-if="product.barcode">· {{ product.barcode }}</span>
                          <span v-if="product.categoria && product.categoria !== 'Sin categoría'"
                            class="px-1.5 py-0.5 bg-gray-100 rounded text-gray-600">
                            {{ product.categoria }}
                          </span>
                          <!-- Stock badge con color -->
                          <span v-if="product.unlimited_stock"
                            class="px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded font-medium">
                            ∞ Ilimitado
                          </span>
                          <span v-else-if="product.stock === 0"
                            class="px-1.5 py-0.5 bg-red-100 text-red-700 rounded font-medium">
                            Agotado
                          </span>
                          <span v-else-if="product.stock <= 5"
                            class="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded font-medium">
                            Stock: {{ product.stock }}
                          </span>
                          <span v-else
                            class="px-1.5 py-0.5 bg-green-100 text-green-700 rounded font-medium">
                            Stock: {{ product.stock }}
                          </span>
                        </div>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>

              <button @click="openBarcodeScanner" class="bg-green-500 text-white p-2 rounded-lg hover:bg-green-600 flex items-center justify-center" title="Escanear con cámara">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/>
                  <circle cx="12" cy="13" r="3"/>
                </svg>
              </button>
              <button @click="showProductList" class="bg-primary-500 text-white p-2 rounded-lg hover:bg-primary-600 flex items-center justify-center" title="Buscar en catálogo">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </button>
            </div>
          </div>

          <!-- Cart Items: desktop table -->
          <div class="hidden md:block overflow-x-auto">
            <table class="min-w-full divide-y divide-gray-200">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Precio</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Acciones</th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-gray-200">
                <tr v-for="item in cartItems" :key="item.lineId ?? item.id">
                  <td class="px-6 py-4 whitespace-nowrap">
                    <div class="text-sm font-medium text-gray-900">{{ item.nombre }}</div>
                    <div v-if="item.variant_name" class="text-xs text-primary-600 font-medium">{{ item.variant_name }}</div>
                    <div class="text-sm text-gray-500">SKU: {{ item.sku }}</div>
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm">
                    <div v-if="linePrice(item).precio_original" class="flex flex-col gap-0.5">
                      <span class="text-gray-400 line-through text-xs">{{ formatCurrency(linePrice(item).precio_original) }}</span>
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-green-600">{{ formatCurrency(linePrice(item).precio) }}</span>
                        <span v-if="linePrice(item).promocion" class="text-xs font-semibold bg-red-500 text-white px-1.5 py-0.5 rounded">
                          {{ linePrice(item).promocion.value }}
                        </span>
                      </div>
                    </div>
                    <span v-else class="text-gray-500">{{ formatCurrency(item.precio) }}</span>
                    <span v-if="item.sold_by_weight" class="block text-xs text-gray-400">/ {{ item.sale_unit || 'kg' }}</span>
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap">
                    <button
                      v-if="item.sold_by_weight"
                      type="button"
                      class="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-gray-300 text-sm font-medium text-gray-900 hover:border-primary-500 hover:text-primary-600"
                      @click="handleEditWeight(item)"
                    >
                      {{ formatWeight(item.quantity) }} {{ item.sale_unit || 'kg' }}
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                    </button>
                    <QuantityStepperInput
                      v-else
                      v-model="item.quantity"
                      :min="1"
                      :max="item.unlimited_stock ? 9999 : item.stock"
                      :disabled="false"
                      :confirm-on-zero="true"
                      @update:modelValue="(newQuantity) => updateQuantity(item, newQuantity)"
                      @confirm-remove="handleConfirmRemove(item)"
                    />
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {{ formatCurrency(calculateSubtotal(item)) }}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button @click="removeItem(item)" class="text-red-600 hover:text-red-900">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18"></path>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                    </button>
                  </td>
                </tr>
                <tr v-if="cartItems.length === 0">
                  <td colspan="5" class="px-6 py-8 text-center text-gray-500">
                    No hay productos en el carrito
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Cart Items: mobile cards -->
          <div class="md:hidden space-y-2">
            <div v-for="item in cartItems" :key="item.lineId ?? item.id" class="bg-white rounded-lg border border-gray-200 p-3">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <div class="text-sm font-medium text-gray-900 truncate">{{ item.nombre }}</div>
                  <div v-if="item.variant_name" class="text-xs text-primary-600 font-medium truncate">{{ item.variant_name }}</div>
                  <div class="text-xs text-gray-500">SKU: {{ item.sku }}</div>
                  <div class="mt-1 text-sm">
                    <div v-if="linePrice(item).precio_original" class="flex items-center gap-2 flex-wrap">
                      <span class="text-gray-400 line-through text-xs">{{ formatCurrency(linePrice(item).precio_original) }}</span>
                      <span class="font-semibold text-green-600">{{ formatCurrency(linePrice(item).precio) }}</span>
                      <span v-if="linePrice(item).promocion" class="text-xs font-semibold bg-red-500 text-white px-1.5 py-0.5 rounded">
                        {{ linePrice(item).promocion.value }}
                      </span>
                    </div>
                    <span v-else class="text-gray-700">{{ formatCurrency(item.precio) }}</span>
                  </div>
                </div>
                <button @click="removeItem(item)" class="text-red-600 hover:text-red-900 p-1 -m-1 flex-shrink-0" aria-label="Eliminar producto">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 6h18"></path>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </button>
              </div>
              <div class="mt-2 flex items-center justify-between gap-2">
                <button
                  v-if="item.sold_by_weight"
                  type="button"
                  class="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-gray-300 text-sm font-medium text-gray-900 hover:border-primary-500 hover:text-primary-600"
                  @click="handleEditWeight(item)"
                >
                  {{ formatWeight(item.quantity) }} {{ item.sale_unit || 'kg' }}
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                </button>
                <QuantityStepperInput
                  v-else
                  v-model="item.quantity"
                  :min="1"
                  :max="item.unlimited_stock ? 9999 : item.stock"
                  :disabled="false"
                  :confirm-on-zero="true"
                  @update:modelValue="(newQuantity) => updateQuantity(item, newQuantity)"
                  @confirm-remove="handleConfirmRemove(item)"
                />
                <div class="text-sm font-medium text-gray-900">{{ formatCurrency(calculateSubtotal(item)) }}</div>
              </div>
            </div>
            <div v-if="cartItems.length === 0" class="bg-white rounded-lg border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500">
              No hay productos en el carrito
            </div>
          </div>

          <!-- Bonificaciones: las decide el backend; el cajero solo entrega el producto -->
          <div v-if="cartItems.length && (bonificationItems.length || bonificationShortages.length)"
            class="mt-3 rounded-lg border border-primary-200 bg-primary-50 p-3">
            <div class="text-xs font-semibold uppercase tracking-wide text-primary-700 mb-2">Regalos de la promoción</div>
            <ul class="space-y-1">
              <li v-for="gift in bonificationItems" :key="gift.producto_id"
                class="flex items-center justify-between gap-2 text-sm">
                <span class="min-w-0 truncate text-gray-900">
                  <span class="font-semibold">{{ gift.cantidad }} ×</span> {{ gift.titulo }}
                  <span class="text-xs text-gray-500">SKU: {{ gift.sku }}</span>
                </span>
                <span class="flex-shrink-0 text-xs font-semibold bg-primary text-white px-1.5 py-0.5 rounded">GRATIS</span>
              </li>
            </ul>
            <p v-for="short in bonificationShortages" :key="'short-' + short.producto_id"
              class="mt-2 text-xs text-amber-700">
              Sin stock suficiente de {{ short.titulo }}: corresponden {{ short.corresponde }}, se entregan {{ short.entregado }}.
            </p>
          </div>
        </div>
      </div>

      <!-- Right Panel - Totals and Actions (desktop only) -->
      <div class="hidden md:flex md:w-1/3 bg-gray-50 flex-col overflow-hidden">
        <div class="p-4 xl:p-6 flex flex-col h-full overflow-y-auto">


          <div class="grid grid-cols-2 gap-2 mb-4">
            <button @click="showSavedSalesModal = true"
              class="inline-flex items-center justify-center text-center leading-tight px-3 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors duration-200">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 flex-shrink-0" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
              En espera
              <span v-if="heldSalesCount" class="ml-2 min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full bg-white/25 text-xs font-bold">
                {{ heldSalesCount }}
              </span>
            </button>

            <button @click="saveSaleForLater" :disabled="!cartItems.length"
              class="inline-flex items-center justify-center text-center leading-tight px-3 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors duration-200">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 flex-shrink-0" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2v8" />
                <path d="m16 6-4 4-4-4" />
                <rect width="20" height="8" x="2" y="14" rx="2" />
                <path d="M6 18h.01" />
                <path d="M10 18h.01" />
              </svg>
              Poner en espera
            </button>

            <button @click="saveAsQuote" :disabled="!cartItems.length || savingQuote"
              class="inline-flex items-center justify-center text-center leading-tight px-3 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 transition-colors duration-200 disabled:opacity-50">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 flex-shrink-0" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="13" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
              {{ activeCotizacionId ? 'Actualizar cotización' : 'Guardar cotización' }}
            </button>

            <button @click="newSale"
              class="inline-flex items-center justify-center text-center leading-tight px-3 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors duration-200">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 flex-shrink-0" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Nueva Venta
            </button>
          </div>



          <!-- Customer Selection -->
          <div class="mb-4">
            <span v-if="selectedCustomer">
              <strong>Cliente:</strong>
              {{ selectedCustomer.name }}
              <span v-if="selectedCustomer.document_number">
                ({{ selectedCustomer.document_type === '1' ? 'DNI' : selectedCustomer.document_type === '5' ? 'CE' : 'RUC' }}: {{ selectedCustomer.document_number }})
              </span>
            </span>

            <!-- <button @click="showCustomerSearch = true"
              class="w-full flex justify-between items-center p-3 border border-gray-300 rounded-lg bg-white hover:bg-gray-50">
              <!-- aqui teniamos un span --
              <span v-else class="text-gray-500">Seleccionar Cliente</span>
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </button> -->
          </div>

          <!-- Envío a domicilio: destino confirmado o pendiente de completar -->
          <div
            v-if="cartStore.isHomeDelivery"
            class="mb-4 p-3 rounded-lg border-2"
            :class="cartStore.deliveryAddress ? 'border-primary-200 bg-primary-50' : 'border-amber-300 bg-amber-50'"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="text-sm font-medium text-gray-900">Envío a domicilio</div>
                <div v-if="cartStore.deliveryAddress" class="text-xs text-gray-600 truncate">
                  {{ cartStore.deliveryAddress.address }}
                  <span v-if="cartStore.deliveryAddress.district"> · {{ cartStore.deliveryAddress.district }}</span>
                </div>
                <div v-else class="text-xs text-amber-700">
                  Falta la dirección de entrega.
                </div>
              </div>
              <div class="flex flex-col gap-1 shrink-0">
                <button
                  type="button"
                  class="text-xs font-medium text-primary-700 hover:text-primary-800"
                  @click="showDeliveryModal = true"
                >
                  {{ cartStore.deliveryAddress ? 'Editar' : 'Completar' }}
                </button>
                <button
                  type="button"
                  class="text-xs text-gray-500 hover:text-gray-700"
                  @click="cancelDelivery"
                >
                  Quitar envío
                </button>
              </div>
            </div>
          </div>

          <!-- Order Summary -->
          <div class="bg-white p-4 rounded-lg shadow-sm mb-4">
            <h2 class="text-lg font-medium mb-4">Resumen de la Orden</h2>
            <div class="space-y-2">
              <div class="flex justify-between">
                <span class="text-gray-600">Subtotal</span>
                <span>{{ formatCurrency(subtotal) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-600">IGV (18%)</span>
                <span>{{ formatCurrency(tax) }}</span>
              </div>
              <!-- ICBPER (Ley 30884): monto fijo por bolsa, encima del IGV -->
              <div v-if="hasIcbper" class="flex justify-between">
                <span class="text-gray-600">ICBPER (bolsas)</span>
                <span>{{ formatCurrency(icbper) }}</span>
              </div>
              <div v-if="hasPromoV2Discount" class="flex justify-between text-primary-600">
                <span>Descuento promoción</span>
                <span>- {{ formatCurrency(promoV2Discount) }}</span>
              </div>
              <!-- Envío: el monto definitivo lo confirma el servidor al registrar la venta -->
              <div v-if="cartStore.isHomeDelivery" class="flex justify-between">
                <span class="text-gray-600">Envío</span>
                <span v-if="cartStore.isFreeShipping" class="text-green-600 font-medium">GRATIS</span>
                <span v-else>{{ formatCurrency(cartStore.shippingCost) }}</span>
              </div>
              <div class="border-t pt-2 mt-2 flex justify-between font-medium">
                <span>Total</span>
                <span>{{ formatCurrency(total) }}</span>
              </div>

              <!-- Cupón de descuento (Promociones V2) -->
              <div class="border-t pt-3 mt-2">
                <label class="block text-xs font-medium text-gray-500 mb-1">Cupón de descuento</label>
                <div class="flex gap-2">
                  <input
                    v-model="couponInput"
                    type="text"
                    placeholder="Código"
                    class="flex-1 min-w-0 px-3 py-2 text-sm border border-gray-300 rounded-lg uppercase focus:ring-primary-500 focus:border-primary-500"
                    @keyup.enter="applyCoupon"
                  />
                  <button
                    v-if="!cartStore.couponCode"
                    type="button"
                    :disabled="applyingCoupon || !couponInput.trim()"
                    class="px-3 py-2 text-sm rounded-lg bg-primary-600 text-white disabled:opacity-50 hover:bg-primary-700"
                    @click="applyCoupon"
                  >Aplicar</button>
                  <button
                    v-else
                    type="button"
                    class="px-3 py-2 text-sm rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                    @click="removeCoupon"
                  >Quitar</button>
                </div>
                <p v-if="couponFeedback" class="mt-1 text-xs"
                  :class="couponFeedback.valid ? 'text-green-600' : 'text-red-600'">
                  {{ couponFeedback.message }}
                </p>
              </div>

              <!-- Referido (doctor, afiliado): solo si la tienda lo pide en Preferencias -->
              <ReferralPicker v-if="authStore.canReferral" />

              <!-- Pagos Parciales -->
              <div v-if="payments.length > 0" class="mt-4">
                <div class="border-t pt-3 mb-2">
                  <h3 class="font-medium text-gray-700">Pagos Realizados:</h3>
                </div>
                <div class="space-y-2">
                  <div v-for="(payment, index) in payments" :key="index"
                    class="flex justify-between items-center p-2 bg-gray-50 rounded-lg border border-gray-200">
                    <div class="flex items-center">
                      <span class="font-medium text-sm">{{ payment.methodName }}</span>
                      <span v-if="payment.reference" class="ml-2 text-xs text-gray-500">{{ payment.reference }}</span>
                    </div>
                    <div class="flex items-center">
                      <span class="font-medium">{{ formatCurrency(payment.amount) }}</span>
                      <button @click="removePayment(index)" class="ml-2 text-red-600 hover:text-red-800">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M18 6L6 18M6 6l12 12"></path>
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
                <div class="flex justify-between mt-3 font-medium text-green-700">
                  <span>Pagado:</span>
                  <span>{{ formatCurrency(totalPaid) }}</span>
                </div>
                <div v-if="totalChange > 0" class="flex justify-between font-medium text-primary-600">
                  <span>Cambio:</span>
                  <span>{{ formatCurrency(totalChange) }}</span>
                </div>
                <div class="flex justify-between font-medium"
                  :class="remainingAmount === 0 ? 'text-green-700' : 'text-red-600'">
                  <span>Saldo pendiente:</span>
                  <span>{{ formatCurrency(remainingAmount) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Payment Actions -->
          <div class="flex-shrink-0 mt-auto space-y-4">
            <button v-if="payments.length === 0 || remainingAmount > 0" @click="processPayment"
              :disabled="!cartItems.length"
              class="w-full bg-primary-600 text-white py-3 px-4 rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors duration-200 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                <line x1="1" y1="10" x2="23" y2="10"></line>
              </svg>
              Añadir Pago
            </button>
            <button v-if="payments.length > 0 && remainingAmount === 0" @click="handlePaymentCompleted"
              :disabled="processingOrder"
              class="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              Completar Venta
            </button>

            <!-- Contra-entrega: solo en reparto a domicilio y sin pagos registrados.
                 La orden se registra impaga y se cobra al entregar. -->
            <button v-if="canRegisterCod" @click="registerCodSale"
              :disabled="processingOrder"
              class="w-full bg-white border-2 border-primary-600 text-primary-700 py-3 px-4 rounded-lg hover:bg-primary-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="1" y="3" width="15" height="13"></rect>
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                <circle cx="18.5" cy="18.5" r="2.5"></circle>
              </svg>
              Contra-entrega (cobrar al entregar)
            </button>


            <div class="flex space-x-2">

              <button @click="cancelSale" :disabled="!cartItems.length"
                class="flex-1 bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors duration-200">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Sticky bottom bar (mobile only) -->
  <div v-if="cartItems.length > 0" class="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 shadow-lg z-30 px-4 py-3 flex items-center justify-between gap-3">
    <button @click="showMobileSummary = true" class="flex-1 text-left min-w-0">
      <div class="text-xs text-gray-500">{{ cartItems.length }} {{ cartItems.length === 1 ? 'item' : 'items' }} · ver resumen</div>
      <div class="text-lg font-semibold text-gray-900">{{ formatCurrency(total) }}</div>
    </button>
    <button
      v-if="payments.length > 0 && remainingAmount === 0"
      @click="handlePaymentCompleted"
      :disabled="processingOrder"
      class="bg-green-600 text-white px-5 py-3 rounded-lg font-medium disabled:opacity-50">
      Completar
    </button>
    <button
      v-else
      @click="processPayment"
      :disabled="!cartItems.length"
      class="bg-primary-600 text-white px-6 py-3 rounded-lg font-medium disabled:opacity-50">
      Cobrar
    </button>
  </div>

  <!-- Bottom-sheet del resumen (mobile only) -->
  <div v-if="showMobileSummary" class="md:hidden fixed inset-0 z-40">
    <div class="absolute inset-0 bg-black/40" @click="showMobileSummary = false"></div>
    <div class="absolute bottom-0 inset-x-0 bg-white rounded-t-2xl max-h-[90vh] overflow-auto p-4 pb-6">
      <div class="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-4"></div>

      <!-- Customer info -->
      <div v-if="selectedCustomer" class="mb-3 text-sm text-gray-700">
        <strong>Cliente:</strong>
        {{ selectedCustomer.name }}
        <span v-if="selectedCustomer.document_number" class="text-gray-500">
          ({{ selectedCustomer.document_type === '1' ? 'DNI' : selectedCustomer.document_type === '5' ? 'CE' : 'RUC' }}: {{ selectedCustomer.document_number }})
        </span>
      </div>

      <!-- Order Summary -->
      <div class="bg-gray-50 rounded-lg p-4 mb-4">
        <h2 class="text-base font-medium mb-3">Resumen de la Orden</h2>
        <div class="space-y-2">
          <div class="flex justify-between text-sm">
            <span class="text-gray-600">Subtotal</span>
            <span>{{ formatCurrency(subtotal) }}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-gray-600">IGV (18%)</span>
            <span>{{ formatCurrency(tax) }}</span>
          </div>
          <!-- ICBPER (Ley 30884): monto fijo por bolsa, encima del IGV -->
          <div v-if="hasIcbper" class="flex justify-between text-sm">
            <span class="text-gray-600">ICBPER (bolsas)</span>
            <span>{{ formatCurrency(icbper) }}</span>
          </div>
          <div v-if="hasPromoV2Discount" class="flex justify-between text-sm text-primary-600">
            <span>Descuento promoción</span>
            <span>- {{ formatCurrency(promoV2Discount) }}</span>
          </div>
          <!-- Envío: el monto definitivo lo confirma el servidor al registrar la venta -->
          <div v-if="cartStore.isHomeDelivery" class="flex justify-between text-sm">
            <span class="text-gray-600">Envío</span>
            <span v-if="cartStore.isFreeShipping" class="text-green-600 font-medium">GRATIS</span>
            <span v-else>{{ formatCurrency(cartStore.shippingCost) }}</span>
          </div>
          <div class="border-t pt-2 mt-2 flex justify-between font-semibold">
            <span>Total</span>
            <span>{{ formatCurrency(total) }}</span>
          </div>

          <!-- Pagos Parciales -->
          <div v-if="payments.length > 0" class="mt-4">
            <div class="border-t pt-3 mb-2">
              <h3 class="font-medium text-gray-700 text-sm">Pagos Realizados:</h3>
            </div>
            <div class="space-y-2">
              <div v-for="(payment, index) in payments" :key="index"
                class="flex justify-between items-center p-2 bg-white rounded border border-gray-200 text-sm">
                <div class="flex items-center min-w-0">
                  <span class="font-medium truncate">{{ payment.methodName }}</span>
                  <span v-if="payment.reference" class="ml-2 text-xs text-gray-500 truncate">{{ payment.reference }}</span>
                </div>
                <div class="flex items-center flex-shrink-0">
                  <span class="font-medium">{{ formatCurrency(payment.amount) }}</span>
                  <button @click="removePayment(index)" class="ml-2 text-red-600 hover:text-red-800" aria-label="Eliminar pago">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M18 6L6 18M6 6l12 12"></path>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <div class="flex justify-between mt-3 font-medium text-green-700 text-sm">
              <span>Pagado:</span>
              <span>{{ formatCurrency(totalPaid) }}</span>
            </div>
            <div v-if="totalChange > 0" class="flex justify-between font-medium text-primary-600 text-sm">
              <span>Cambio:</span>
              <span>{{ formatCurrency(totalChange) }}</span>
            </div>
            <div class="flex justify-between font-medium text-sm"
              :class="remainingAmount === 0 ? 'text-green-700' : 'text-red-600'">
              <span>Saldo pendiente:</span>
              <span>{{ formatCurrency(remainingAmount) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Payment Actions -->
      <div class="space-y-3">
        <button v-if="payments.length === 0 || remainingAmount > 0" @click="processPayment"
          :disabled="!cartItems.length"
          class="w-full bg-primary-600 text-white py-3 px-4 rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
            <line x1="1" y1="10" x2="23" y2="10"></line>
          </svg>
          Añadir Pago
        </button>
        <button v-if="payments.length > 0 && remainingAmount === 0" @click="handlePaymentCompleted"
          :disabled="processingOrder"
          class="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          Completar Venta
        </button>
        <button @click="cancelSale" :disabled="!cartItems.length"
          class="w-full bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 disabled:opacity-50">
          Cancelar
        </button>
      </div>
    </div>
  </div>

  <!-- Product List Modal -->
  <div v-if="showProductModal" class="fixed z-10 inset-0 overflow-y-auto">
    <div class="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
      <div class="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" @click="closeProductModal"></div>
      <div
        class="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
        <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
          <div class="sm:flex sm:items-start">
            <div class="w-full">
              <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg leading-6 font-medium text-gray-900">Lista de Productos</h3>
                <button @click="closeProductModal" class="text-gray-400 hover:text-gray-500 focus:outline-none">
                  <svg class="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <!-- Search and Filters -->
              <div class="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input v-model="productSearchQuery" type="text" placeholder="Buscar productos..."
                  class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500" @input="searchProductList">
                <select v-model="productCategoryFilter" class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                  @change="searchProductList({ immediate: true })">
                  <option value="">Todas las categorías</option>
                  <option v-for="category in categories" :key="category.id" :value="category.id">
                    {{ category.name }}
                  </option>
                </select>
                <select v-model="productBrandFilter" class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                  @change="searchProductList({ immediate: true })">
                  <option value="">Todas las marcas</option>
                  <option v-for="brand in brands" :key="brand.id" :value="brand.id">
                    {{ brand.name }}
                  </option>
                </select>
              </div>
              <!-- Products Table -->
              <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200 table-fixed">
                  <thead class="bg-gray-50">
                    <tr>
                      <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase w-1/6">SKU</th>
                      <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase w-2/6">Producto</th>
                      <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase w-1/6">Categoría</th>
                      <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase w-1/6">Precio</th>
                      <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase w-1/6">Acciones</th>
                    </tr>
                  </thead>
                  <tbody class="bg-white divide-y divide-gray-200">
                    <tr v-for="product in filteredProducts" :key="product.id">
                      <td class="px-6 py-4 whitespace-nowrap text-sm">{{ product.sku }}</td>
                      <td class="px-6 py-4 text-sm truncate max-w-xs">{{ product.nombre }}</td>
                      <td class="px-6 py-4 text-sm truncate">{{ product.categoria }}</td>
                      <td class="px-6 py-4 whitespace-nowrap text-sm">
                        <div v-if="product.precio_original" class="flex flex-col gap-0.5">
                          <span class="text-gray-500 line-through text-xs">{{ formatCurrency(product.precio_original) }}</span>
                          <div class="flex items-center gap-2">
                            <span class="font-bold text-green-600 text-base">{{ formatCurrency(product.precio) }}</span>
                            <span v-if="product.promocion" class="text-xs font-semibold bg-red-500 text-white px-2 py-0.5 rounded">
                              {{ product.promocion.value }}
                            </span>
                          </div>
                        </div>
                        <span v-else class="font-medium">{{ formatCurrency(product.precio) }}</span>
                      </td>
                      <td class="px-6 py-4 whitespace-nowrap text-sm">
                        <button @click="selectProduct(product)" :disabled="!product.unlimited_stock && product.stock === 0"
                          class="text-primary-600 hover:text-indigo-900 disabled:opacity-50 disabled:cursor-not-allowed">
                          Agregar
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        <div class="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
          <button type="button" @click="closeProductModal"
            class="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Start Sale Modal -->
  <StartSaleModal
    v-model="showStartSaleModal"
    :delivery-enabled="authStore.canDelivery"
    @start="handleStartSale"
  />

  <!-- Destino del reparto (solo venta a domicilio) -->
  <DeliveryModal
    v-model="showDeliveryModal"
    :customer="selectedCustomer"
    :items-total="cartStore.itemsTotal"
    :initial-address="cartStore.deliveryAddress"
    :initial-quote="cartStore.shippingQuote"
    @confirm="handleDeliveryConfirmed"
  />

  <!-- Customer Search Modal -->
  <CustomerSearchModal v-model="showCustomerSearch" @select="handleCustomerSelect" />

  <!-- Payment Modal -->
  <PaymentModal v-model="showPaymentModal" :total="total" :subtotal="subtotal" :tax="tax" :icbper="icbper"
    :icbper-rate="icbperRate" :customer="selectedCustomer" :items="cartItems"
    :payments="payments" :document-type="documentType" :remaining-amount="remainingAmount" :show-ticket="showTicket"
    :completed-sale-data="completedSaleSnapshot"
    @payment-added="handlePaymentAdded" @sale-finalized="resetSale" @update:show-ticket="showTicket = $event"
    @register-mp-link="registerMpLinkSale" />

  <!-- Saved Sales Modal -->
  <CustomerCaptureModal
    v-model="showCustomerCapture"
    :doc-kind="customerCaptureKind"
    :title="customerCaptureTitle"
    :reason="customerCaptureReason"
    @captured="onCustomerCaptured"
  />

  <SavedSalesModal v-model="showSavedSalesModal" :current-sale-id="currentSaleId" @resume-sale="resumeSavedSale" />
  <PaymentLinkModal
    v-model="showPaymentLinkModal"
    :link="paymentLink"
    :telefono="paymentLink?.cliente?.telefono || ''"
    :title="paymentLinkModalTitle"
    :subtitle="paymentLinkModalSubtitle"
  />

  <!-- Supervisor Authorization Modal -->
  <SupervisorAuthModal
    v-model="showSupervisorAuth"
    :action="pendingAction.type"
    @authorized="onSupervisorAuthorized"
    @cancelled="onSupervisorCancelled"
  />

  <!-- Confirm Products Modal -->
  <ConfirmProductsModal
    v-model="showConfirmProducts"
    :products="cartItems"
    :product-count="cartItems.length"
    @keep="handleKeepProducts"
    @delete="handleDeleteProducts"
  />

  <!-- Merge Sales Modal -->
  <MergeSalesModal
    v-if="existingSaleForMerge"
    v-model="showMergeSales"
    :existing-sale="existingSaleForMerge"
    :current-sale="{ items: cartItems, payments: payments, customer: selectedCustomer }"
    :customer-name="selectedCustomer?.nombre || selectedCustomer?.razonSocial || 'Cliente'"
    @merge="handleMergeSales"
    @create-new="handleCreateNewSale"
  />

  <!-- Barcode Scanner Modal -->
  <BarcodeScanner
    v-model="showBarcodeScanner"
    @detected="handleBarcodeDetected"
  />

  <!-- Selector de variación (talla/color, etc.) -->
  <ProductVariantModal
    v-model="showVariantModal"
    :product="variantModalProduct"
    @select="handleVariantSelected"
  />

  <!-- Modal de ingreso de peso (venta al peso) -->
  <WeightEntryModal
    v-model="showWeightModal"
    :product="weightModalProduct"
    @confirm="handleWeightConfirmed"
    @close="closeWeightModal"
  />

  <!-- Billing Document Modal -->
  <BillingDocumentModal
    v-if="completedOrder"
    v-model="showBillingModal"
    :order-id="completedOrder.order_id"
    :order-label="`Venta #${completedOrder.order_code || completedOrder.order_id || 'N/A'}`"
    :order-total="completedOrder.total"
    :customer="completedOrder.customer"
    @success="handleBillingSuccess"
    @error="handleBillingError"
  />

  <!-- Stock Validation Overlay -->
  <ProcessingOverlay
    :show="validatingStock"
    title="Consultando Stock"
    message="Verificando disponibilidad de productos..."
  />

  <!-- Processing Overlay -->
  <ProcessingOverlay
    :show="processingOrder"
    title="Procesando Venta"
    message="Por favor espere mientras completamos su venta..."
  />

  <!-- Stock Validation Error Modal -->
  <StockValidationErrorModal
    :is-visible="showStockValidationError"
    :unavailable-items="stockValidationErrors"
    @close="showStockValidationError = false"
  />

  <NetsuiteCustomerIssueModal
    :is-visible="showNetsuiteCustomerIssue"
    :customer="netsuiteCustomerIssue.customer"
    :issues="netsuiteCustomerIssue.issues"
    :document-number="netsuiteCustomerIssue.documentNumber"
    @close="showNetsuiteCustomerIssue = false"
    @fixed="handleNetsuiteCustomerFixed"
  />

  <!-- Bonification Warning Modal -->
  <BonificationWarningModal
    :is-visible="showBonificationWarning"
    :unavailable-bonifications="unavailableBonifications"
    :available-bonifications="availableBonifications"
    @proceed="handleBonificationWarningProceed"
    @cancel="handleBonificationWarningCancel"
  />

  <!-- Re-autenticación de cajero (sesión expirada al cobrar) -->
  <CashierAuthModal
    v-model="showCashierReauth"
    :required="true"
    :sucursalId="shiftStore.activeShift?.tiendadireccion_id || null"
    :cajaNumero="reauthCajaNumero"
    @authenticated="onCashierReauthed"
  />

  <!-- Toast Notification -->
  <ToastNotification />
</template>
