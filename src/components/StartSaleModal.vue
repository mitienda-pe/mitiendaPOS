<template>
  <div v-if="modelValue" class="fixed z-10 inset-0 overflow-y-auto">
    <div class="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
      <div class="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" @click="closeModal"></div>
      <div class="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
        <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
          <div class="sm:flex sm:items-start">
            <div class="w-full">
              <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg leading-6 font-medium text-gray-900">Iniciar Nueva Venta</h3>
                <button
                  @click="closeModal"
                  class="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg class="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <!-- Billing Document Type Selection -->
              <div class="mb-4">
                <label class="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Comprobante
                </label>
                <div class="flex gap-2">
                  <button
                    @click="selectedDocumentType = 'boleta'"
                    :class="[
                      'flex-1 px-4 py-3 rounded-lg border-2 transition-all',
                      selectedDocumentType === 'boleta'
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                    ]"
                  >
                    <div class="font-medium">Boleta</div>
                    <div class="text-xs mt-1">Para consumidor final</div>
                  </button>
                  <button
                    @click="selectedDocumentType = 'factura'"
                    :class="[
                      'flex-1 px-4 py-3 rounded-lg border-2 transition-all',
                      selectedDocumentType === 'factura'
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                    ]"
                  >
                    <div class="font-medium">Factura</div>
                    <div class="text-xs mt-1">RUC obligatorio</div>
                  </button>
                </div>
              </div>

              <!-- Modalidad de entrega -->
              <div v-if="deliveryEnabled" class="mb-4">
                <label class="block text-sm font-medium text-gray-700 mb-2">
                  Modalidad de Entrega
                </label>
                <div class="flex gap-2">
                  <button
                    @click="selectedDeliveryMode = 'mostrador'"
                    :class="[
                      'flex-1 px-4 py-3 rounded-lg border-2 transition-all',
                      selectedDeliveryMode === 'mostrador'
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                    ]"
                  >
                    <div class="font-medium">Mostrador</div>
                    <div class="text-xs mt-1">El cliente se lleva la compra</div>
                  </button>
                  <button
                    @click="selectedDeliveryMode = 'domicilio'"
                    :class="[
                      'flex-1 px-4 py-3 rounded-lg border-2 transition-all',
                      selectedDeliveryMode === 'domicilio'
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                    ]"
                  >
                    <div class="font-medium">Envío a domicilio</div>
                    <div class="text-xs mt-1">Se despacha a su dirección</div>
                  </button>
                </div>
                <p v-if="selectedDeliveryMode === 'domicilio'" class="text-xs text-gray-500 mt-2">
                  Para un envío necesitas identificar al cliente; la dirección se pide en el siguiente paso.
                </p>
              </div>

              <!-- Document Input -->
              <div class="mb-4">
                <label class="block text-sm font-medium text-gray-700 mb-2">
                  Información del Cliente
                  <span v-if="selectedDocumentType === 'factura'" class="text-red-600">*</span>
                  <span v-else class="text-gray-500">(Opcional)</span>
                </label>
                <div class="flex gap-2 items-center">
                  <select
                    v-model="tipoDoc"
                    class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-1/4"
                    @change="handleDocumentChange"
                  >
                    <option value="DNI">DNI</option>
                    <option value="RUC">RUC</option>
                    <!-- Una Factura exige RUC: el CE solo aplica a Boleta. -->
                    <option v-if="selectedDocumentType === 'boleta'" value="CE">Carné de Extranjería</option>
                  </select>
                  <input
                    ref="docInput"
                    v-model="numDoc"
                    type="text"
                    :placeholder="DOC_RULES[tipoDoc].placeholder"
                    :maxlength="DOC_RULES[tipoDoc].maxLength"
                    class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 flex-1"
                    @input="handleDocumentInput"
                    @keyup.enter="searchCustomer"
                  />
                  <button
                    v-if="numDoc"
                    @click="searchCustomer"
                    :disabled="searching"
                    class="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                  >
                    {{ searching ? 'Buscando...' : 'Buscar' }}
                  </button>
                </div>
                <p class="text-xs text-gray-500 mt-1">
                  Ingrese el documento del cliente o haga clic en "Omitir" para continuar sin cliente
                </p>
              </div>

              <!-- Customer Results -->
              <div v-if="customerFound" class="mb-4 p-4 border rounded-lg bg-green-50">
                <div class="flex items-start justify-between mb-2">
                  <div>
                    <p class="text-sm font-medium text-gray-900">
                      {{ customerFound.name || customerFound.razonSocial || `${customerFound.nombres || ''} ${customerFound.apellidos || ''}`.trim() || 'Cliente' }}
                    </p>
                    <p class="text-xs text-gray-600">
                      {{ docLabel(customerFound.document_type) }}: {{ customerFound.document_number || customerFound.numDoc }}
                    </p>
                    <p v-if="customerFound.email || customerFound.correoElectronico" class="text-xs text-gray-600">
                      {{ customerFound.email || customerFound.correoElectronico }}
                    </p>
                    <p v-if="customerFound.phone || customerFound.telefono" class="text-xs text-gray-600">
                      {{ customerFound.phone || customerFound.telefono }}
                    </p>
                  </div>
                  <button
                    @click="clearCustomer"
                    class="text-gray-400 hover:text-gray-600"
                  >
                    <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <!-- Form to complete missing data -->
                <div v-if="!hasCompleteContactInfo" class="mt-3 pt-3 border-t border-green-200">
                  <p class="text-xs text-gray-700 mb-2 font-medium">Complete la información de contacto:</p>
                  <div class="space-y-2">
                    <input
                      v-if="!customerFound.email && !customerFound.correoElectronico"
                      v-model="updateCustomer.email"
                      type="email"
                      placeholder="Correo electrónico (opcional)"
                      class="p-2 border border-green-300 rounded-lg focus:ring-2 focus:ring-green-500 w-full text-sm"
                    />
                    <input
                      v-if="!customerFound.phone && !customerFound.telefono"
                      v-model="updateCustomer.phone"
                      type="tel"
                      placeholder="Teléfono (opcional)"
                      class="p-2 border border-green-300 rounded-lg focus:ring-2 focus:ring-green-500 w-full text-sm"
                    />
                  </div>
                </div>
              </div>

              <!-- Not Found - Create New -->
              <div v-if="showCreateForm" class="mb-4 p-4 border rounded-lg bg-yellow-50">
                <h4 class="text-sm font-medium text-gray-800 mb-2">Cliente no encontrado</h4>
                <p class="text-xs text-gray-600 mb-3">Complete los datos para crear un nuevo cliente:</p>

                <div class="space-y-2">
                  <!-- DNI / CE: Nombres y Apellidos -->
                  <template v-if="tipoDoc !== 'RUC'">
                    <input
                      v-model="newCustomer.nombres"
                      type="text"
                      placeholder="Nombres"
                      class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                      required
                    />
                    <input
                      v-model="newCustomer.apellidos"
                      type="text"
                      placeholder="Apellidos"
                      class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                      required
                    />
                  </template>

                  <!-- RUC: Razón Social -->
                  <template v-else>
                    <input
                      v-model="newCustomer.razonSocial"
                      type="text"
                      placeholder="Razón Social"
                      class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                      required
                    />

                    <!-- Dirección (solo para RUC) -->
                    <input
                      v-model="newCustomer.direccion"
                      type="text"
                      placeholder="Dirección"
                      class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                    />

                    <!-- Ubigeo (grid de 3 columnas) -->
                    <div class="grid grid-cols-3 gap-2">
                      <input
                        v-model="newCustomer.departamento"
                        type="text"
                        placeholder="Departamento"
                        class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                      />
                      <input
                        v-model="newCustomer.provincia"
                        type="text"
                        placeholder="Provincia"
                        class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                      />
                      <input
                        v-model="newCustomer.distrito"
                        type="text"
                        placeholder="Distrito"
                        class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                      />
                    </div>
                  </template>

                  <!-- Email y Teléfono (para ambos tipos) -->
                  <input
                    v-model="newCustomer.correoElectronico"
                    type="email"
                    placeholder="Correo electrónico (opcional)"
                    class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                  />
                  <input
                    v-model="newCustomer.telefono"
                    type="tel"
                    placeholder="Teléfono (opcional)"
                    class="p-2 border rounded-lg focus:ring-2 focus:ring-primary-500 w-full text-sm"
                  />

                  <button
                    @click="createAndSelectCustomer"
                    :disabled="!isNewCustomerValid"
                    class="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                  >
                    Crear y Continuar
                  </button>
                </div>
              </div>

              <!-- Actions -->
              <div class="flex gap-2 mt-4">
                <button
                  @click="skipCustomer"
                  :disabled="selectedDeliveryMode === 'domicilio'"
                  :title="selectedDeliveryMode === 'domicilio' ? 'Un envío a domicilio requiere cliente identificado' : ''"
                  class="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Omitir
                </button>
                <button
                  v-if="customerFound"
                  @click="startWithCustomer"
                  class="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Iniciar Venta
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue';
import { customersApi } from '../services/customersApi';

