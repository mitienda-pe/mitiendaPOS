<template>
  <div>
    <div class="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-800">Proveedores</h1>
        <p class="text-sm text-gray-500 mt-1">A quién le compras. Se eligen al registrar una compra.</p>
      </div>
      <button
        type="button"
        class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-md whitespace-nowrap"
        @click="abrir(null)"
      >
        Nuevo proveedor
      </button>
    </div>

    <div
      v-if="message"
      :class="['rounded-md px-4 py-3 text-sm mb-4', messageType === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700']"
    >
      {{ message }}
    </div>

    <div class="bg-white rounded-lg shadow-sm p-4 mb-4 flex flex-wrap items-center gap-3">
      <input
        v-model="q"
        type="text"
        placeholder="Buscar por nombre o documento"
        class="flex-1 min-w-[12rem] border border-gray-300 rounded-md px-3 py-2 text-sm"
        @keyup.enter="load"
      />
      <label class="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
        <input v-model="incluirInactivos" type="checkbox" class="rounded text-primary-600 focus:ring-primary-500" @change="load" />
        Ver inactivos
      </label>
      <button type="button" class="text-sm border border-gray-300 rounded-md px-3 py-2 hover:bg-gray-50" @click="load">
        Buscar
      </button>
    </div>

    <div class="bg-white rounded-lg shadow-sm overflow-x-auto">
      <div v-if="loading" class="py-12 text-center text-gray-400">Cargando proveedores…</div>
      <div v-else-if="!items.length" class="py-12 text-center text-gray-500 text-sm">
        {{ q ? 'Ningún proveedor coincide con la búsqueda.' : 'Todavía no hay proveedores.' }}
      </div>
      <table v-else class="min-w-full text-sm">
        <thead class="bg-gray-50 text-gray-600">
          <tr>
            <th class="text-left px-4 py-2 font-medium">Nombre</th>
            <th class="text-left px-4 py-2 font-medium">Documento</th>
            <th class="text-left px-4 py-2 font-medium">Contacto</th>
            <th class="px-4 py-2"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="s in items" :key="s.id" :class="s.activo ? '' : 'text-gray-400'">
            <td class="px-4 py-2">
              {{ s.nombre }}
              <span v-if="!s.activo" class="ml-2 text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">Inactivo</span>
            </td>
            <td class="px-4 py-2 whitespace-nowrap">
              {{ s.numero_documento ? `${s.tipo_documento || ''} ${s.numero_documento}`.trim() : '—' }}
            </td>
            <td class="px-4 py-2">
              {{ [s.contacto, s.telefono, s.email].filter(Boolean).join(' · ') || '—' }}
            </td>
            <td class="px-4 py-2 text-right whitespace-nowrap">
              <button type="button" class="text-primary-600 hover:underline text-sm" @click="abrir(s)">Editar</button>
              <button
                v-if="s.activo"
                type="button"
                class="ml-3 text-red-600 hover:underline text-sm"
                @click="desactivar(s)"
              >
                Desactivar
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Alta / edición -->
    <div v-if="formVisible" class="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div class="px-5 py-4 border-b flex items-center justify-between">
          <h3 class="text-base font-semibold text-gray-800">{{ editId ? 'Editar proveedor' : 'Nuevo proveedor' }}</h3>
          <button type="button" class="text-gray-400 hover:text-gray-600" @click="formVisible = false">✕</button>
        </div>

        <div class="p-5 space-y-3">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Nombre o razón social</label>
            <input v-model="f.nombre" type="text" maxlength="191" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Documento</label>
              <select v-model="f.tipo_documento" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option v-for="t in SUPPLIER_DOCUMENT_TYPES" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
            <div class="col-span-2">
              <label class="block text-sm font-medium text-gray-700 mb-1">Número</label>
              <div class="flex gap-2">
                <input
                  v-model="f.numero_documento"
                  type="text"
                  maxlength="20"
                  :inputmode="consultable ? 'numeric' : 'text'"
                  :placeholder="f.tipo_documento === 'RUC' ? '11 dígitos' : f.tipo_documento === 'DNI' ? '8 dígitos' : 'Opcional'"
                  class="flex-1 min-w-0 border border-gray-300 rounded-md px-3 py-2 text-sm"
                  @keyup.enter="consultar"
                />
                <button
                  v-if="consultable"
                  type="button"
                  class="text-sm border border-gray-300 rounded-md px-3 hover:bg-gray-50 whitespace-nowrap disabled:opacity-50"
                  :disabled="!documentoCompleto || consultando"
                  @click="consultar"
                >
                  {{ consultando ? 'Buscando…' : 'Buscar' }}
                </button>
              </div>
            </div>
          </div>
          <p v-if="lookupMsg" :class="['text-xs -mt-1', lookupMsgType === 'warn' ? 'text-amber-700' : lookupMsgType === 'error' ? 'text-red-600' : 'text-green-700']">
            {{ lookupMsg }}
          </p>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Persona de contacto</label>
              <input v-model="f.contacto" type="text" maxlength="191" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
              <input v-model="f.telefono" type="tel" maxlength="40" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Correo</label>
            <input v-model="f.email" type="email" maxlength="191" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Nota</label>
            <input v-model="f.nota" type="text" maxlength="255" class="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
          <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
        </div>

        <div class="px-5 py-4 border-t flex justify-end gap-3">
          <button type="button" class="text-sm text-gray-600 hover:text-gray-800 px-3 py-2" @click="formVisible = false">Cancelar</button>
          <button
            type="button"
            class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-md disabled:opacity-50"
            :disabled="!f.nombre.trim() || saving"
            @click="guardar"
          >
            {{ saving ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Proveedores desde el POS. Desactivar no borra: las compras viejas siguen
 * mostrando a su proveedor. El API valida RUC (11 dígitos) y DNI (8) y
 * rechaza documentos repetidos.
 */
import { ref, computed, watch, onMounted } from 'vue';
import { suppliersApi, apiError, lookupSupplierDocument, SUPPLIER_DOCUMENT_TYPES } from '../../services/purchasesApi';

const items = ref([]);
const loading = ref(false);
const q = ref('');
const incluirInactivos = ref(false);

const message = ref('');
const messageType = ref('success');

const formVisible = ref(false);
const saving = ref(false);
const formError = ref('');
const editId = ref(null);
const f = ref(emptyForm());

// Consulta a SUNAT/RENIEC (Decolecta): se dispara sola al completar los
// dígitos si el nombre está vacío, o con el botón para reemplazarlo.
const consultando = ref(false);
const lookupMsg = ref('');
const lookupMsgType = ref('ok');
const consultable = computed(() => ['RUC', 'DNI'].includes(f.value.tipo_documento));
const documentoCompleto = computed(() => {
  const n = (f.value.numero_documento || '').replace(/\s+/g, '');
  return (f.value.tipo_documento === 'RUC' && /^\d{11}$/.test(n))
    || (f.value.tipo_documento === 'DNI' && /^\d{8}$/.test(n));
});

async function consultar() {
  if (!consultable.value || !documentoCompleto.value || consultando.value) return;
  consultando.value = true;
  lookupMsg.value = '';
  try {
    const r = await lookupSupplierDocument(f.value.numero_documento.replace(/\s+/g, ''), f.value.tipo_documento);
    if (!r) {
      lookupMsg.value = `No se encontró ese ${f.value.tipo_documento}. Puedes escribir el nombre a mano.`;
      lookupMsgType.value = 'error';
      return;
    }
    f.value.nombre = r.nombre;
    lookupMsg.value = r.alerta || `Datos de ${f.value.tipo_documento === 'RUC' ? 'SUNAT' : 'RENIEC'}.`;
    lookupMsgType.value = r.alerta ? 'warn' : 'ok';
  } catch {
    lookupMsg.value = 'No se pudo consultar el documento. Escribe el nombre a mano.';
    lookupMsgType.value = 'error';
  } finally {
    consultando.value = false;
  }
}

watch(documentoCompleto, (completo) => {
  if (completo && formVisible.value && !f.value.nombre.trim()) consultar();
});

function emptyForm() {
  return { nombre: '', tipo_documento: 'RUC', numero_documento: '', contacto: '', telefono: '', email: '', nota: '' };
}

function notify(text, type = 'success') {
  message.value = text;
  messageType.value = type;
  setTimeout(() => { message.value = ''; }, 5000);
}

async function load() {
  loading.value = true;
  try {
    const data = await suppliersApi.list({ q: q.value.trim(), incluirInactivos: incluirInactivos.value });
    items.value = Array.isArray(data) ? data : data?.items ?? [];
  } catch (e) {
    notify(apiError(e, 'No se pudieron cargar los proveedores'), 'error');
  } finally {
    loading.value = false;
  }
}

function abrir(s) {
  editId.value = s?.id ?? null;
  f.value = s
    ? {
        nombre: s.nombre ?? '',
        tipo_documento: s.tipo_documento || 'RUC',
        numero_documento: s.numero_documento ?? '',
        contacto: s.contacto ?? '',
        telefono: s.telefono ?? '',
        email: s.email ?? '',
        nota: s.nota ?? '',
      }
    : emptyForm();
  formError.value = '';
  lookupMsg.value = '';
  formVisible.value = true;
}

async function guardar() {
  saving.value = true;
  formError.value = '';
  try {
    const payload = { ...f.value };
    if (editId.value) {
      await suppliersApi.update(editId.value, payload);
    } else {
      await suppliersApi.create(payload);
    }
    formVisible.value = false;
    notify(editId.value ? 'Proveedor actualizado.' : 'Proveedor creado.');
    await load();
  } catch (e) {
    formError.value = apiError(e, 'No se pudo guardar el proveedor');
  } finally {
    saving.value = false;
  }
}

async function desactivar(s) {
  if (!window.confirm(`¿Desactivar a ${s.nombre}? Sus compras anteriores no cambian.`)) return;
  try {
    await suppliersApi.deactivate(s.id);
    notify('Proveedor desactivado.');
    await load();
  } catch (e) {
    notify(apiError(e, 'No se pudo desactivar el proveedor'), 'error');
  }
}

onMounted(load);
</script>
