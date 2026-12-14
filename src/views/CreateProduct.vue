<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Header -->
    <div class="bg-primary-600 text-white sticky top-0 z-20 shadow">
      <div class="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
        <button
          @click="goBack"
          class="p-1 -ml-1 rounded-full hover:bg-primary-700 focus:outline-none"
          aria-label="Volver"
        >
          <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <h1 class="text-xl font-semibold">{{ isEdit ? 'Editar producto' : 'Nuevo producto' }}</h1>
      </div>
    </div>

    <form @submit.prevent="handleSubmit" class="max-w-2xl mx-auto px-4 py-5 space-y-5">
      <!-- ══ Campos obligatorios ══ -->
      <p class="text-xs font-semibold uppercase tracking-wide text-gray-400">Datos obligatorios</p>

      <!-- Nombre (con autocompletado del catálogo maestro) -->
      <div class="relative">
        <label class="block text-sm font-medium text-gray-800 mb-1 ml-1">
          Nombre <span class="text-red-500">*</span>
        </label>
        <input
          v-model="form.name"
          type="text"
          placeholder="Ej. Polo de algodón"
          autocomplete="off"
          @input="onNameInput"
          @keydown="onSuggestKeydown"
          @blur="onNameBlur"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        />
        <ul
          v-if="showSuggestions && nameSuggestions.length"
          class="absolute z-30 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-72 overflow-auto"
        >
          <li
            v-for="(s, idx) in nameSuggestions"
            :key="s.catalogo_id"
            @mousedown.prevent="selectSuggestion(s)"
            :class="idx === highlightedIndex ? 'bg-primary-50' : ''"
            class="px-4 py-3 cursor-pointer hover:bg-primary-50 border-b border-gray-100 last:border-b-0"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm text-gray-900 leading-snug">{{ s.nombre }}</span>
              <span v-if="s.precio_referencial != null" class="text-xs text-gray-400 flex-shrink-0">
                S/ {{ Number(s.precio_referencial).toFixed(2) }}
              </span>
            </div>
            <div v-if="s.marca || s.categoria" class="text-xs text-gray-400 mt-0.5">
              <span v-if="s.marca">{{ s.marca }}</span>
              <span v-if="s.marca && s.categoria"> · </span>
              <span v-if="s.categoria">{{ s.categoria }}</span>
            </div>
          </li>
        </ul>
        <p class="mt-1 ml-1 text-xs text-gray-400">
          Escribe el nombre y elige una sugerencia del catálogo para autocompletar.
        </p>
      </div>

      <!-- Precio de venta -->
      <div>
        <label class="block text-sm font-medium text-gray-800 mb-1 ml-1">
          Precio de venta (S/) <span class="text-red-500">*</span>
        </label>
        <input
          v-model="form.price"
          type="number"
          step="0.01"
          min="0"
          inputmode="decimal"
          placeholder="0.00"
          @blur="formatPrice"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        />
      </div>

      <!-- Stock (obligatorio: un número o marcar "Ilimitado") -->
      <div>
        <label class="block text-sm font-medium text-gray-800 mb-1 ml-1">
          Stock <span class="text-red-500">*</span>
        </label>
        <div class="flex items-center gap-3">
          <input
            v-model="form.stock"
            type="number"
            min="0"
            inputmode="numeric"
            placeholder="0"
            :disabled="form.unlimited_stock || stockLocked"
            class="flex-1 px-4 py-4 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100 disabled:text-gray-400"
          />
          <div class="flex flex-col items-center">
            <span class="text-xs text-gray-600 mb-1">Ilimitado</span>
            <button
              type="button"
              role="switch"
              :aria-checked="form.unlimited_stock"
              @click="form.unlimited_stock = !form.unlimited_stock"
              :class="form.unlimited_stock ? 'bg-primary-500' : 'bg-gray-300'"
              class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <span
                :class="form.unlimited_stock ? 'translate-x-6' : 'translate-x-1'"
                class="inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow"
              ></span>
            </button>
          </div>
        </div>
        <p v-if="stockLocked" class="text-xs text-gray-500 mt-1 ml-1">
          Tu tienda usa inventario con kardex: el stock se cambia registrando un movimiento en el backoffice
          (Inventario), para que quede el motivo.
        </p>
        <p v-else class="text-xs text-gray-400 mt-1 ml-1">Ingresa la cantidad disponible o marca "Ilimitado".</p>
      </div>

      <!-- Visible en el POS -->
      <div>
        <div class="flex items-center justify-between gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-700">Visible en el POS</label>
            <p class="text-xs text-gray-400 mt-1">
              Si lo apagas, el producto deja de aparecer en el catálogo de caja.
              No afecta a la tienda virtual.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            :aria-checked="form.published_pos"
            @click="form.published_pos = !form.published_pos"
            :class="form.published_pos ? 'bg-primary-500' : 'bg-gray-300'"
            class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <span
              :class="form.published_pos ? 'translate-x-6' : 'translate-x-1'"
              class="inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow"
            ></span>
          </button>
        </div>
      </div>

      <!-- ══ Campos opcionales ══ -->
      <div class="pt-3 border-t border-gray-200">
        <p class="text-xs font-semibold uppercase tracking-wide text-gray-400">Datos opcionales</p>
      </div>

      <!-- SKU -->
      <div>
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">SKU</label>
        <input
          v-model="form.sku"
          type="text"
          placeholder="Ej. POLO-001"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        />
      </div>

      <!-- Código de barras + escanear -->
      <div>
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">Código de barras</label>
        <div class="flex gap-2">
          <input
            v-model="form.barcode"
            type="text"
            placeholder="Ej. 7501234567890"
            class="flex-1 px-4 py-4 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
          <button
            type="button"
            @click="showScanner = true"
            class="flex-shrink-0 w-16 rounded-lg bg-primary-200 text-primary-800 flex items-center justify-center hover:bg-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
            aria-label="Escanear código de barras"
          >
            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7V5a2 2 0 0 1 2-2h2" />
              <path d="M17 3h2a2 2 0 0 1 2 2v2" />
              <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
              <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
              <rect width="10" height="10" x="7" y="7" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Costo de compra (para calcular ganancia; no se muestra al cliente) -->
      <div>
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">
          Costo de compra (S/){{ form.tax_affectation === 1 && chargesTax ? ', con IGV' : '' }}
        </label>
        <input
          v-model="form.cost"
          type="number"
          step="0.01"
          min="0"
          inputmode="decimal"
          placeholder="0.00"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        />
        <p v-if="estimatedMargin !== null" class="text-xs text-gray-500 mt-1 ml-1">
          Margen estimado: <span class="font-semibold text-primary-600">{{ estimatedMargin }}%</span>
        </p>
        <p v-else class="text-xs text-gray-400 mt-1 ml-1">Solo para calcular tu ganancia; no se muestra al cliente.</p>
      </div>

      <!-- Afectación IGV -->
      <div>
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">Afectación IGV</label>
        <select
          v-model.number="form.tax_affectation"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        >
          <option :value="1">Gravado (con IGV)</option>
          <option :value="2">Exonerado</option>
          <option :value="3">Inafecto</option>
        </select>
        <p class="text-xs text-gray-400 mt-1 ml-1">Exonerado/Inafecto: el precio no incluye IGV.</p>
      </div>

      <!-- ICBPER (Ley 30884): bolsa plástica -->
      <div>
        <label class="flex items-start gap-3 cursor-pointer">
          <input
            v-model="form.icbper"
            type="checkbox"
            class="mt-1 h-5 w-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          <span>
            <span class="block text-sm font-medium text-gray-700">Bolsa plástica (ICBPER)</span>
            <span class="block text-xs text-gray-400">
              Cobra S/ 0.50 por unidad además del IGV (Ley N.° 30884).
            </span>
          </span>
        </label>
      </div>

      <!-- Categoría (oculto si la tienda no tiene categorías) -->
      <div v-if="categories.length">
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">Categoría</label>
        <select
          v-model="form.category_id"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        >
          <option value="">Sin categoría</option>
          <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
        </select>
      </div>

      <!-- Marca (oculto si la tienda no tiene marcas) -->
      <div v-if="brands.length">
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">Marca</label>
        <select
          v-model="form.brand_id"
          class="w-full px-4 py-4 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        >
          <option value="">Sin marca</option>
          <option v-for="b in brands" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
      </div>

      <!-- Imagen (opcional) — al final del formulario -->
      <div>
        <label class="block text-sm font-medium text-gray-500 mb-1 ml-1">Imagen del producto</label>
        <div class="flex items-center gap-4">
          <button
            type="button"
            @click="imageInput?.click()"
            class="flex-shrink-0 w-24 h-24 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center overflow-hidden focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <img v-if="imagePreview" :src="imagePreview" alt="Vista previa" class="w-full h-full object-cover" />
            <svg v-else class="h-9 w-9 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </button>
          <div>
            <p class="text-sm text-gray-500">{{ imageFile ? imageFile.name : 'Toca para elegir una foto' }}</p>
            <button
              v-if="imageFile"
              type="button"
              @click="clearImage"
              class="mt-1 text-sm text-red-600 hover:text-red-700"
            >
              Quitar imagen
            </button>
          </div>
          <input
            ref="imageInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            class="hidden"
            @change="onImageSelected"
          />
        </div>
      </div>

      <!-- Botón crear -->
      <button
        type="submit"
        :disabled="!isValid || submitting"
        class="w-full py-4 rounded-full text-base font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
      >
        <svg v-if="submitting" class="animate-spin h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
        </svg>
        {{ submitting ? (isEdit ? 'Guardando…' : 'Creando…') : (isEdit ? 'Guardar cambios' : 'Crear producto') }}
      </button>
    </form>

    <!-- Escáner de código de barras -->
    <BarcodeScanner v-model="showScanner" @detected="onBarcodeDetected" />

    <!-- Toast -->
    <Transition name="toast">
      <div
        v-if="toast.show"
        class="fixed bottom-4 right-4 z-50 max-w-sm w-full bg-white shadow-lg rounded-lg pointer-events-auto ring-1 ring-black ring-opacity-5"
      >
        <div class="p-4 flex items-start">
          <svg v-if="toast.type === 'success'" class="h-6 w-6 text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <svg v-else-if="toast.type === 'info'" class="h-6 w-6 text-amber-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <svg v-else class="h-6 w-6 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p class="ml-3 text-sm font-medium text-gray-900">{{ toast.message }}</p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useInventoryStore } from '../stores/inventory';