const props = defineProps({
  modelValue: Boolean,
  // Lo expone pos/access. Solo controla la visibilidad del selector: el servidor
  // vuelve a validarlo al registrar la venta (Order::assertPosDeliveryAllowed).
  deliveryEnabled: { type: Boolean, default: false }
});

const emit = defineEmits(['update:modelValue', 'start']);

const selectedDocumentType = ref('boleta'); // 'boleta' o 'factura'
const selectedDeliveryMode = ref('mostrador'); // 'mostrador' o 'domicilio'
const tipoDoc = ref('DNI');

// Reglas por tipo de documento. `code` es el id de la tabla `documentos`
// (1=DNI, 2=RUC, 5=Carné de Extranjería); el API lo usa también como
// documento del adquirente en la boleta (SUNAT 1/6/4).
// El CE no se consulta en RENIEC/SUNAT y puede llevar letras: 9 a 12
// caracteres alfanuméricos, misma regla que la emisión manual.
const DOC_RULES = {
  DNI: { code: '1', placeholder: '8 dígitos', maxLength: 8, pattern: /^\d{8}$/, error: 'El DNI debe tener 8 dígitos', lookup: true },
  RUC: { code: '2', placeholder: '11 dígitos', maxLength: 11, pattern: /^\d{11}$/, error: 'El RUC debe tener 11 dígitos', lookup: true },
  CE: { code: '5', placeholder: '9 a 12 caracteres', maxLength: 12, pattern: /^[A-Z0-9]{9,12}$/, error: 'El Carné de Extranjería debe tener entre 9 y 12 caracteres alfanuméricos', lookup: false }
};

