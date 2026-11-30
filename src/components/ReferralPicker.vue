<template>
  <div class="border-t pt-3 mt-2">
    <label class="block text-xs font-medium text-gray-500 mb-1">Referido</label>

    <!-- Ya elegido -->
    <div v-if="cartStore.referral" class="flex items-center gap-2">
      <div class="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg bg-primary-50 border border-primary-200">
        <p class="font-medium text-gray-800 truncate">{{ cartStore.referral.name }}</p>
        <p class="text-xs text-gray-500 truncate">{{ cartStore.referral.code }}</p>
      </div>
      <button
        type="button"
        class="px-3 py-2 text-sm rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
        @click="clear"
      >Quitar</button>
    </div>

    <!-- Buscador -->
    <div v-else class="relative">
      <input
        v-model="term"
        type="text"
        placeholder="Buscar por nombre, código o documento"
        class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
        @input="onInput"
        @focus="open"
        @blur="closeSoon"
        @keydown.enter.prevent="pickFirst"
        @keydown.esc="showList = false"
      />

      <ul
        v-if="showList"
        class="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg"
      >
        <li v-if="loading" class="px-3 py-2 text-sm text-gray-500">Buscando…</li>
        <li v-else-if="error" class="px-3 py-2 text-sm text-red-600">{{ error }}</li>
        <li v-else-if="!results.length" class="px-3 py-2 text-sm text-gray-500">Sin resultados</li>
        <template v-else>
          <li
            v-for="r in results"
            :key="r.code"
            class="px-3 py-2 text-sm cursor-pointer hover:bg-primary-50"
            @mousedown.prevent="pick(r)"
          >
            <p class="font-medium text-gray-800 truncate">{{ r.name }}</p>
            <p class="text-xs text-gray-500 truncate">
              {{ r.code }}<span v-if="r.document"> · {{ r.document }}</span>
            </p>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>

<script setup>
/**
 * Referido de la venta (doctor, afiliado). Es opcional y no cambia precios: solo
 * atribuye la venta al código, igual que el `?ref=` de la tienda virtual.
 */
import { ref, onUnmounted } from 'vue';
import { useCartStore } from '../stores/cart';
import { referralsApi } from '../services/referralsApi';

const cartStore = useCartStore();

const term = ref('');
const results = ref([]);
const loading = ref(false);
const error = ref('');
const showList = ref(false);

let timer = null;
let requestSeq = 0;

const search = async () => {
  const seq = ++requestSeq;
  loading.value = true;
  error.value = '';
  try {
    const data = await referralsApi.search(term.value.trim());
    // Una respuesta lenta de una búsqueda vieja no pisa la actual.
    if (seq === requestSeq) results.value = data;
  } catch (e) {
    if (seq === requestSeq) {
      results.value = [];
      error.value = e?.response?.data?.message || 'No se pudieron cargar los referidos';
    }
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
};

// Solo lo que tipea el cajero dispara la búsqueda (no el vaciado al elegir).
const onInput = () => {
  showList.value = true;
  clearTimeout(timer);
  timer = setTimeout(search, 250);
};

const open = () => {
  showList.value = true;
  if (!results.value.length && !loading.value) search();
};

// El blur llega antes que el click en la lista; el mousedown.prevent de cada
// opción lo evita, y esto solo cierra cuando el foco se va de verdad.
const closeSoon = () => {
  setTimeout(() => { showList.value = false; }, 150);
};

const pick = (r) => {
  cartStore.setReferral(r);
  term.value = '';
  results.value = [];
  showList.value = false;
};

const pickFirst = () => {
  if (results.value.length) pick(results.value[0]);
};

const clear = () => {
  cartStore.setReferral(null);
};

onUnmounted(() => clearTimeout(timer));
</script>