import { useAuthStore } from '../stores/auth';
import { useCashierStore } from '../stores/cashier';
import { inventoryApi } from '../services/inventoryApi';
import { catalogApi } from '../services/catalogApi';
import { storeApi } from '../services/storeApi';
import BarcodeScanner from '../components/BarcodeScanner.vue';

const router = useRouter();
const route = useRoute();
const inventoryStore = useInventoryStore();
const authStore = useAuthStore();
const cashierStore = useCashierStore();

// Modo edición: la ruta /inventory/:id/edit trae el id; sin id es alta de producto.
const productId = computed(() => route.params.id || null);
const isEdit = computed(() => !!productId.value);

// Reforzar el gate de la ruta: solo admin/supervisor (rol del cajero activo manda).
const canCreate = computed(() => {
  const role = cashierStore.cashierRole || authStore.userRole;
  return role === 'administrador' || role === 'supervisor';
});

const form = reactive({
  name: '',
  sku: '',
  barcode: '',
  price: '',
  cost: '',
  stock: '',
  unlimited_stock: false,
  category_id: '',
  brand_id: '',
  tax_affectation: 1, // 1=Gravado/afecto, 2=Exonerado, 3=Inafecto
  icbper: false, // Bolsa plástica afecta a ICBPER (Ley 30884)
  // Visibilidad en el catálogo de caja. La publicación en la tienda virtual
  // (`published`) se gestiona aparte, en el backoffice.
  published_pos: true
});