const docLabel = (type) => {
  const t = String(type ?? '').toLowerCase();
  if (t === '1' || t === 'dni') return 'DNI';
  if (t === '2' || t === '6' || t === 'ruc') return 'RUC';
  if (t === '5' || t === 'ce') return 'CE';
  if (t === '4') return 'Pasaporte';
  return type || 'Doc.';
};
const numDoc = ref('');
const customerFound = ref(null);
const searching = ref(false);
const showCreateForm = ref(false);
const docInput = ref(null);
const lookupData = ref(null); // Store Decolecta lookup data
const updateCustomer = ref({
  email: '',
  phone: ''
});

// Watch for document type changes and adjust tipoDoc accordingly
watch(selectedDocumentType, (newType) => {
  const previous = tipoDoc.value;
  if (newType === 'factura') {
    tipoDoc.value = 'RUC'; // Factura requiere RUC (el CE no aplica)
  } else if (tipoDoc.value === 'RUC') {
    tipoDoc.value = 'DNI'; // Reset to DNI if was RUC
  }
  // Si el tipo cambió (p. ej. CE → RUC), el número tipeado ya no corresponde
  if (tipoDoc.value !== previous) handleDocumentChange();
});

const newCustomer = ref({
  nombres: '',
  apellidos: '',
  razonSocial: '',
  correoElectronico: '',
  telefono: '',
  direccion: '',
  departamento: '',
  provincia: '',
  distrito: '',
  // Ubigeo fiscal (codigo INEI de 6 digitos que devuelve SUNAT). No se edita en el
  // formulario; viaja al API para resolver el ubigeo_id de la direccion.
  ubigeo: ''
});

