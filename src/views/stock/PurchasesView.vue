<template>
  <div>
    <div class="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-800">Compras</h1>
        <p class="text-sm text-gray-500 mt-1">
          Registra la mercadería que llega con su costo. Al recibir una compra se suma el stock y se
          actualiza el costo promedio de cada producto{{ chargesTax ? ' (sin IGV)' : '' }}.
        </p>
      </div>
      <button
        v-if="!blocked"
        type="button"
        class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-md whitespace-nowrap"
        @click="abrirNueva"
      >
        Nueva compra
      </button>
    </div>

    <div
      v-if="message"
      :class="['rounded-md px-4 py-3 text-sm mb-4', messageType === 'error' ? 'bg-red-50 text-red-700' : messageType === 'warn' ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700']"
    >
      {{ message }}
    </div>

    <div v-if="blocked" class="bg-white rounded-lg shadow-sm p-6 max-w-2xl">
      <h2 class="text-lg font-semibold text-gray-800 mb-2">Compras no disponibles</h2>
      <p class="text-sm text-gray-600">{{ blocked }}</p>
    </div>

    <template v-else>
      <!-- Filtros -->
      <div class="bg-white rounded-lg shadow-sm p-4 mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Estado</label>
          <select v-model="filtroEstado" class="border border-gray-300 rounded-md px-3 py-2 text-sm" @change="aplicarFiltros">
            <option value="">Todos</option>
            <option v-for="(label, value) in PURCHASE_STATUS_LABELS" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="flex-1 min-w-[12rem]">
          <label class="block text-xs font-medium text-gray-600 mb-1">Buscar</label>
          <input
            v-model="filtroQ"
            type="text"
            placeholder="Proveedor o número de comprobante"
            class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            @keyup.enter="aplicarFiltros"
          />
        </div>
        <button type="button" class="text-sm border border-gray-300 rounded-md px-3 py-2 hover:bg-gray-50" @click="aplicarFiltros">
          Buscar
        </button>
      </div>

      <!-- Listado -->
      <div class="bg-white rounded-lg shadow-sm overflow-x-auto">
        <div v-if="loading" class="py-12 text-center text-gray-400">Cargando compras…</div>
        <div v-else-if="!items.length" class="py-12 text-center text-gray-500 text-sm">
          Todavía no hay compras registradas.
        </div>
        <table v-else class="min-w-full text-sm">
          <thead class="bg-gray-50 text-gray-600">
            <tr>
              <th class="text-left px-4 py-2 font-medium">Fecha</th>
              <th class="text-left px-4 py-2 font-medium">Comprobante</th>
              <th class="text-left px-4 py-2 font-medium">Proveedor</th>
              <th class="text-left px-4 py-2 font-medium">Almacén</th>
              <th class="text-right px-4 py-2 font-medium">Unid.</th>
              <th class="text-right px-4 py-2 font-medium">Total</th>
              <th class="text-left px-4 py-2 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr
              v-for="c in items"
              :key="c.id"
              class="hover:bg-gray-50 cursor-pointer"
              @click="abrirDetalle(c.id)"
            >
              <td class="px-4 py-2 text-gray-600 whitespace-nowrap">{{ c.fecha_emision }}</td>
              <td class="px-4 py-2 text-gray-800">{{ comprobante(c) }}</td>
              <td class="px-4 py-2 text-gray-700">{{ c.proveedor || '—' }}</td>
              <td class="px-4 py-2 text-gray-700">{{ c.almacen || '—' }}</td>
              <td class="px-4 py-2 text-right text-gray-700">{{ c.unidades_total }}</td>
              <td class="px-4 py-2 text-right font-semibold text-gray-800">{{ formatCurrency(c.total) }}</td>
              <td class="px-4 py-2">
                <span :class="['inline-block px-2 py-0.5 rounded text-xs', estadoClass(c.estado)]">
                  {{ PURCHASE_STATUS_LABELS[c.estado] || c.estado }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="totalPages > 1" class="flex items-center justify-between px-4 py-3 border-t text-sm">
          <span class="text-gray-500">Página {{ page }} de {{ totalPages }}</span>
          <div class="flex gap-2">
            <button type="button" class="px-3 py-1 border rounded disabled:opacity-40" :disabled="page <= 1" @click="irA(page - 1)">Anterior</button>
            <button type="button" class="px-3 py-1 border rounded disabled:opacity-40" :disabled="page >= totalPages" @click="irA(page + 1)">Siguiente</button>
          </div>
        </div>
      </div>
    </template>

    <!-- Nueva compra -->
    <div v-if="formVisible" class="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div class="px-5 py-4 border-b flex items-center justify-between">
          <h3 class="text-base font-semibold text-gray-800">Nueva compra</h3>
          <button type="button" class="text-gray-400 hover:text-gray-600" @click="formVisible = false">✕</button>
        </div>

        <div class="p-5 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Proveedor</label>
              <div class="flex gap-2">
                <select v-model="fProveedor" class="flex-1 min-w-0 border border-gray-300 rounded-md px-3 py-2 text-sm">
                  <option :value="null">Sin proveedor</option>
                  <option v-for="s in suppliers" :key="s.id" :value="s.id">
                    {{ s.nombre }}{{ s.numero_documento ? ` · ${s.numero_documento}` : '' }}
                  </option>
                </select>
                <button
                  type="button"
                  class="text-sm border border-gray-300 rounded-md px-3 hover:bg-gray-50 whitespace-nowrap"
                  @click="quickVisible = !quickVisible"
                >
                  + Nuevo
                </button>
              </div>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Almacén</label>
              <select v-model.number="fAlmacen" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option v-for="w in warehouses" :key="w.id" :value="w.id">{{ w.nombre }}</option>
              </select>
            </div>
          </div>

          <!-- Alta rápida de proveedor -->
          <div v-if="quickVisible" class="rounded-lg border border-gray-200 p-3 space-y-2">
            <p class="text-xs font-medium text-gray-600">Nuevo proveedor</p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input v-model="qNombre" type="text" maxlength="150" placeholder="Nombre o razón social" class="sm:col-span-2 border border-gray-300 rounded-md px-3 py-2 text-sm" />
              <input v-model="qRuc" type="text" inputmode="numeric" maxlength="11" placeholder="RUC (opcional)" class="border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
            <p v-if="qBuscando" class="text-xs text-gray-500">Buscando el RUC en SUNAT…</p>
            <p v-else-if="qLookupMsg" :class="['text-xs', qLookupWarn ? 'text-amber-700' : 'text-green-700']">{{ qLookupMsg }}</p>
            <div class="flex justify-end gap-2">
              <button type="button" class="text-sm text-gray-600 px-3 py-1.5" @click="quickVisible = false">Cancelar</button>
              <button
                type="button"
                class="bg-primary-600 hover:bg-primary-700 text-white text-sm px-3 py-1.5 rounded-md disabled:opacity-50"
                :disabled="!qNombre.trim() || quickSaving"
                @click="crearProveedor"
              >
                {{ quickSaving ? 'Guardando…' : 'Agregar' }}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="col-span-2 sm:col-span-1">
              <label class="block text-sm font-medium text-gray-700 mb-1">Comprobante</label>
              <select v-model="fTipoDoc" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option v-for="t in PURCHASE_DOCUMENT_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Serie</label>
              <input v-model="fSerie" type="text" maxlength="10" placeholder="F001" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Número</label>
              <input v-model="fNumero" type="text" maxlength="20" placeholder="123" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
            <div class="col-span-2 sm:col-span-1">
              <label class="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
              <input v-model="fFecha" type="date" :max="hoy" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
          </div>

          <label v-if="chargesTax" class="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input v-model="fIncluyeIgv" type="checkbox" class="rounded text-primary-600 focus:ring-primary-500" />
            Los costos que tipeo incluyen IGV ({{ taxRatePct }} %)
          </label>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Productos</label>
            <InventoryLineItems
              v-model="fLineas"
              :almacen-id="fAlmacen"
              with-cost
              cost-required
              :cost-label="!chargesTax ? 'Costo' : fIncluyeIgv ? 'Costo con IGV' : 'Costo sin IGV'"
              :check-available="false"
            />
            <p v-if="lineasSinCosto > 0" class="text-xs text-amber-700 mt-2">
              Falta el costo en {{ lineasSinCosto }} línea(s). Si fue un obsequio, pon 0.
            </p>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Nota</label>
            <input v-model="fNota" type="text" maxlength="500" placeholder="Opcional" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>

          <dl class="text-sm ml-auto w-64 space-y-1">
            <div class="flex justify-between"><dt class="text-gray-500">Subtotal</dt><dd>{{ formatCurrency(preview.subtotal) }}</dd></div>
            <div v-if="chargesTax" class="flex justify-between"><dt class="text-gray-500">IGV</dt><dd>{{ formatCurrency(preview.igv) }}</dd></div>
            <div class="flex justify-between font-semibold text-gray-800 border-t pt-1"><dt>Total</dt><dd>{{ formatCurrency(preview.total) }}</dd></div>
          </dl>
        </div>

        <div class="px-5 py-4 border-t flex flex-wrap justify-end gap-3">
          <button type="button" class="text-sm text-gray-600 hover:text-gray-800 px-3 py-2" @click="formVisible = false">Cancelar</button>
          <button
            type="button"
            class="text-sm border border-primary-500 text-primary-600 hover:bg-primary-50 px-4 py-2 rounded-md disabled:opacity-50"
            :disabled="!puedeGuardar || guardando"
            @click="guardar(false)"
          >
            Guardar borrador
          </button>
          <button
            type="button"
            class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-md disabled:opacity-50"
            :disabled="!puedeGuardar || guardando"
            @click="guardar(true)"
          >
            {{ guardando ? 'Guardando…' : 'Registrar y recibir' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Detalle -->
    <div v-if="detalleVisible" class="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div class="px-5 py-4 border-b flex items-center justify-between">
          <h3 class="text-base font-semibold text-gray-800">
            Compra #{{ detalle?.id }}
            <span v-if="detalle" :class="['ml-2 inline-block px-2 py-0.5 rounded text-xs align-middle', estadoClass(detalle.estado)]">
              {{ PURCHASE_STATUS_LABELS[detalle.estado] }}
            </span>
          </h3>
          <button type="button" class="text-gray-400 hover:text-gray-600" @click="detalleVisible = false">✕</button>
        </div>

        <div v-if="detalleLoading" class="py-12 text-center text-gray-400">Cargando…</div>
        <div v-else-if="detalle" class="p-5 space-y-4">
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div><p class="text-gray-500 text-xs">Proveedor</p><p class="text-gray-800">{{ detalle.proveedor || '—' }}</p></div>
            <div><p class="text-gray-500 text-xs">Comprobante</p><p class="text-gray-800">{{ comprobante(detalle) }}</p></div>
            <div><p class="text-gray-500 text-xs">Fecha</p><p class="text-gray-800">{{ detalle.fecha_emision }}</p></div>
            <div><p class="text-gray-500 text-xs">Almacén</p><p class="text-gray-800">{{ detalle.almacen || '—' }}</p></div>
          </div>

          <div class="border border-gray-200 rounded-lg overflow-x-auto">
            <table class="min-w-full text-sm">
              <thead class="bg-gray-50 text-gray-600">
                <tr>
                  <th class="text-left px-3 py-2 font-medium">Producto</th>
                  <th class="text-right px-3 py-2 font-medium">Cant.</th>
                  <th class="text-right px-3 py-2 font-medium">Costo unit.{{ chargesTax ? ' (sin IGV)' : '' }}</th>
                  <th class="text-left px-3 py-2 font-medium">Costo promedio</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-for="l in detalle.lineas" :key="l.id">
                  <td class="px-3 py-2">
                    <p class="text-gray-800">{{ l.producto || `#${l.producto_id}` }}</p>
                    <p class="text-xs text-gray-500">{{ l.sku || 'sin SKU' }}</p>
                  </td>
                  <td class="px-3 py-2 text-right">{{ l.cantidad }}</td>
                  <td class="px-3 py-2 text-right">{{ formatCurrency(l.costo_unitario) }}</td>
                  <td class="px-3 py-2 text-gray-600 whitespace-nowrap">
                    <template v-if="l.costo_resultante != null">
                      {{ l.costo_anterior != null ? formatCurrency(l.costo_anterior) : '—' }} →
                      <strong class="text-gray-800">{{ formatCurrency(l.costo_resultante) }}</strong>
                    </template>
                    <span v-else class="text-gray-400">al recibir</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <dl class="text-sm ml-auto w-64 space-y-1">
            <div class="flex justify-between"><dt class="text-gray-500">Subtotal</dt><dd>{{ formatCurrency(detalle.subtotal) }}</dd></div>
            <div v-if="detalle.igv > 0" class="flex justify-between"><dt class="text-gray-500">IGV</dt><dd>{{ formatCurrency(detalle.igv) }}</dd></div>
            <div class="flex justify-between font-semibold text-gray-800 border-t pt-1"><dt>Total</dt><dd>{{ formatCurrency(detalle.total) }}</dd></div>
          </dl>

          <p v-if="detalle.nota" class="text-sm text-gray-600">Nota: {{ detalle.nota }}</p>
          <p v-if="detalle.anulada_motivo" class="text-sm text-red-600">Motivo de anulación: {{ detalle.anulada_motivo }}</p>

          <!-- Anular -->
          <div v-if="anularVisible" class="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
            <p class="text-sm text-red-700">
              {{ detalle.estado === 'recibida'
                ? 'Se descontará el stock que entró y se revertirá el costo promedio.'
                : 'El borrador quedará anulado.' }}
            </p>
            <input v-model="anularMotivo" type="text" maxlength="191" placeholder="Motivo (opcional)" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            <p v-if="faltantes.length" class="text-xs text-red-700">
              No hay stock suficiente para anular (ya se vendió parte):
              <span v-for="f in faltantes" :key="`${f.producto_id}:${f.productoatributo_id}`" class="block">
                {{ nombreLinea(f) }}: hacen falta {{ f.requerido }}, hay {{ f.disponible }}
              </span>
            </p>
          </div>
        </div>

        <div v-if="detalle && detalle.estado !== 'anulada'" class="px-5 py-4 border-t flex flex-wrap justify-end gap-3">
          <button
            v-if="!anularVisible"
            type="button"
            class="text-sm text-red-600 hover:bg-red-50 border border-red-200 px-4 py-2 rounded-md"
            @click="anularVisible = true"
          >
            Anular
          </button>
          <button
            v-else
            type="button"
            class="text-sm bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md disabled:opacity-50"
            :disabled="accionando"
            @click="anular"
          >
            Confirmar anulación
          </button>
          <button
            v-if="detalle.estado === 'borrador'"
            type="button"
            class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-md disabled:opacity-50"
            :disabled="accionando"
            @click="recibir"
          >
            {{ accionando ? 'Recibiendo…' : 'Recibir mercadería' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Compras desde el POS: lo que llegó del proveedor, con costo y comprobante.
 * Mismo API que el backoffice. Los borradores se reciben o anulan aquí; para
 * editarlos, el backoffice.
 *
 * El almacén por defecto es el de la sucursal del turno activo.
 */
import { ref, computed, watch, onMounted } from 'vue';
import InventoryLineItems from '../../components/inventory/InventoryLineItems.vue';
import { useShiftStore } from '../../stores/shift';
import { storeApi } from '../../services/storeApi';
import { formatCurrency } from '../../utils/formatters';
import {
  purchasesApi,
  suppliersApi,
  apiError,
  lookupSupplierDocument,
  PURCHASE_DOCUMENT_TYPES,
  PURCHASE_STATUS_LABELS,
} from '../../services/purchasesApi';

const shiftStore = useShiftStore();

const blocked = ref(null);
const chargesTax = ref(true);
const taxRatePct = ref(18);

const items = ref([]);
const loading = ref(false);
const page = ref(1);
const totalPages = ref(1);
const filtroEstado = ref('');
const filtroQ = ref('');

const warehouses = ref([]);
const defaultWarehouse = ref(null);
const suppliers = ref([]);

const message = ref('');
const messageType = ref('success');

// Formulario
const formVisible = ref(false);
const guardando = ref(false);
const fProveedor = ref(null);
const fAlmacen = ref(null);
const fTipoDoc = ref('factura');
const fSerie = ref('');
const fNumero = ref('');
const fFecha = ref('');
const fIncluyeIgv = ref(true);
const fNota = ref('');
const fLineas = ref([]);

const quickVisible = ref(false);
const quickSaving = ref(false);
const qNombre = ref('');
const qRuc = ref('');
const qBuscando = ref(false);
const qLookupMsg = ref('');
const qLookupWarn = ref(false);

// Al completar los 11 dígitos, trae la razón social de SUNAT (Decolecta).
watch(qRuc, async (ruc) => {
  qLookupMsg.value = '';
  if (!/^\d{11}$/.test(ruc.trim())) return;
  qBuscando.value = true;
  try {
    const r = await lookupSupplierDocument(ruc.trim(), 'RUC');
    if (qRuc.value.trim() !== ruc.trim()) return; // cambió mientras buscaba
    if (r) {
      qNombre.value = r.nombre;
      qLookupMsg.value = r.alerta || 'Razón social de SUNAT.';
      qLookupWarn.value = !!r.alerta;
    } else {
      qLookupMsg.value = 'No se encontró ese RUC; escribe el nombre a mano.';
      qLookupWarn.value = true;
    }
  } catch {
    qLookupMsg.value = 'No se pudo consultar SUNAT; escribe el nombre a mano.';
    qLookupWarn.value = true;
  } finally {
    qBuscando.value = false;
  }
});

// Detalle
const detalleVisible = ref(false);
const detalleLoading = ref(false);
const detalle = ref(null);
const accionando = ref(false);
const anularVisible = ref(false);
const anularMotivo = ref('');
const faltantes = ref([]);

const hoy = computed(() => localDate(new Date()));
const taxRate = computed(() => (chargesTax.value ? taxRatePct.value / 100 : 0));
const lineasSinCosto = computed(() => fLineas.value.filter((l) => l.costo == null).length);
const puedeGuardar = computed(
  () => fLineas.value.length > 0 && lineasSinCosto.value === 0 && !!fAlmacen.value && !!fFecha.value
);

/** Montos que calculará el API, para verlos antes de guardar. */
const preview = computed(() => {
  let subtotal = 0;
  for (const l of fLineas.value) {
    const costo = l.costo ?? 0;
    const sinIgv = fIncluyeIgv.value && taxRate.value > 0 ? costo / (1 + taxRate.value) : costo;
    subtotal += sinIgv * l.cantidad;
  }
  const igv = subtotal * taxRate.value;
  return { subtotal, igv, total: subtotal + igv };
});

function localDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function notify(text, type = 'success') {
  message.value = text;
  messageType.value = type;
  setTimeout(() => { message.value = ''; }, 6000);
}

function comprobante(c) {
  const tipo = PURCHASE_DOCUMENT_TYPES.find((t) => t.value === c.comprobante_tipo)?.label ?? '';
  const num = [c.comprobante_serie, c.comprobante_numero].filter(Boolean).join('-');
  return [tipo, num].filter(Boolean).join(' ') || '—';
}

function estadoClass(estado) {
  if (estado === 'recibida') return 'bg-green-50 text-green-700';
  if (estado === 'anulada') return 'bg-red-50 text-red-700';
  return 'bg-amber-50 text-amber-700';
}

function nombreLinea(f) {
  const l = detalle.value?.lineas?.find(
    (x) => x.producto_id === f.producto_id && x.productoatributo_id === f.productoatributo_id
  );
  return l?.producto || `#${f.producto_id}`;
}

function shiftWarehouseId() {
  const id = Number(shiftStore.activeShift?.tiendadireccion_id);
  return Number.isFinite(id) && id > 0 ? id : null;
}

async function loadConfig() {
  try {
    const cfg = await storeApi.getConfig();
    chargesTax.value = cfg?.tax_regime?.cobra_igv ?? true;
  } catch {
    chargesTax.value = true;
  }
}

async function loadList() {
  loading.value = true;
  try {
    const data = await purchasesApi.list({ estado: filtroEstado.value, q: filtroQ.value.trim(), page: page.value });
    items.value = data?.items ?? [];
    totalPages.value = data?.pagination?.total_pages ?? 1;
  } catch (e) {
    if (e?.response?.status === 403) {
      blocked.value = apiError(e, 'Tu tienda no puede registrar compras desde aquí.');
      return;
    }
    notify(apiError(e, 'No se pudieron cargar las compras'), 'error');
  } finally {
    loading.value = false;
  }
}

async function loadWarehouses() {
  try {
    const data = await purchasesApi.warehouses();
    warehouses.value = data?.items ?? [];
    defaultWarehouse.value = data?.default_id || warehouses.value[0]?.id || null;
  } catch {
    warehouses.value = [];
  }
}

async function loadSuppliers() {
  try {
    const data = await suppliersApi.list();
    suppliers.value = Array.isArray(data) ? data : data?.items ?? [];
  } catch {
    suppliers.value = [];
  }
}

function aplicarFiltros() {
  page.value = 1;
  loadList();
}

function irA(p) {
  page.value = p;
  loadList();
}

function abrirNueva() {
  fProveedor.value = null;
  const turno = shiftWarehouseId();
  fAlmacen.value = warehouses.value.some((w) => w.id === turno) ? turno : defaultWarehouse.value;
  fTipoDoc.value = 'factura';
  fSerie.value = '';
  fNumero.value = '';
  fFecha.value = hoy.value;
  fIncluyeIgv.value = chargesTax.value;
  fNota.value = '';
  fLineas.value = [];
  quickVisible.value = false;
  formVisible.value = true;
}

async function crearProveedor() {
  const ruc = qRuc.value.trim();
  if (ruc && !/^\d{11}$/.test(ruc)) {
    notify('El RUC debe tener 11 dígitos', 'error');
    return;
  }
  quickSaving.value = true;
  try {
    const nuevo = await suppliersApi.create({
      nombre: qNombre.value.trim(),
      tipo_documento: ruc ? 'RUC' : null,
      numero_documento: ruc || null,
    });
    await loadSuppliers();
    fProveedor.value = nuevo?.id ?? null;
    qNombre.value = '';
    qRuc.value = '';
    qLookupMsg.value = '';
    quickVisible.value = false;
  } catch (e) {
    notify(apiError(e, 'No se pudo crear el proveedor'), 'error');
  } finally {
    quickSaving.value = false;
  }
}

async function guardar(recibir) {
  if (!puedeGuardar.value) return;
  guardando.value = true;
  try {
    await purchasesApi.create({
      proveedor_id: fProveedor.value,
      almacen_id: fAlmacen.value,
      comprobante_tipo: fTipoDoc.value,
      comprobante_serie: fSerie.value.trim().toUpperCase() || null,
      comprobante_numero: fNumero.value.trim() || null,
      fecha_emision: fFecha.value,
      precios_incluyen_igv: chargesTax.value && fIncluyeIgv.value,
      nota: fNota.value.trim() || null,
      recibir,
      items: fLineas.value.map((l) => ({
        producto_id: l.producto_id,
        productoatributo_id: l.productoatributo_id || 0,
        cantidad: l.cantidad,
        costo_unitario: l.costo,
      })),
    });
    formVisible.value = false;
    notify(recibir ? 'Compra registrada: el stock y el costo ya se actualizaron.' : 'Borrador guardado.');
    page.value = 1;
    await loadList();
  } catch (e) {
    notify(apiError(e, 'No se pudo guardar la compra'), 'error');
  } finally {
    guardando.value = false;
  }
}

async function abrirDetalle(id) {
  detalleVisible.value = true;
  detalleLoading.value = true;
  anularVisible.value = false;
  anularMotivo.value = '';
  faltantes.value = [];
  try {
    detalle.value = await purchasesApi.get(id);
  } catch (e) {
    detalleVisible.value = false;
    notify(apiError(e, 'No se pudo abrir la compra'), 'error');
  } finally {
    detalleLoading.value = false;
  }
}

async function recibir() {
  accionando.value = true;
  try {
    detalle.value = await purchasesApi.receive(detalle.value.id);
    notify('Mercadería recibida: el stock y el costo ya se actualizaron.');
    await loadList();
  } catch (e) {
    notify(apiError(e, 'No se pudo recibir la compra'), 'error');
  } finally {
    accionando.value = false;
  }
}

async function anular() {
  accionando.value = true;
  faltantes.value = [];
  try {
    detalle.value = await purchasesApi.void(detalle.value.id, anularMotivo.value.trim());
    anularVisible.value = false;
    notify('Compra anulada.');
    await loadList();
  } catch (e) {
    const f = e?.response?.data?.data?.faltantes;
    if (Array.isArray(f) && f.length) {
      faltantes.value = f;
    } else {
      notify(apiError(e, 'No se pudo anular la compra'), 'error');
    }
  } finally {
    accionando.value = false;
  }
}

onMounted(async () => {
  await Promise.all([loadConfig(), loadList()]);
  if (blocked.value) return;
  await Promise.all([loadWarehouses(), loadSuppliers()]);
});
</script>