// El costo se GUARDA sin IGV (2026-12-14, igual que las compras del
// backoffice), pero acá se tipea lo que el bodeguero paga: con IGV si el
// producto es gravado. Se convierte al guardar y al cargar para editar.
// Si la tienda no cobra IGV (Nuevo RUS / sin RUC) no recupera el de sus
// compras: el costo se guarda tal como lo pagó, sin convertir.
const IGV_RATE = 0.18;
const chargesTax = ref(true);

// Inventario con kardex: en edición el stock no se toca desde aquí.
const inventoryOn = ref(false);
const stockLocked = computed(() => isEdit.value && inventoryOn.value);
// Stock tal como se cargó al abrir la edición, para mandar solo un cambio real.
const loadedStock = ref(null);
const convertsCost = () => form.tax_affectation === 1 && chargesTax.value;
const costToStored = (typed) => (convertsCost() ? typed / (1 + IGV_RATE) : typed);
const costToTyped = (stored) => (convertsCost() ? stored * (1 + IGV_RATE) : stored);

// Margen estimado = (precio de venta - costo de compra) / precio de venta.
// Precio y costo van los dos con IGV (o los dos sin él): el % es el mismo.
const estimatedMargin = computed(() => {
  const price = parseFloat(form.price);
  const cost = parseFloat(form.cost);
  if (!price || !cost || cost <= 0) return null;
  return Math.round(((price - cost) / price) * 100);
});