// Auto-focus on document input when modal opens
watch(() => props.modelValue, (value) => {
  if (value) {
    nextTick(() => {
      docInput.value?.focus();
    });
  }
});

const isNewCustomerValid = computed(() => {
  if (tipoDoc.value !== 'RUC') {
    return newCustomer.value.nombres && newCustomer.value.apellidos;
  } else {
    return newCustomer.value.razonSocial;
  }
});

const hasCompleteContactInfo = computed(() => {
  if (!customerFound.value) return true;
  const hasEmail = customerFound.value.email || customerFound.value.correoElectronico;
  const hasPhone = customerFound.value.phone || customerFound.value.telefono;
  return hasEmail && hasPhone;
});

const handleDocumentChange = () => {
  numDoc.value = '';
  customerFound.value = null;
  showCreateForm.value = false;
};

const handleDocumentInput = () => {
  // DNI/RUC: solo números. CE: letras y números, en mayúsculas.
  numDoc.value = tipoDoc.value === 'CE'
    ? numDoc.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
    : numDoc.value.replace(/\D/g, '');

  // Clear previous results
  customerFound.value = null;
  showCreateForm.value = false;
};

const searchCustomer = async () => {
  if (!numDoc.value) return;

  const rule = DOC_RULES[tipoDoc.value];
  if (!rule.pattern.test(numDoc.value)) {
    alert(rule.error);
    return;
  }

  searching.value = true;
  lookupData.value = null;

  try {
    // Step 1: Search in our database first
    // Use MiTienda internal codes: DNI=1, RUC=2, CE=5
    const documentType = rule.code;
    const searchResponse = await customersApi.searchByDocument(numDoc.value, documentType);

    if (searchResponse.success && searchResponse.found) {
      // Customer exists in our database
      customerFound.value = searchResponse.data;
      showCreateForm.value = false;

      console.log('🎯 [StartSaleModal] Cliente encontrado en BD:');
      console.log('   - customerFound.document_type:', customerFound.value?.document_type);
      console.log('   - tipoDoc seleccionado:', tipoDoc.value);
      console.log('   - selectedDocumentType:', selectedDocumentType.value);
      console.log('   - customerFound completo:', JSON.stringify(customerFound.value, null, 2));
    } else if (!rule.lookup) {
      // CE: no hay padrón que consultar, se piden los datos a mano
      customerFound.value = null;
      showCreateForm.value = true;
      newCustomer.value.nombres = '';
      newCustomer.value.apellidos = '';
      newCustomer.value.razonSocial = '';
      newCustomer.value.correoElectronico = '';
      newCustomer.value.telefono = '';
      newCustomer.value.direccion = '';
      newCustomer.value.departamento = '';
      newCustomer.value.provincia = '';
      newCustomer.value.distrito = '';
      newCustomer.value.ubigeo = '';
    } else {
      // Step 2: Customer not found, lookup in Decolecta API
      const lookupResponse = await customersApi.lookupDocument(
        numDoc.value,
        tipoDoc.value.toLowerCase()
      );

      if (lookupResponse.success) {
        // Found in Decolecta - pre-fill form
        lookupData.value = lookupResponse.data;
        customerFound.value = null;
        showCreateForm.value = true;

        if (tipoDoc.value === 'DNI') {
          newCustomer.value.nombres = lookupData.value.nombres || '';
          newCustomer.value.apellidos = `${lookupData.value.apellidoPaterno || ''} ${lookupData.value.apellidoMaterno || ''}`.trim();
          newCustomer.value.razonSocial = '';
          newCustomer.value.direccion = '';
          newCustomer.value.departamento = '';
          newCustomer.value.provincia = '';
          newCustomer.value.distrito = '';
          newCustomer.value.ubigeo = '';
        } else {
          newCustomer.value.razonSocial = lookupData.value.razonSocial || '';
          newCustomer.value.direccion = lookupData.value.direccion || '';
          newCustomer.value.departamento = lookupData.value.departamento || '';
          newCustomer.value.provincia = lookupData.value.provincia || '';
          newCustomer.value.distrito = lookupData.value.distrito || '';
          newCustomer.value.ubigeo = lookupData.value.ubigeo || '';
          newCustomer.value.nombres = '';
          newCustomer.value.apellidos = '';
        }
        newCustomer.value.correoElectronico = '';
        newCustomer.value.telefono = '';
      } else {
        // Not found in Decolecta either - show empty form
        customerFound.value = null;
        showCreateForm.value = true;
        newCustomer.value.nombres = '';
        newCustomer.value.apellidos = '';
        newCustomer.value.razonSocial = '';
        newCustomer.value.correoElectronico = '';
        newCustomer.value.telefono = '';
        newCustomer.value.direccion = '';
        newCustomer.value.departamento = '';
        newCustomer.value.provincia = '';
        newCustomer.value.distrito = '';
      }
    }
  } catch (error) {
    console.error('Error searching customer:', error);
    alert('Error al buscar el cliente');
  } finally {
    searching.value = false;
  }
};

const createAndSelectCustomer = async () => {
  try {
    const customerData = {
      nombres: newCustomer.value.nombres,
      apellidos: newCustomer.value.apellidos,
      razonSocial: newCustomer.value.razonSocial,
      email: newCustomer.value.correoElectronico,
      telefono: newCustomer.value.telefono,
      numeroDocumento: numDoc.value,
      tipoDocumento: DOC_RULES[tipoDoc.value].code, // MiTienda codes: DNI=1, RUC=2, CE=5
      direccion: newCustomer.value.direccion,
      departamento: newCustomer.value.departamento,
      provincia: newCustomer.value.provincia,
      distrito: newCustomer.value.distrito,
      ubigeo: newCustomer.value.ubigeo
    };

    const response = await customersApi.createCustomer(customerData);

    if (response.success) {
      customerFound.value = response.data;
      showCreateForm.value = false;

      // Auto-start sale after creating customer
      startWithCustomer();
    } else {
      alert(response.error || 'Error al crear el cliente');
    }
  } catch (error) {
    console.error('Error creating customer:', error);
    alert('Error al crear el cliente');
  }
};

const clearCustomer = () => {
  customerFound.value = null;
  numDoc.value = '';
  showCreateForm.value = false;
};

const startWithCustomer = async () => {
  // Validar si es factura y no tiene RUC
  if (selectedDocumentType.value === 'factura' && !customerFound.value) {
    alert('Para emitir una factura es obligatorio seleccionar un cliente con RUC');
    return;
  }

  let customerToSend = customerFound.value;

  // Si se completó información de contacto, actualizar el cliente
  if (!hasCompleteContactInfo.value && (updateCustomer.value.email || updateCustomer.value.phone)) {
    console.log('📝 [StartSaleModal] Actualizando datos de contacto del cliente:', {
      email: updateCustomer.value.email,
      phone: updateCustomer.value.phone
    });

    try {
      const updateData = {};
      if (updateCustomer.value.email) updateData.email = updateCustomer.value.email;
      if (updateCustomer.value.phone) updateData.telefono = updateCustomer.value.phone;

      console.log('📤 [StartSaleModal] Enviando actualización al API...');
      const response = await customersApi.updateCustomer(customerFound.value.id, updateData);

      if (response.success) {
        console.log('✅ [StartSaleModal] Cliente actualizado exitosamente:', response.data);
        // Actualizar los datos del cliente con la respuesta
        customerToSend = response.data;
      } else {
        console.warn('⚠️ [StartSaleModal] Actualización falló, agregando datos manualmente');
        // Continuar de todos modos - los datos se agregarán manualmente
        if (updateCustomer.value.email) {
          customerToSend = { ...customerToSend, email: updateCustomer.value.email };
        }
        if (updateCustomer.value.phone) {
          customerToSend = { ...customerToSend, phone: updateCustomer.value.phone };
        }
      }
    } catch (error) {
      console.error('❌ [StartSaleModal] Error actualizando cliente:', error);
      // Continuar de todos modos - los datos se agregarán manualmente
      if (updateCustomer.value.email) {
        customerToSend = { ...customerToSend, email: updateCustomer.value.email };
      }
      if (updateCustomer.value.phone) {
        customerToSend = { ...customerToSend, phone: updateCustomer.value.phone };
      }
      console.log('📋 [StartSaleModal] Datos agregados manualmente a customerToSend:', customerToSend);
    }
  }

  // NetSuite validation (non-blocking)
  const docNumber = customerToSend?.document_number || customerToSend?.numDoc || numDoc.value;
  if (docNumber) {
    try {
      const nsResult = await customersApi.netSuiteLookup(docNumber);
      if (nsResult.success && nsResult.data?.warnings?.length > 0) {
        const warningMsg = nsResult.data.warnings.join('\n');
        const proceed = confirm(
          `Advertencia NetSuite:\n\n${warningMsg}\n\n¿Desea continuar con la venta?`
        );
        if (!proceed) return;
      }
    } catch (e) {
      console.warn('NetSuite lookup failed, continuing...', e);
    }
  }

  console.log('🚀 [StartSaleModal] Emitiendo evento start con customer:', customerToSend);
  emit('start', {
    customer: customerToSend,
    billingDocumentType: selectedDocumentType.value, // 'boleta' o 'factura'
    deliveryMode: selectedDeliveryMode.value
  });
  closeModal();
};