// Normaliza el precio a 2 decimales (al perder el foco). Combinado con el
// formateo en carga (loadProductForEdit), el campo siempre muestra 2 decimales.
const formatPrice = () => {
  if (form.price === '' || form.price === null) return;
  const n = parseFloat(form.price);
  if (!Number.isNaN(n) && n >= 0) form.price = n.toFixed(2);
};

const categories = ref([]);
const brands = ref([]); // [{ id, name }]
const imageInput = ref(null);
const imageFile = ref(null);
const imagePreview = ref('');
const showScanner = ref(false);
const submitting = ref(false);
const toast = ref({ show: false, type: 'success', message: '' });

// Autocompletado del catálogo maestro
const nameSuggestions = ref([]);
const showSuggestions = ref(false);
const highlightedIndex = ref(-1);
let suggestTimer = null;
let suppressSuggest = false; // evita re-sugerir inmediatamente tras seleccionar

const MIN_IMAGE_DIMENSION = 600;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const isValid = computed(() => {
  const nameOk = form.name.trim().length >= 3;
  const priceOk = form.price !== '' && form.price !== null && parseFloat(form.price) >= 0;
  // Stock obligatorio: un número >= 0, salvo que el producto sea de stock ilimitado.
  const stockOk = form.unlimited_stock || stockLocked.value ||
    (form.stock !== '' && form.stock !== null && parseInt(form.stock) >= 0);
  return nameOk && priceOk && stockOk;
});

const showToast = (type, message, duration = 3000) => {
  toast.value = { show: true, type, message };
  setTimeout(() => { toast.value.show = false; }, duration);
};

const goBack = () => router.push('/inventory');

const onBarcodeDetected = (code) => {
  form.barcode = code;
};

const onNameInput = () => {
  // El autocompletado del catálogo maestro solo aplica al dar de alta un producto.
  if (isEdit.value) return;
  // No re-sugerir el valor que acabamos de autocompletar al seleccionar.
  if (suppressSuggest) { suppressSuggest = false; return; }

  const q = form.name.trim();
  highlightedIndex.value = -1;
  if (suggestTimer) clearTimeout(suggestTimer);

  if (q.length < 2) {
    nameSuggestions.value = [];
    showSuggestions.value = false;
    return;
  }

  suggestTimer = setTimeout(async () => {
    try {
      const res = await inventoryApi.suggestFromCatalog(q, 8);
      // El usuario pudo seguir escribiendo; ignorar respuestas obsoletas.
      if (form.name.trim() !== q) return;
      nameSuggestions.value = res.data || [];
      showSuggestions.value = nameSuggestions.value.length > 0;
    } catch (error) {
      nameSuggestions.value = [];
      showSuggestions.value = false;
    }
  }, 300);
};

const selectSuggestion = (s) => {
  suppressSuggest = true;
  form.name = s.nombre;
  // Prellenar precio referencial solo si el campo está vacío (siempre editable).
  if (s.precio_referencial != null && (form.price === '' || form.price === null)) {
    form.price = String(s.precio_referencial);
  }
  if (s.barcode && !form.barcode) {
    form.barcode = s.barcode;
  }
  nameSuggestions.value = [];
  showSuggestions.value = false;
  highlightedIndex.value = -1;
};

const onSuggestKeydown = (event) => {
  if (!showSuggestions.value || !nameSuggestions.value.length) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    highlightedIndex.value = (highlightedIndex.value + 1) % nameSuggestions.value.length;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    highlightedIndex.value = highlightedIndex.value <= 0
      ? nameSuggestions.value.length - 1
      : highlightedIndex.value - 1;
  } else if (event.key === 'Enter') {
    if (highlightedIndex.value >= 0) {
      event.preventDefault();
      selectSuggestion(nameSuggestions.value[highlightedIndex.value]);
    }
  } else if (event.key === 'Escape') {
    showSuggestions.value = false;
  }
};

const onNameBlur = () => {
  // Retraso para permitir el mousedown sobre una sugerencia antes de ocultar.
  setTimeout(() => { showSuggestions.value = false; }, 150);
};

const clearImage = () => {
  imageFile.value = null;
  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value);
  imagePreview.value = '';
  if (imageInput.value) imageInput.value.value = '';
};

const onImageSelected = (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    showToast('error', 'Formato no válido. Usa JPG, PNG o WebP.');
    clearImage();
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    showToast('error', 'La imagen es muy grande (máximo 10MB).');
    clearImage();
    return;
  }

  // Validar dimensiones mínimas (el backend exige al menos 600x600).
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (img.naturalWidth < MIN_IMAGE_DIMENSION || img.naturalHeight < MIN_IMAGE_DIMENSION) {
      showToast('error', 'La imagen debe ser de al menos 600×600 px.');
      URL.revokeObjectURL(url);
      clearImage();
      return;
    }
    // Imagen válida
    if (imagePreview.value) URL.revokeObjectURL(imagePreview.value);
    imageFile.value = file;
    imagePreview.value = url;
  };
  img.onerror = () => {
    showToast('error', 'No se pudo leer la imagen.');
    URL.revokeObjectURL(url);
    clearImage();
  };
  img.src = url;
};