const skipCustomer = () => {
  // Si es factura, no permitir omitir cliente
  if (selectedDocumentType.value === 'factura') {
    alert('Para emitir una factura es obligatorio ingresar un RUC');
    return;
  }

  // Un envío necesita destinatario y teléfono, y la libreta de direcciones cuelga
  // del cliente: sin cliente identificado no hay a dónde ni a quién despachar.
  if (selectedDeliveryMode.value === 'domicilio') {
    alert('Para un envío a domicilio es obligatorio identificar al cliente');
    return;
  }

  emit('start', {
    customer: null,
    billingDocumentType: selectedDocumentType.value, // siempre 'boleta'
    deliveryMode: 'mostrador'
  });
  closeModal();
};

const closeModal = () => {
  emit('update:modelValue', false);
  resetForm();
};

const resetForm = () => {
  selectedDocumentType.value = 'boleta'; // Reset to default
  selectedDeliveryMode.value = 'mostrador';
  tipoDoc.value = 'DNI';
  numDoc.value = '';
  customerFound.value = null;
  showCreateForm.value = false;
  searching.value = false;
  lookupData.value = null;
  updateCustomer.value = {
    email: '',
    phone: ''
  };
  newCustomer.value = {
    nombres: '',
    apellidos: '',
    razonSocial: '',
    correoElectronico: '',
    telefono: '',
    direccion: '',
    departamento: '',
    provincia: '',
    distrito: ''
  };
};
</script>