const handleSubmit = async () => {
  if (!isValid.value || submitting.value) return;

  submitting.value = true;
  try {
    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      barcode: form.barcode.trim(),
      price: parseFloat(form.price),
      cost: form.cost !== '' && form.cost !== null ? Math.round(costToStored(parseFloat(form.cost)) * 10000) / 10000 : null,
      unlimited_stock: form.unlimited_stock,
      tax_affectation: form.tax_affectation,
      // ICBPER (Ley 30884). El backend rechaza con 422 si la tienda emite por
      // NetSuite o por el POS legacy, que aún no declaran el tributo.
      icbper: form.icbper === true,
      categories: form.category_id ? [form.category_id] : [],
      // brand_id=0 limpia la marca en el backend (tiendamarca_id=0).
      brand_id: form.brand_id ? parseInt(form.brand_id) : 0
    };

    // Publicación por canal. `published_pos` (catálogo de caja) sí se gestiona
    // desde aquí, al crear y al editar. `published` (tienda virtual) solo se fija
    // al crear —en false— y nunca se pisa al editar: esa decisión es del backoffice.
    payload.published_pos = form.published_pos;

    // Stock: al crear, siempre. Al editar, solo si el usuario lo cambió: el
    // valor que se cargó al abrir ya puede estar viejo (ventas del medio) y
    // reenviarlo las pisaría. Con el inventario encendido no se manda nunca.
    if (!isEdit.value || (!stockLocked.value && String(form.stock) !== loadedStock.value)) {
      payload.stock = form.stock;
    }
    if (!isEdit.value) {
      payload.published = false;
    }

    const result = isEdit.value
      ? await inventoryStore.updateProduct(productId.value, payload, imageFile.value)
      : await inventoryStore.createProduct(payload, imageFile.value);

    const doneVerb = isEdit.value ? 'actualizado' : 'creado';

    if (result.success) {
      if (result.imageError) {
        // El producto se guardó pero la imagen no se pudo subir.
        showToast('info', `Producto ${doneVerb}, pero la imagen no se pudo subir: ` + result.imageError, 4000);
        setTimeout(() => router.push('/inventory'), 2500);
      } else {
        showToast('success', `Producto ${doneVerb} correctamente`);
        setTimeout(() => router.push('/inventory'), 1200);
      }
    } else {
      showToast('error', result.message || `No se pudo ${isEdit.value ? 'actualizar' : 'crear'} el producto`);
    }
  } catch (error) {
    console.error('Error saving product:', error);
    showToast('error', error.message || `No se pudo ${isEdit.value ? 'actualizar' : 'crear'} el producto`);
  } finally {
    submitting.value = false;
  }
};

// En modo edición: cargar el producto y prellenar el formulario.
const loadProductForEdit = async () => {
  try {
    const product = await inventoryStore.loadProduct(productId.value);
    if (!product) {
      showToast('error', 'No se pudo cargar el producto');
      setTimeout(() => router.push('/inventory'), 1500);
      return;
    }
    form.name = product.name || '';
    form.sku = product.sku || '';
    form.barcode = product.barcode || '';
    form.price = product.price != null ? Number(product.price).toFixed(2) : '';
    form.stock = product.unlimited_stock ? '' : String(product.stock ?? '');
    loadedStock.value = form.stock;
    form.unlimited_stock = !!product.unlimited_stock;
    form.category_id = product.category_id || '';
    form.brand_id = product.brand?.id || '';
    form.tax_affectation = product.tax_affectation || 1;
    // Después de la afectación: el costo guardado (sin IGV) se muestra como se tipea.
    form.cost = product.cost != null ? costToTyped(Number(product.cost)).toFixed(2) : '';
    form.icbper = product.icbper === true;
    form.published_pos = product.published_pos !== false;
    // Vista previa de la imagen actual (remota). Solo se reemplaza si el usuario
    // elige una nueva foto; no hay forma de "quitar" la imagen remota desde aquí.
    const firstImage = Array.isArray(product.images) && product.images.length ? product.images[0] : null;
    imagePreview.value = firstImage?.url || firstImage || '';
  } catch (error) {
    console.error('Error loading product for edit:', error);
    showToast('error', 'Error al cargar el producto');
    setTimeout(() => router.push('/inventory'), 1500);
  }
};

onMounted(async () => {
  if (!canCreate.value) {
    router.replace('/inventory');
    return;
  }
  try {
    const [catRes, brandList, config] = await Promise.all([
      inventoryApi.getCategories(),
      catalogApi.getBrands(),
      // Antes de cargar el producto a editar: decide si el costo se convierte.
      storeApi.getConfig().catch(() => null)
    ]);
    chargesTax.value = config?.tax_regime?.cobra_igv ?? true;
    inventoryOn.value = Number(config?.tiendageneral_sw_inventario) === 1;
    if (catRes.success) categories.value = catRes.data;
    if (Array.isArray(brandList)) {
      brands.value = brandList
        .filter(b => Number(b.tiendamarca_id) > 0)
        .map(b => ({ id: b.tiendamarca_id, name: b.tiendamarca_nombre }));
    }
  } catch (error) {
    console.error('Error loading categories/brands:', error);
  }

  if (isEdit.value) {
    await loadProductForEdit();
  }
});
</script>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(1rem);
}
</style>
