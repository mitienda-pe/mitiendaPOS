<template>
  <div v-if="modelValue" class="fixed z-50 inset-0 overflow-y-auto">
    <div class="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
      <div class="fixed inset-0 bg-black bg-opacity-50 transition-opacity" @click="closeModal"></div>
      <span class="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
      <div
        class="inline-block align-middle bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:max-w-lg sm:w-full">
        <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
          <div class="sm:flex sm:items-start">
            <div class="w-full">
              <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg leading-6 font-medium text-gray-900">Añadir Pago</h3>
                <button @click="closeModal" class="text-gray-400 hover:text-gray-500 focus:outline-none">
                  <svg class="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <!-- Resumen de la venta -->
              <div class="mb-4 p-3 bg-gray-50 rounded-lg">
                <div class="flex justify-between mb-2">
                  <span class="font-medium">Total original:</span>
                  <span class="font-bold text-lg">{{ formatCurrency(total) }}</span>
                </div>
                <!-- 🔧 FIX: Mostrar redondeo SOLO si hay pago en efectivo aplicado O si el método seleccionado es efectivo -->
                <div v-if="roundingToDisplay !== 0" class="flex justify-between mb-2 text-xs border-t border-dashed border-gray-300 pt-1">
                  <span>{{ roundingToDisplay > 0 ? 'Redondeo (+):' : 'Redondeo (-):' }}</span>
                  <span :class="roundingToDisplay > 0 ? 'text-red-600' : 'text-green-600'">
                    {{ formatCurrency(Math.abs(roundingToDisplay)) }}
                  </span>
                </div>
                <div class="flex justify-between mb-2" :class="roundingToDisplay !== 0 ? 'border-t border-gray-300 pt-2' : ''">
                  <span class="font-medium">Total a pagar:</span>
                  <span class="font-bold text-lg">{{ formatCurrency(totalToPayDisplay) }}</span>
                </div>
                <div class="flex justify-between mb-2 border-t border-gray-300 pt-2">
                  <span class="font-medium">Saldo pendiente:</span>
                  <span class="font-bold text-lg" :class="remainingAmount === 0 ? 'text-green-600' : 'text-red-600'">
                    {{ formatCurrency(remainingAmountDisplay) }}
                  </span>
                </div>
                <div v-if="customer" class="text-sm text-gray-600">
                  Cliente: {{ customer.name }}
                </div>
              </div>

              <!-- Selección de método de pago -->
              <div class="mb-4">
                <div class="font-medium mb-2">Método de pago:</div>
                <div class="grid grid-cols-3 gap-3">
                  <button @click="selectPaymentMethod('efectivo')" :disabled="!isMethodVisible('efectivo')"
                    :title="isMethodVisible('efectivo') ? undefined : disabledMethodHint('efectivo')" :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    !isMethodVisible('efectivo')
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      : paymentMethod === 'efectivo'
                      ? 'bg-green-600 text-white'
                      : 'bg-green-100 hover:bg-green-200 text-green-800'
                  ]">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="2" y="6" width="20" height="12" rx="2"></rect>
                      <circle cx="12" cy="12" r="2"></circle>
                      <path d="M6 12h.01M18 12h.01"></path>
                    </svg>
                    <span class="truncate" :title="isMethodVisible('efectivo') ? methodLabel('efectivo', 'Efectivo') : undefined">{{ methodLabel('efectivo', 'Efectivo') }}</span>
                  </button>
                  <button @click="selectPaymentMethod('tarjeta')" :disabled="!isMethodVisible('tarjeta')"
                    :title="isMethodVisible('tarjeta') ? undefined : disabledMethodHint('tarjeta')" :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    !isMethodVisible('tarjeta')
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      : paymentMethod === 'tarjeta'
                      ? 'bg-primary-600 text-white'
                      : 'bg-primary-100 hover:bg-primary-200 text-primary-800'
                  ]">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                      <line x1="1" y1="10" x2="23" y2="10"></line>
                    </svg>
                    <span class="truncate" :title="isMethodVisible('tarjeta') ? methodLabel('tarjeta', 'Tarjeta') : undefined">{{ methodLabel('tarjeta', 'Tarjeta') }}</span>
                  </button>
                  <button @click="selectPaymentMethod('banco')" :disabled="!isMethodVisible('banco')"
                    :title="isMethodVisible('banco') ? undefined : disabledMethodHint('banco')" :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    !isMethodVisible('banco')
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      : paymentMethod === 'banco'
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-100 hover:bg-blue-200 text-blue-800'
                  ]">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="12" y1="1" x2="12" y2="3"></line>
                      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                      <line x1="12" y1="21" x2="12" y2="23"></line>
                    </svg>
                    <span class="truncate" :title="isMethodVisible('banco') ? methodLabel('banco', 'Transferencia') : undefined">{{ methodLabel('banco', 'Transferencia') }}</span>
                  </button>
                  <button @click="selectPaymentMethod('nota_credito')" disabled :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                  ]">

                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                      <polyline points="10 9 9 9 8 9" />
                    </svg>

                    Nota C.
                  </button>
                  <button @click="selectPaymentMethod('qr')" :disabled="!isMethodVisible('qr')"
                    :title="isMethodVisible('qr') ? undefined : disabledMethodHint('qr')" :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    !isMethodVisible('qr')
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      : paymentMethod === 'qr'
                      ? 'bg-purple-600 text-white'
                      : 'bg-purple-100 hover:bg-purple-200 text-purple-800'
                  ]">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                      <rect x="7" y="7" width="3" height="3"></rect>
                      <rect x="14" y="7" width="3" height="3"></rect>
                      <rect x="7" y="14" width="3" height="3"></rect>
                      <rect x="14" y="14" width="3" height="3"></rect>
                    </svg>
                    <span class="truncate" :title="isMethodVisible('qr') ? methodLabel('qr', 'Pago con QR') : undefined">{{ methodLabel('qr', 'Pago con QR') }}</span>
                  </button>
                  <button v-if="isMethodVisible('kasnet-qr')" @click="selectPaymentMethod('kasnet-qr')" :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    paymentMethod === 'kasnet-qr'
                      ? 'bg-purple-600 text-white'
                      : 'bg-purple-100 hover:bg-purple-200 text-purple-800'
                  ]">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                      <rect x="7" y="7" width="3" height="3"></rect>
                      <rect x="14" y="7" width="3" height="3"></rect>
                      <rect x="7" y="14" width="3" height="3"></rect>
                      <rect x="14" y="14" width="3" height="3"></rect>
                    </svg>
                    <span class="truncate" :title="methodLabel('kasnet-qr', 'Kasnet QR')">{{ methodLabel('kasnet-qr', 'Kasnet QR') }}</span>
                  </button>
                  <button v-if="isMethodVisible('ligo-qr')" @click="selectPaymentMethod('ligo-qr')" :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    paymentMethod === 'ligo-qr'
                      ? 'bg-purple-600 text-white'
                      : 'bg-purple-100 hover:bg-purple-200 text-purple-800'
                  ]">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                      <rect x="7" y="7" width="3" height="3"></rect>
                      <rect x="14" y="7" width="3" height="3"></rect>
                      <rect x="7" y="14" width="3" height="3"></rect>
                      <rect x="14" y="14" width="3" height="3"></rect>
                    </svg>
                    <span class="truncate" :title="methodLabel('ligo-qr', 'Ligo QR')">{{ methodLabel('ligo-qr', 'Ligo QR') }}</span>
                  </button>
                  <button @click="selectPaymentMethod('credito')" disabled :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                  ]">

                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                      <path d="M7 21h10" />
                      <path d="M12 3v18" />
                      <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
                    </svg>

                    Crédito
                  </button>
                  <button @click="selectPaymentMethod('giftcard')" disabled :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                  ]">

                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="8" width="18" height="4" rx="1" />
                      <path d="M12 8v13" />
                      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
                      <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
                    </svg>

                    Gift Card
                  </button>
                  <button @click="selectPaymentMethod('puntos')" disabled :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                  ]">

                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                      <path d="M4 22h16" />
                      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                    </svg>

                    Puntos
                  </button>
                  <!-- Link de pago de Mercado Pago (método 'mercadopago'). Queda apagado
                       si la tienda no tiene la pasarela configurada. -->
                  <button @click="selectPaymentMethod('mercadopago')" :disabled="!isMethodVisible('mercadopago')"
                    :title="isMethodVisible('mercadopago') ? 'Link de pago de Mercado Pago' : 'Configura Mercado Pago en las pasarelas de la tienda para cobrar con link'"
                    :class="[
                    'btn flex items-center justify-center min-w-0 px-2 py-3 rounded-lg transition-colors duration-200',
                    !isMethodVisible('mercadopago')
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      : paymentMethod === 'mercadopago'
                        ? 'bg-primary-600 text-white'
                        : 'bg-primary-100 hover:bg-primary-200 text-primary-800'
                  ]">

                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>

                    Link
                  </button>
                </div>
              </div>

              <div v-if="paymentMethod" class="mb-4 p-3 border rounded-lg">
                <!-- Campos específicos según el método de pago -->
                <div v-if="paymentMethod === 'efectivo'" class="mb-3">
                  <!-- Sugerencias de montos óptimos -->
                  <div v-if="paymentSuggestions.length > 0" class="mb-3 p-2 bg-primary-50 border border-primary-200 rounded-lg">
                    <div class="text-xs font-medium text-primary-900 mb-2 flex items-center">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="M12 16v-4"></path>
                        <path d="M12 8h.01"></path>
                      </svg>
                      Montos sugeridos (minimiza vuelto):
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                      <button
                        v-for="(suggestion, index) in paymentSuggestions.slice(0, 6)"
                        :key="index"
                        @click="applySuggestion(suggestion)"
                        tabindex="-1"
                        :class="[
                          'px-2 py-1 text-xs rounded transition-colors',
                          suggestion.optimal
                            ? 'bg-green-100 hover:bg-green-200 border border-green-400 text-green-900 font-medium'
                            : 'bg-white hover:bg-gray-100 border border-gray-300 text-gray-700'
                        ]"
                        type="button"
                      >
                        <div class="font-medium">S/ {{ suggestion.amount.toFixed(2) }}</div>
                        <div class="text-[10px] leading-tight" :class="suggestion.optimal ? 'text-green-700' : 'text-gray-500'">
                          {{ suggestion.change === 0 ? 'Exacto' : `Vuelto: ${suggestion.change.toFixed(2)}` }}
                        </div>
                      </button>
                    </div>
                  </div>

                  <RightToLeftMoneyInput v-model="cashAmount" label="Monto Entregado"
                    helpText="Ingrese el monto entregado por el cliente" />

                  <!-- Validaciones y advertencias -->
                  <div v-if="cashValidation && cashAmount > 0" class="mt-2">
                    <!-- Errores -->
                    <div v-if="cashValidation.errors.length > 0" class="text-xs text-red-600 mb-1">
                      <div v-for="(error, idx) in cashValidation.errors" :key="idx" class="flex items-start">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 mr-1 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <circle cx="12" cy="12" r="10"></circle>
                          <line x1="12" y1="8" x2="12" y2="12"></line>
                          <line x1="12" y1="16" x2="12.01" y2="16"></line>
                        </svg>
                        {{ error }}
                      </div>
                    </div>

                    <!-- Advertencias -->
                    <div v-if="cashValidation.warnings.length > 0" class="text-xs text-amber-600 mb-1">
                      <div v-for="(warning, idx) in cashValidation.warnings" :key="idx" class="flex items-start">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 mr-1 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                          <line x1="12" y1="9" x2="12" y2="13"></line>
                          <line x1="12" y1="17" x2="12.01" y2="17"></line>
                        </svg>
                        {{ warning }}
                      </div>
                    </div>
                  </div>

                  <!-- Información del cambio -->
                  <div class="mt-2 p-2 bg-gray-50 rounded border border-gray-200">
                    <div class="flex justify-between mb-1">
                      <span class="text-sm font-medium">Cambio:</span>
                      <span class="text-sm font-bold" :class="change >= 0 ? 'text-green-600' : 'text-red-600'">
                        {{ formatCurrency(change) }}
                      </span>
                    </div>

                    <!-- Desglose del vuelto -->
                    <div v-if="changeBreakdownDisplay && changeBreakdownDisplay.breakdown.length > 0" class="text-xs text-gray-600 mt-1">
                      <div class="font-medium mb-1">Desglose del vuelto:</div>
                      <div class="flex flex-wrap gap-1">
                        <span
                          v-for="(item, idx) in changeBreakdownDisplay.breakdown"
                          :key="idx"
                          class="px-1.5 py-0.5 bg-white border border-gray-300 rounded text-[10px]"
                        >
                          {{ item.count }}x {{ formatDenomination(item.value) }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div v-if="paymentMethod === 'tarjeta'" class="mb-3">
                  <RightToLeftMoneyInput v-model="paymentAmount" label="Monto cargado"
                    helpText="Ingrese el monto cargado por la tarjeta" />
                  <label class="block text-sm font-medium text-gray-700 mb-1 mt-2">
                    Número de autorización
                    <span v-if="cardAuthRequired" class="text-red-500">*</span>
                    <span v-else class="text-gray-400 font-normal">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    v-model="cardCode"
                    placeholder="Ej: 123456"
                    :required="cardAuthRequired"
                    maxlength="100"
                    class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    :class="{'border-red-500': cardAuthMissing && attemptedSubmit}"
                  />
                  <p v-if="cardAuthMissing && attemptedSubmit" class="text-xs text-red-600 mt-1">
                    Este campo es obligatorio para pagos con tarjeta
                  </p>
                  <p class="text-xs text-gray-500 mt-1">
                    Ingrese el número de autorización de la transacción con tarjeta
                  </p>
                </div>

                <!-- Banco (Depósito/Transferencia) -->
                <div v-if="paymentMethod === 'banco'" class="mb-3">
                  <RightToLeftMoneyInput v-model="paymentAmount" label="Monto transferido"
                    helpText="Ingrese el monto de la transferencia o depósito" />
                  <label class="block text-sm font-medium text-gray-700 mb-1 mt-2">
                    Número de operación <span class="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    v-model="bankOperationNumber"
                    placeholder="Ej: 000123456789"
                    required
                    maxlength="100"
                    class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    :class="{'border-red-500': paymentMethod === 'banco' && !bankOperationNumber && attemptedSubmit}"
                  />
                  <p v-if="paymentMethod === 'banco' && !bankOperationNumber && attemptedSubmit" class="text-xs text-red-600 mt-1">
                    Este campo es obligatorio para pagos por transferencia/depósito
                  </p>
                  <p class="text-xs text-gray-500 mt-1">
                    Ingrese el número de operación de la transferencia o depósito bancario
                  </p>
                </div>

                <!-- Pago con QR de billetera (Yape/Plin), conciliación manual -->
                <div v-if="paymentMethod === 'qr'" class="mb-3">
                  <div v-if="qrConfig" class="text-center mb-3">
                    <div class="flex justify-center mb-2">
                      <img :src="qrConfig.qr_image_url" :alt="`QR ${qrConfig.name}`"
                        class="border-2 border-purple-200 p-2 rounded-lg bg-white object-contain"
                        style="width:220px;height:220px" />
                    </div>
                    <div class="text-sm font-medium text-gray-900">{{ qrConfig.name }}</div>
                    <div v-if="qrConfig.phone" class="text-xs text-gray-500">{{ qrConfig.phone }}</div>
                    <p class="text-xs text-gray-500 mt-2">
                      El cliente escanea el QR y paga con {{ qrConfig.name }}. Confirma el pago
                      tras ver el comprobante.
                    </p>
                  </div>
                  <div v-else class="text-center text-xs text-amber-600 mb-3">
                    No hay un QR configurado para esta tienda.
                  </div>

                  <RightToLeftMoneyInput v-model="paymentAmount" label="Monto a cobrar"
                    helpText="Monto del pago con QR" />

                  <label class="block text-sm font-medium text-gray-700 mb-1 mt-2">
                    Nº de operación <span class="text-gray-400">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    v-model="qrOperationNumber"
                    placeholder="Ej: 00123456"
                    maxlength="100"
                    class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <p class="text-xs text-gray-500 mt-1">
                    Registra el número de operación del comprobante para conciliar (opcional).
                  </p>
                </div>

                <!-- Kasnet QR Interoperable -->
                <div v-if="paymentMethod === 'kasnet-qr'" class="mb-3">
                  <RightToLeftMoneyInput v-model="paymentAmount" label="Monto a cobrar"
                    helpText="Monto del pago Kasnet QR" />

                  <!-- Botón para generar el QR -->
                  <div v-if="!kasnetPago" class="mt-3">
                    <button type="button" @click="startKasnetFlow"
                      :disabled="paymentAmount <= 0 || kasnetLoading"
                      class="w-full py-3 px-3 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium">
                      Generar QR (15 min)
                    </button>
                    <div v-if="kasnetLoading" class="text-center text-xs text-gray-500 mt-2">Generando código…</div>
                  </div>

                  <!-- Pago generado -->
                  <div v-if="kasnetPago" class="mt-3 text-center">
                    <div v-if="kasnetQrImage" class="flex justify-center mb-3">
                      <img :src="kasnetQrImage" alt="Kasnet QR"
                        class="border-2 border-purple-200 p-2 rounded-lg bg-white" style="width:200px;height:200px" />
                    </div>

                    <div class="mb-2">
                      <div class="text-xs text-gray-500 uppercase tracking-wide">Código de pago</div>
                      <div class="text-2xl font-mono font-bold tracking-wider text-gray-900">
                        {{ kasnetPago.codigo_pago }}
                      </div>
                    </div>

                    <div class="text-xs text-gray-500 mb-3">
                      Escanea el QR con la app Kasnet
                      <br>
                      Expira: {{ kasnetPago.expira_en }}
                    </div>

                    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm mb-3"
                      :class="kasnetStatusColor">
                      <span class="w-2 h-2 rounded-full" :class="kasnetStatusDot"></span>
                      {{ kasnetStatusLabel }}
                    </div>

                    <div class="flex gap-2 justify-center flex-wrap">
                      <button type="button" @click="simulateKasnet"
                        v-if="kasnetPago.estado === 'pendiente' && kasnetPago.modo === 'dummy'"
                        class="text-xs px-3 py-1.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-800 font-medium">
                        Simular confirmación (dev)
                      </button>
                      <button type="button" @click="resetKasnet"
                        class="text-xs px-3 py-1.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
                        Regenerar
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Ligo QR Interoperable -->
                <div v-if="paymentMethod === 'ligo-qr'" class="mb-3">
                  <RightToLeftMoneyInput v-model="paymentAmount" label="Monto a cobrar"
                    helpText="Monto del pago Ligo QR" />

                  <!-- Botón para generar el QR -->
                  <div v-if="!ligoPago" class="mt-3">
                    <button type="button" @click="startLigoFlow"
                      :disabled="paymentAmount <= 0 || ligoLoading"
                      class="w-full py-3 px-3 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium">
                      Generar QR (30 min)
                    </button>
                    <div v-if="ligoLoading" class="text-center text-xs text-gray-500 mt-2">Generando código…</div>
                  </div>

                  <!-- Pago generado -->
                  <div v-if="ligoPago" class="mt-3 text-center">
                    <div v-if="ligoQrImage" class="flex justify-center mb-3">
                      <img :src="ligoQrImage" alt="Ligo QR"
                        class="border-2 border-purple-200 p-2 rounded-lg bg-white" style="width:200px;height:200px" />
                    </div>

                    <div class="mb-2">
                      <div class="text-xs text-gray-500 uppercase tracking-wide">Código de pago</div>
                      <div class="text-2xl font-mono font-bold tracking-wider text-gray-900">
                        {{ ligoPago.codigo_pago }}
                      </div>
                    </div>

                    <div class="text-xs text-gray-500 mb-3">
                      Escanea el QR con tu banca móvil o billetera
                      <br>
                      Expira: {{ ligoPago.expira_en }}
                    </div>

                    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm mb-3"
                      :class="ligoStatusColor">
                      <span class="w-2 h-2 rounded-full" :class="ligoStatusDot"></span>
                      {{ ligoStatusLabel }}
                    </div>

                    <div class="flex gap-2 justify-center flex-wrap">
                      <button type="button" @click="simulateLigo"
                        v-if="ligoPago.estado === 'pendiente' && ligoPago.modo === 'dummy'"
                        class="text-xs px-3 py-1.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-800 font-medium">
                        Simular confirmación (dev)
                      </button>
                      <button type="button" @click="resetLigo"
                        class="text-xs px-3 py-1.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
                        Regenerar
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Link de Mercado Pago: "paga ahora" = el cliente paga con su celular
                     con la venta abierta; "paga después" = la venta se registra impaga
                     y el link se manda por WhatsApp. -->
                <div v-if="paymentMethod === 'mercadopago'" class="mb-3">
                  <!-- El monto queda fijo una vez generado el link: es lo que cobra Mercado Pago. -->
                  <RightToLeftMoneyInput v-if="!mpCobro" v-model="paymentAmount" label="Monto a cobrar"
                    helpText="Monto del link de Mercado Pago" />
                  <div v-else class="text-center">
                    <div class="text-xs text-gray-500 uppercase tracking-wide">Monto del link</div>
                    <div class="text-2xl font-bold text-gray-900">{{ formatCurrency(mpCobro.monto) }}</div>
                  </div>

                  <!-- Pagos de Mercado Pago que no terminaron en venta (la caja se
                       cerró o se cayó la red después de que el cliente pagó). -->
                  <div v-if="!mpCobro && mpSinVenta.length" class="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                    <p class="text-xs font-medium text-amber-800 mb-2">
                      Pagos de Mercado Pago cobrados sin venta registrada
                    </p>
                    <div v-for="c in mpSinVenta" :key="c.referencia"
                      class="flex items-center justify-between gap-2 py-1 text-sm">
                      <span class="text-gray-700">
                        {{ formatCurrency(c.monto_pagado ?? c.monto) }}
                        <span class="text-xs text-gray-500">· {{ formatHora(c.pagado_en) }} · op. {{ c.mp_payment_id }}</span>
                      </span>
                      <button type="button" @click="usarCobroSinVenta(c)"
                        :disabled="(c.monto_pagado ?? c.monto) > Number(props.remainingAmount) + 0.01"
                        class="text-xs px-2 py-1 rounded bg-white border border-amber-400 text-amber-800 hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed">
                        Usar este pago
                      </button>
                    </div>
                  </div>

                  <div v-if="!mpCobro" class="mt-3">
                    <button type="button" @click="startMpFlow"
                      :disabled="paymentAmount <= 0 || mpLoading"
                      class="w-full py-3 px-3 rounded-lg bg-primary-100 hover:bg-primary-200 text-primary-800 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium">
                      El cliente paga ahora (30 min)
                    </button>
                    <div v-if="mpLoading" class="text-center text-xs text-gray-500 mt-2">Generando link…</div>
                    <p v-if="mpError" class="mt-2 text-xs text-red-600">{{ mpError }}</p>

                    <!-- Cobrar después: la venta se registra impaga y el link se manda
                         por WhatsApp. Solo por el total, sin pagos parciales previos. -->
                    <button v-if="!props.payments.length" type="button" @click="cobrarDespuesConLink"
                      :disabled="mpLoading"
                      class="w-full mt-2 py-3 px-3 rounded-lg border-2 border-primary-600 bg-white hover:bg-primary-50 text-primary-700 disabled:opacity-50 text-sm font-medium">
                      El cliente paga después (registrar venta y enviar link)
                    </button>
                  </div>

                  <div v-if="mpCobro" class="mt-3 text-center">
                    <div v-if="mpQrImage && mpCobro.estado === 'pendiente'" class="flex justify-center mb-3">
                      <img :src="mpQrImage" alt="QR del link de Mercado Pago"
                        class="border-2 border-primary-200 p-2 rounded-lg bg-white" style="width:200px;height:200px" />
                    </div>

                    <div v-if="mpCobro.estado === 'pendiente'" class="text-xs text-gray-500 mb-3">
                      El cliente escanea el QR con la cámara de su celular
                      <br>
                      Vence: {{ formatHora(mpCobro.expira_en) }}
                    </div>

                    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm mb-3" :class="mpStatusColor">
                      <span class="w-2 h-2 rounded-full" :class="mpStatusDot"></span>
                      {{ mpStatusLabel }}
                    </div>

                    <p v-if="mpCobro.estado === 'pendiente' && mpCobro.mp_status === 'rejected'" class="text-xs text-red-600 mb-2">
                      Mercado Pago rechazó el último intento. El cliente puede reintentar con el mismo link.
                    </p>

                    <div v-if="mpCobro.estado === 'pendiente'" class="flex gap-2 justify-center flex-wrap mb-2">
                      <button type="button" @click="copiarMpLink"
                        class="text-xs px-3 py-1.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
                        {{ mpCopiado ? 'Copiado' : 'Copiar link' }}
                      </button>
                      <a :href="mpWhatsapp" target="_blank" rel="noopener"
                        class="text-xs px-3 py-1.5 rounded bg-green-600 hover:bg-green-700 text-white">
                        Enviar por WhatsApp
                      </a>
                    </div>

                    <div class="flex gap-2 justify-center flex-wrap">
                      <button v-if="mpCobro.estado !== 'pagado'" type="button" @click="resetMp"
                        class="text-xs px-3 py-1.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
                        {{ mpCobro.estado === 'pendiente' ? 'Cancelar link' : 'Generar otro' }}
                      </button>
                    </div>
                  </div>
                </div>

                <div v-if="paymentMethod === 'giftcard'" class="mb-3">
                  <label class="block text-sm font-medium text-gray-700 mb-1">Monto a cargar</label>
                  <input type="number" v-model="paymentAmount"
                    class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    step="0.01" />
                  <label class="block text-sm font-medium text-gray-700 mb-1 mt-2">Código de Gift Card</label>
                  <input type="text" v-model="giftCardCode"
                    class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>

                <!-- Nota de Crédito -->
                <div v-if="paymentMethod === 'nota_credito'" class="mb-3">
                  <RightToLeftMoneyInput v-model="paymentAmount" label="Monto de la Nota de Crédito"
                    helpText="Ingrese el monto a aplicar de la nota de crédito" />
                  <label class="block text-sm font-medium text-gray-700 mb-1 mt-2">
                    Serie y Número <span class="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    v-model="creditNoteNumber"
                    placeholder="Ej: F001-00001234"
                    required
                    maxlength="50"
                    class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    :class="{'border-red-500': paymentMethod === 'nota_credito' && !creditNoteNumber && attemptedSubmit}"
                  />
                  <p v-if="paymentMethod === 'nota_credito' && !creditNoteNumber && attemptedSubmit" class="text-xs text-red-600 mt-1">
                    Este campo es obligatorio para pagos con nota de crédito
                  </p>
                  <p class="text-xs text-gray-500 mt-1">
                    Ingrese la serie y número de la nota de crédito (formato: SERIE-NÚMERO)
                  </p>
                </div>
              </div>

              <div class="flex flex-col gap-3 mt-6">
                <button v-if="paymentMethod" @click="addPayment" :class="[
                  'btn py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center',
                  isPaymentValid
                    ? 'bg-primary-600 hover:bg-primary-700 text-white'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                ]" :disabled="!isPaymentValid">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 5v14M5 12h14"></path>
                  </svg>
                  Añadir Pago
                </button>

                <button @click="closeModal"
                  class="btn py-3 px-4 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 transition-colors duration-200 flex items-center justify-center">
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal de confirmación y ticket -->
  <div v-if="showTicket" class="fixed z-20 inset-0 overflow-y-auto">
    <div class="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
      <div class="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"></div>
      <div
        class="inline-block align-middle bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:max-w-4xl sm:w-full">
        <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Columna izquierda: Ticket -->
            <div id="ticket-print-area">
              <ReceiptTicket
                :order-number="displayOrderNumber"
                :created-at="props.completedSaleData?.createdAt || new Date().toISOString()"
                :customer="displayCustomer"
                :items="displayItems"
                :payments="displayPayments"
                :subtotal="displaySubtotal"
                :tax="displayTax"
                :icbper="displayIcbper"
                :icbper-rate="props.icbperRate"
                :total="displayTotal"
                :rounding-amount="displayRoundingAmount"
                :total-after-rounding="displayTotalAfterRounding"
                :cajero-name="displayCajero"
                :status="props.completedSaleData?.status"
                :source="props.completedSaleData?.source || 'pos'"
                :billing-document="displayBillingDocument"
                :company-info="getCompanyInfo()"
                :store-name="getStoreName()"
                :store-address="getStoreAddress()"
                :store-phone="getStorePhone()"
                :netsuite-customer-code="getNetsuiteCustomerCode()"
                :delivery="props.completedSaleData?.delivery || { mode: 'mostrador' }"
                :show-badges="false"
                :show-reprint="false"
              />
            </div>

            <!-- Columna derecha: Botones de acción -->
            <div class="flex flex-col gap-4">
              <!-- Header con título y botón cerrar -->
              <div class="flex justify-between items-center">
                <h3 class="text-lg leading-6 font-medium text-gray-900">Pago Completado</h3>
                <button @click="closeTicket" class="text-gray-400 hover:text-gray-500 focus:outline-none">
                  <svg class="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <!-- Botón Finalizar -->
              <button
                class="w-full py-4 px-6 rounded-lg text-lg font-medium transition-all duration-200 bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-xl"
                @click="finalizeSale">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 inline" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
                Finalizar
              </button>

              <!-- Botón Imprimir Ticket -->
              <button
                class="w-full py-3 px-6 rounded-lg text-base font-medium transition-all duration-200 bg-gray-600 hover:bg-gray-700 text-white shadow-lg hover:shadow-xl"
                @click="printTicketDirect">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 inline" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9"></polyline>
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                  <rect x="6" y="14" width="12" height="8"></rect>
                </svg>
                Imprimir Ticket
              </button>

              <!-- Botón Abrir PDF -->
              <button
                v-if="displayBillingDocument?.files?.pdf"
                class="w-full py-3 px-6 rounded-lg text-base font-medium transition-all duration-200 bg-primary-600 hover:bg-primary-700 text-white shadow-lg hover:shadow-xl"
                @click="printTicket">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 inline" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                  <polyline points="10 9 9 9 8 9"></polyline>
                </svg>
                Abrir PDF
                <span v-if="displayBillingDocument?.serie" class="ml-2 text-xs opacity-75">
                  ({{ displayBillingDocument.serie }}-{{ displayBillingDocument.correlative }})
                </span>
              </button>

              <!-- Emitir comprobante (modo facturación manual). Deshabilitado +
                   tooltip cuando está delegado al ERP o no hay proveedor. -->
              <button
                v-if="showEmitButton"
                :disabled="!canEmitManually || emitting"
                :title="emitDisabledReason"
                class="w-full py-3 px-6 rounded-lg text-base font-medium transition-all duration-200 bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-xl inline-flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                @click="handleEmitDocument">
                <svg v-if="emitting" class="animate-spin h-5 w-5 mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {{ emitting ? 'Emitiendo...' : 'Emitir comprobante' }}
              </button>

              <!-- Error de emisión manual -->
              <div v-if="emitError" class="bg-red-50 border-l-4 border-red-500 p-3 rounded text-left">
                <p class="text-sm text-red-700">{{ emitError }}</p>
              </div>

              <!-- Divisor -->
              <div class="border-t border-gray-300 my-2"></div>

              <!-- Botones para compartir el ticket -->
              <div>
                <div class="mb-3">
                  <button v-if="!showEmailForm"
                    class="w-full py-2 px-4 rounded-lg text-sm font-medium transition-all duration-200 bg-red-600 hover:bg-red-700 text-white shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    :disabled="sendingEmail"
                    @click="displayCustomer?.email ? sendByEmail() : showEmailForm = true">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-2 inline" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                      <polyline points="22,6 12,13 2,6"></polyline>
                    </svg>
                    {{ sendingEmail ? 'Enviando...' : 'Enviar por Email' }}
                  </button>

                  <div v-if="showEmailForm" class="border rounded-lg p-3 bg-gray-50">
                    <div class="flex justify-between items-center mb-2">
                      <h4 class="font-medium">Enviar por Email</h4>
                      <button @click="showEmailForm = false"
                        class="text-gray-400 hover:text-gray-500 focus:outline-none">
                        <svg class="h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                          stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                            d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div class="mb-2">
                      <label class="block text-sm font-medium text-gray-700 mb-1">Email</label>
                      <input type="email" v-model="emailAddress"
                        class="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="ejemplo@correo.com" />
                    </div>
                    <button
                      class="w-full py-2 px-4 rounded-lg text-sm font-medium transition-all duration-200 bg-red-600 hover:bg-red-700 text-white"
                      @click="sendByEmail" :disabled="!isValidEmail || sendingEmail"
                      :class="(isValidEmail && !sendingEmail) ? '' : 'opacity-50 cursor-not-allowed'">
                      {{ sendingEmail ? 'Enviando...' : 'Enviar' }}
                    </button>
                  </div>
                </div>

                <div v-if="displayCustomer?.phone && displayBillingDocument?.files?.pdf">
                  <button
                    class="w-full py-2 px-4 rounded-lg text-sm font-medium transition-all duration-200 bg-green-500 hover:bg-green-600 text-white shadow-md hover:shadow-lg"
                    @click="sendByWhatsApp">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-2 inline" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"></path>
                      <path
                        d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1zm0 0a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1">
                      </path>
                    </svg>
                    Enviar por WhatsApp
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Emitir comprobante eligiendo tipo y cliente, ya cobrada la venta -->
    <EmitBillingModal
      v-model="showEmitModal"
      :order-id="emitOrderId"
      :order-code="String(emitOrderId || '')"
      @emitted="onBillingEmitted"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import EmitBillingModal from './EmitBillingModal.vue';
import QRCode from 'qrcode';
import { useCartStore } from '../stores/cart';
import { useAuthStore } from '../stores/auth';
import { useBillingStore } from '../stores/billing';
import { usePaymentMethodsStore } from '../stores/paymentMethods';
import RightToLeftMoneyInput from './RightToLeftMoneyInput.vue';
import ReceiptTicket from './ReceiptTicket.vue';
import { buildCompanyInfo } from '../config/companyConfig';
import { useThermalPrinter } from '../composables/useThermalPrinter';
import { getPaperFormat } from '@/config/printerConfig';
import { kasnetQrApi } from '../services/kasnetQrApi';
import { ligoQrApi } from '../services/ligoQrApi';
import { mercadoPagoPosApi, mpWhatsappUrl } from '../services/mercadoPagoPosApi';
import { useCashierStore } from '../stores/cashier';
import { ordersApi } from '../services/ordersApi';
import {
  suggestOptimalPayments,
  validateCashPayment,
  calculateChangeBreakdown,
  roundToValidAmount
} from '../utils/cashDenominations.js';
import { formatCurrency } from '../utils/formatters.js';

const cartStore = useCartStore();
const authStore = useAuthStore();
const billingStore = useBillingStore();
const paymentMethodsStore = usePaymentMethodsStore();
const cashierStore = useCashierStore();
const { canPrint: thermalReady, printReceipt: thermalPrint } = useThermalPrinter();

// Visibilidad por defecto de los métodos cuando la config aún no cargó
// (fail-open): replica el set hardcodeado histórico. Cuando la config del
// backend (pos_payment_methods) sí cargó, manda esa config.
// 'qr' y 'kasnet-qr' arrancan ocultos: el backend decide si mostrarlos según la
// config de la tienda (qr solo aparece si hay imagen de QR cargada; kasnet-qr
// está oculto a nivel plataforma). efectivo/tarjeta siempre visibles (fail-open).
const DEFAULT_VISIBLE_METHODS = { efectivo: true, tarjeta: true, qr: false, 'kasnet-qr': false, 'ligo-qr': false, mercadopago: false, banco: false };

// Config del QR de billetera (Yape/Plin) que la tienda usa en el storefront,
// inyectada por el backend en el método 'qr'. { wallet, name, phone, qr_image_url }
const qrConfig = computed(() => paymentMethodsStore.byCode['qr']?.qr_config || null);

const isMethodVisible = (code) => {
  if (paymentMethodsStore.loaded) {
    return !!paymentMethodsStore.byCode[code];
  }
  return !!DEFAULT_VISIBLE_METHODS[code];
};

// Por qué un método aparece apagado. Los desactiva la tienda en Formas de pago;
// 'qr' además se apaga si la tienda no subió su QR de Yape/Plin.
const disabledMethodHint = (code) => code === 'qr'
  ? 'Actívalo en Formas de pago y sube el QR de Yape o Plin en las pasarelas de la tienda'
  : 'Desactivado en Formas de pago';

// Nombre visible del método: usa el personalizado por la tienda si existe.
const methodLabel = (code, fallback) => paymentMethodsStore.byCode[code]?.nombre || fallback;

const props = defineProps({
  modelValue: {
    type: Boolean,
    required: true
  },
  total: {
    type: Number,
    required: true
  },
  subtotal: {
    type: Number,
    required: true
  },
  tax: {
    type: Number,
    required: true
  },
  // ICBPER (Ley 30884): tributo fijo por bolsa. Aparte de subtotal/tax; `total`
  // ya lo incluye.
  icbper: {
    type: Number,
    default: 0
  },
  icbperRate: {
    type: Number,
    default: 0.5
  },
  customer: {
    type: Object,
    default: null
  },
  items: {
    type: Array,
    required: true
  },
  payments: {
    type: Array,
    required: true
  },
  documentType: {
    type: String,
    default: 'boleta'
  },
  remainingAmount: {
    type: Number,
    required: true
  },
  showTicket: {
    type: Boolean,
    default: false
  },
  completedSaleData: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(['update:modelValue', 'payment-added', 'sale-finalized', 'update:show-ticket', 'register-mp-link']);

// Estado del formulario
const paymentMethod = ref('');
const paymentAmount = ref(0);
const cashAmount = ref(0);
const change = ref(0);
const cardCode = ref('');
// La tienda decide si el número de autorización es obligatorio (Preferencias).
const cardAuthRequired = computed(() => authStore.cardAuthRequired);
const cardAuthMissing = computed(() =>
  paymentMethod.value === 'tarjeta' && cardAuthRequired.value && !cardCode.value.trim()
);
const bankOperationNumber = ref('');
const qrOperationNumber = ref('');
const creditNoteNumber = ref('');
const giftCardCode = ref('');
const currentReference = ref('');
const showTicket = ref(props.showTicket);
const showEmailForm = ref(false);
const emailAddress = ref('');
const sendingEmail = ref(false);
const attemptedSubmit = ref(false);

// Estados para sugerencias y validaciones de efectivo
const paymentSuggestions = ref([]);
const cashValidation = ref(null);
const changeBreakdownDisplay = ref(null);

// Estado Kasnet QR
const kasnetPago = ref(null);       // { codigo_pago, qr_payload, monto, expira_en, estado, modo }
const kasnetQrImage = ref('');      // data URL del QR renderizado
const kasnetLoading = ref(false);
let kasnetPollingId = null;

const kasnetStatusLabel = computed(() => {
  const e = kasnetPago.value?.estado || 'pendiente';
  return ({
    pendiente: 'Esperando pago',
    confirmado: 'Pago confirmado',
    expirado: 'Expirado',
    cancelado: 'Cancelado',
  })[e] || e;
});
const kasnetStatusColor = computed(() => {
  const e = kasnetPago.value?.estado || 'pendiente';
  return ({
    pendiente: 'bg-amber-50 text-amber-700 border border-amber-200',
    confirmado: 'bg-green-50 text-green-700 border border-green-200',
    expirado: 'bg-red-50 text-red-700 border border-red-200',
    cancelado: 'bg-gray-100 text-gray-600 border border-gray-200',
  })[e];
});
const kasnetStatusDot = computed(() => {
  const e = kasnetPago.value?.estado || 'pendiente';
  return ({
    pendiente: 'bg-amber-500 animate-pulse',
    confirmado: 'bg-green-500',
    expirado: 'bg-red-500',
    cancelado: 'bg-gray-400',
  })[e];
});

async function startKasnetFlow() {
  if (paymentAmount.value <= 0) return;
  kasnetLoading.value = true;
  try {
    const result = await kasnetQrApi.initiate({
      monto: Number(paymentAmount.value),
    });
    if (!result.success || !result.data) {
      console.error('[KasnetQR] initiate fallo:', result.error);
      alert(result.error || 'No se pudo iniciar el pago Kasnet QR');
      return;
    }
    kasnetPago.value = result.data;
    if (result.data.qr_payload) {
      try {
        kasnetQrImage.value = await QRCode.toDataURL(result.data.qr_payload, {
          width: 256,
          errorCorrectionLevel: 'M',
          margin: 1,
        });
      } catch (e) {
        console.error('[KasnetQR] error renderizando QR:', e);
      }
    }
    startKasnetPolling();
  } finally {
    kasnetLoading.value = false;
  }
}

function startKasnetPolling() {
  stopKasnetPolling();
  kasnetPollingId = setInterval(async () => {
    const codigo = kasnetPago.value?.codigo_pago;
    if (!codigo) return;
    const result = await kasnetQrApi.status(codigo);
    if (result.success && result.data) {
      kasnetPago.value = { ...kasnetPago.value, ...result.data };
      if (['confirmado', 'expirado', 'cancelado'].includes(result.data.estado)) {
        stopKasnetPolling();
      }
    }
  }, 3000);
}

function stopKasnetPolling() {
  if (kasnetPollingId) {
    clearInterval(kasnetPollingId);
    kasnetPollingId = null;
  }
}

async function simulateKasnet() {
  const codigo = kasnetPago.value?.codigo_pago;
  if (!codigo) return;
  const result = await kasnetQrApi.simulateConfirm(codigo);
  if (result.success) {
    kasnetPago.value = { ...kasnetPago.value, estado: 'confirmado' };
    stopKasnetPolling();
  } else {
    alert(result.error || 'No se pudo simular la confirmación');
  }
}

function resetKasnet() {
  stopKasnetPolling();
  const codigo = kasnetPago.value?.codigo_pago;
  const estado = kasnetPago.value?.estado;
  if (codigo && estado === 'pendiente') {
    kasnetQrApi.cancel(codigo); // fire-and-forget
  }
  kasnetPago.value = null;
  kasnetQrImage.value = '';
}

// Estado Ligo QR (mismo flujo que Kasnet)
const ligoPago = ref(null);
const ligoQrImage = ref('');
const ligoLoading = ref(false);
let ligoPollingId = null;

const ligoStatusLabel = computed(() => {
  const e = ligoPago.value?.estado || 'pendiente';
  return ({
    pendiente: 'Esperando pago',
    confirmado: 'Pago confirmado',
    expirado: 'Expirado',
    cancelado: 'Cancelado',
  })[e] || e;
});
const ligoStatusColor = computed(() => {
  const e = ligoPago.value?.estado || 'pendiente';
  return ({
    pendiente: 'bg-amber-50 text-amber-700 border border-amber-200',
    confirmado: 'bg-green-50 text-green-700 border border-green-200',
    expirado: 'bg-red-50 text-red-700 border border-red-200',
    cancelado: 'bg-gray-100 text-gray-600 border border-gray-200',
  })[e];
});
const ligoStatusDot = computed(() => {
  const e = ligoPago.value?.estado || 'pendiente';
  return ({
    pendiente: 'bg-amber-500 animate-pulse',
    confirmado: 'bg-green-500',
    expirado: 'bg-red-500',
    cancelado: 'bg-gray-400',
  })[e];
});

async function startLigoFlow() {
  if (paymentAmount.value <= 0) return;
  ligoLoading.value = true;
  try {
    const result = await ligoQrApi.initiate({
      monto: Number(paymentAmount.value),
    });
    if (!result.success || !result.data) {
      console.error('[LigoQR] initiate fallo:', result.error);
      alert(result.error || 'No se pudo iniciar el pago Ligo QR');
      return;
    }
    ligoPago.value = result.data;
    if (result.data.qr_payload) {
      try {
        ligoQrImage.value = await QRCode.toDataURL(result.data.qr_payload, {
          width: 256,
          errorCorrectionLevel: 'M',
          margin: 1,
        });
      } catch (e) {
        console.error('[LigoQR] error renderizando QR:', e);
      }
    }
    startLigoPolling();
  } finally {
    ligoLoading.value = false;
  }
}

function startLigoPolling() {
  stopLigoPolling();
  ligoPollingId = setInterval(async () => {
    const codigo = ligoPago.value?.codigo_pago;
    if (!codigo) return;
    const result = await ligoQrApi.status(codigo);
    if (result.success && result.data) {
      ligoPago.value = { ...ligoPago.value, ...result.data };
      if (['confirmado', 'expirado', 'cancelado'].includes(result.data.estado)) {
        stopLigoPolling();
      }
    }
  }, 3000);
}

function stopLigoPolling() {
  if (ligoPollingId) {
    clearInterval(ligoPollingId);
    ligoPollingId = null;
  }
}

async function simulateLigo() {
  const codigo = ligoPago.value?.codigo_pago;
  if (!codigo) return;
  const result = await ligoQrApi.simulateConfirm(codigo);
  if (result.success) {
    ligoPago.value = { ...ligoPago.value, estado: 'confirmado' };
    stopLigoPolling();
  } else {
    alert(result.error || 'No se pudo simular la confirmación');
  }
}

function resetLigo() {
  stopLigoPolling();
  const codigo = ligoPago.value?.codigo_pago;
  const estado = ligoPago.value?.estado;
  if (codigo && estado === 'pendiente') {
    ligoQrApi.cancel(codigo); // fire-and-forget
  }
  ligoPago.value = null;
  ligoQrImage.value = '';
}

// Estado del link de Mercado Pago (cobro en caja)
const mpCobro = ref(null);        // { referencia, estado, monto, url, expira_en, mp_payment_id, ... }
const mpQrImage = ref('');
const mpLoading = ref(false);
const mpError = ref('');
const mpCopiado = ref(false);
const mpSinVenta = ref([]);       // cobros pagados que no terminaron en venta
let mpPollingId = null;

const mpStatusLabel = computed(() => ({
  pendiente: 'Esperando el pago…',
  pagado: 'Pago confirmado',
  expirado: 'Link vencido',
  cancelado: 'Link cancelado',
})[mpCobro.value?.estado || 'pendiente']);

const mpStatusColor = computed(() => ({
  pendiente: 'bg-amber-50 text-amber-800',
  pagado: 'bg-green-50 text-green-800',
  expirado: 'bg-red-50 text-red-800',
  cancelado: 'bg-gray-100 text-gray-700',
})[mpCobro.value?.estado || 'pendiente']);

const mpStatusDot = computed(() => ({
  pendiente: 'bg-amber-500 animate-pulse',
  pagado: 'bg-green-500',
  expirado: 'bg-red-500',
  cancelado: 'bg-gray-400',
})[mpCobro.value?.estado || 'pendiente']);

const mpWhatsapp = computed(() => {
  if (!mpCobro.value?.url) return '#';
  const tel = props.customer?.phone || props.customer?.telefono || '';
  return mpWhatsappUrl(mpCobro.value.url, formatCurrency(mpCobro.value.monto), tel);
});

const formatHora = (fecha) => {
  if (!fecha) return '';
  const d = new Date(String(fecha).replace(' ', 'T'));
  return isNaN(d) ? fecha : d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
};

async function loadMpSinVenta() {
  const result = await mercadoPagoPosApi.unclaimed();
  mpSinVenta.value = result.success && Array.isArray(result.data) ? result.data : [];
}

async function startMpFlow() {
  if (paymentAmount.value <= 0) return;
  mpLoading.value = true;
  mpError.value = '';
  try {
    const result = await mercadoPagoPosApi.initiate({
      monto: Number(paymentAmount.value),
      cajero_id: cashierStore.cashier?.empleado_id || null,
    });
    if (!result.success) {
      mpError.value = result.error || 'No se pudo generar el link de Mercado Pago';
      return;
    }
    mpCobro.value = result.data;
    try {
      mpQrImage.value = await QRCode.toDataURL(result.data.url, { width: 400, margin: 1 });
    } catch (e) {
      console.error('[MercadoPago] error renderizando QR:', e);
    }
    startMpPolling();
  } finally {
    mpLoading.value = false;
  }
}

function startMpPolling() {
  stopMpPolling();
  mpPollingId = setInterval(async () => {
    const ref = mpCobro.value?.referencia;
    if (!ref) return;
    const result = await mercadoPagoPosApi.status(ref);
    if (!result.success || !result.data) return;
    mpCobro.value = { ...mpCobro.value, ...result.data };
    if (result.data.estado !== 'pendiente') {
      stopMpPolling();
      // Confirmado: se agrega el pago solo, para que el cajero no tenga que
      // acordarse de hacerlo con el cliente esperando.
      if (result.data.estado === 'pagado' && paymentMethod.value === 'mercadopago') {
        addPayment();
      }
    }
  }, 3000);
}

function stopMpPolling() {
  if (mpPollingId) {
    clearInterval(mpPollingId);
    mpPollingId = null;
  }
}

// La venta la registra el POS (impaga) y después genera el link de esa venta.
function cobrarDespuesConLink() {
  closeModal();
  emit('register-mp-link');
}

function usarCobroSinVenta(cobro) {
  stopMpPolling();
  mpCobro.value = cobro;
  paymentAmount.value = Number(cobro.monto_pagado ?? cobro.monto);
  addPayment();
}

async function copiarMpLink() {
  if (!mpCobro.value?.url) return;
  try {
    await navigator.clipboard.writeText(mpCobro.value.url);
    mpCopiado.value = true;
    setTimeout(() => { mpCopiado.value = false; }, 2000);
  } catch {
    mpCopiado.value = false;
  }
}

function resetMp() {
  stopMpPolling();
  const ref = mpCobro.value?.referencia;
  // Solo se cancela un link pendiente. El backend consulta antes de cancelar: si
  // el cliente ya pagó, el cobro queda pagado y se ofrece en "sin venta".
  if (ref && mpCobro.value?.estado === 'pendiente') {
    mercadoPagoPosApi.cancel(ref); // fire-and-forget
  }
  mpCobro.value = null;
  mpQrImage.value = '';
  mpError.value = '';
}

onBeforeUnmount(() => {
  resetKasnet();
  resetLigo();
  resetMp();
});

// Computed properties que usan el snapshot cuando está disponible (para el ticket)
// o los datos en vivo cuando no lo está (para el modal de pago)
const displayCustomer = computed(() => {
  return props.completedSaleData?.customer || props.customer;
});

const displayItems = computed(() => {
  return props.completedSaleData?.items || props.items;
});

const displayPayments = computed(() => {
  return props.completedSaleData?.payments || props.payments;
});

const displaySubtotal = computed(() => {
  return props.completedSaleData?.subtotal ?? props.subtotal;
});

const displayTax = computed(() => {
  return props.completedSaleData?.tax ?? props.tax;
});

const displayIcbper = computed(() => {
  return props.completedSaleData?.icbper ?? props.icbper;
});

const displayTotal = computed(() => {
  return props.completedSaleData?.total ?? props.total;
});

const displayRoundingAmount = computed(() => {
  return props.completedSaleData?.roundingAmount ?? 0;
});

const displayTotalAfterRounding = computed(() => {
  if (props.completedSaleData?.totalAfterRounding !== undefined && props.completedSaleData?.totalAfterRounding !== null) {
    return props.completedSaleData.totalAfterRounding;
  }
  // Si hay redondeo, calcularlo
  const rounding = displayRoundingAmount.value;
  if (rounding !== 0) {
    return displayTotal.value + rounding;
  }
  return displayTotal.value;
});

const displayDocumentType = computed(() => {
  return props.completedSaleData?.documentType || props.documentType;
});

const displayOrderNumber = computed(() => {
  return props.completedSaleData?.orderNumber || 'N/A';
});

const displayOrderDate = computed(() => {
  if (props.completedSaleData?.createdAt) {
    return new Date(props.completedSaleData.createdAt).toLocaleDateString('es-PE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  return new Date().toLocaleDateString('es-PE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
});

const displayCajero = computed(() => {
  return props.completedSaleData?.cajero || '';
});

// Comprobante emitido manualmente desde este modal (tiene prioridad sobre el
// que vino en completedSaleData por auto-emisión).
const emittedDocument = ref(null);
const displayBillingDocument = computed(() => {
  return emittedDocument.value || props.completedSaleData?.billingDocument || null;
});

// --- Emisión manual de comprobante (modo facturación manual) ---
// order_id numérico (tiendaventa_id) requerido por /billing/documents/emit.
const emitOrderId = computed(() => props.completedSaleData?.orderId || null);
const emitError = ref(null);
const emitting = computed(() => billingStore.isEmitting);

// Habilitado mientras la venta no tenga comprobante y la tienda facture con
// proveedor propio. No se exige isBillingManual: con auto-emisión activada la
// emisión puede haber fallado, y sin este botón la venta quedaba sin salida.
const canEmitManually = computed(
  () => !!emitOrderId.value && !displayBillingDocument.value
    && authStore.hasBillingProvider && !authStore.isBillingDelegated
);
const billingDelegated = computed(() => authStore.isBillingDelegated);
const billingProviderMissing = computed(
  () => !authStore.hasBillingProvider && !authStore.isBillingDelegated
);
const emitDisabledReason = computed(() => {
  if (billingDelegated.value) return 'La facturación está delegada al ERP; el comprobante se emite automáticamente.';
  if (billingProviderMissing.value) return 'Configura un proveedor de facturación electrónica para emitir comprobantes.';
  if (!emitOrderId.value) return 'No se pudo identificar la venta para emitir el comprobante.';
  return '';
});
// Mostrar el botón cuando aún no hay comprobante y la tienda tiene facturación
// (manual → habilitado; delegada / sin proveedor → deshabilitado + tooltip).
const showEmitButton = computed(
  () => !displayBillingDocument.value
    && (canEmitManually.value || billingDelegated.value || billingProviderMissing.value)
);

// Abre el modal que pide tipo de comprobante y documento del cliente: es el
// momento en que el cliente pide "factura, por favor" con la venta ya cobrada.
const showEmitModal = ref(false);

const handleEmitDocument = () => {
  if (!canEmitManually.value || !emitOrderId.value) return;
  emitError.value = null;
  showEmitModal.value = true;
};

const onBillingEmitted = (result) => {
  emittedDocument.value = result.data || {
    serie: result.serie,
    correlative: result.correlative
  };
};

// Validaciones
const isPaymentValid = computed(() => {
  if (!paymentMethod.value) return false;

  // Validar que el monto sea mayor que cero
  if (paymentMethod.value === 'efectivo' && cashAmount.value <= 0) {
    return false;
  }

  if (paymentMethod.value !== 'efectivo' && paymentAmount.value <= 0) {
    return false;
  }

  // Para efectivo, validar que sea un pago válido (sin errores de validación)
  if (paymentMethod.value === 'efectivo' && cashValidation.value) {
    if (cashValidation.value.errors.length > 0) {
      return false;
    }
  }

  // Validar campos específicos por método de pago
  if (cardAuthMissing.value) {
    return false;
  }

  if (paymentMethod.value === 'banco' && !bankOperationNumber.value) {
    return false;
  }

  if (paymentMethod.value === 'nota_credito' && !creditNoteNumber.value) {
    return false;
  }

  if (paymentMethod.value === 'giftcard' && !giftCardCode.value) {
    return false;
  }

  // Kasnet QR: solo válido cuando el pago fue confirmado (por polling o simulate)
  if (paymentMethod.value === 'kasnet-qr') {
    return kasnetPago.value?.estado === 'confirmado';
  }

  // Ligo QR: solo válido cuando el pago fue confirmado
  if (paymentMethod.value === 'ligo-qr') {
    return ligoPago.value?.estado === 'confirmado';
  }

  // Mercado Pago: solo con el cobro confirmado por Mercado Pago
  if (paymentMethod.value === 'mercadopago') {
    return mpCobro.value?.estado === 'pagado';
  }

  return true;
});

const isValidEmail = computed(() => {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(emailAddress.value);
});

// Métodos
const selectPaymentMethod = (method) => {
  paymentMethod.value = method;

  // Reiniciar los campos
  paymentAmount.value = 0;
  cashAmount.value = 0;
  change.value = 0;
  currentReference.value = '';
  cardCode.value = '';
  bankOperationNumber.value = '';
  qrOperationNumber.value = '';
  creditNoteNumber.value = '';
  giftCardCode.value = '';
  attemptedSubmit.value = false;
  cashValidation.value = null;
  changeBreakdownDisplay.value = null;
  resetKasnet();
  resetLigo();
  resetMp();

  // Si es efectivo, generar sugerencias de pago usando el saldo con redondeo
  if (method === 'efectivo') {
    // 🔧 FIX: Usar remainingAmountDisplay que incluye redondeo para efectivo
    paymentSuggestions.value = suggestOptimalPayments(remainingAmountDisplay.value);
    console.log('💡 [PaymentModal] Sugerencias de pago generadas:', paymentSuggestions.value);
  } else {
    paymentSuggestions.value = [];
  }

  // Kasnet QR: pre-llenar con el saldo pendiente
  if (method === 'kasnet-qr') {
    paymentAmount.value = Number(props.remainingAmount) || 0;
  }

  // Ligo QR: pre-llenar con el saldo pendiente
  if (method === 'ligo-qr') {
    paymentAmount.value = Number(props.remainingAmount) || 0;
  }

  // QR billetera (manual): pre-llenar con el saldo pendiente
  if (method === 'qr') {
    paymentAmount.value = Number(props.remainingAmount) || 0;
  }

  // Mercado Pago: saldo pendiente + pagos cobrados que quedaron sin venta
  if (method === 'mercadopago') {
    paymentAmount.value = Number(props.remainingAmount) || 0;
    loadMpSinVenta();
  }
};

const calculateChange = () => {
  // NO redondear cashAmount mientras el usuario escribe
  // Solo usar el valor ingresado tal cual

  // 🔧 FIX: Usar remainingAmountDisplay que incluye el redondeo si es efectivo
  const amountDue = remainingAmountDisplay.value;

  // El monto del pago es el total restante (lo que se debe cobrar)
  paymentAmount.value = amountDue;

  // El cambio es lo que sobra del efectivo entregado
  const rawChange = cashAmount.value - amountDue;
  change.value = Math.max(0, roundToValidAmount(rawChange));

  // Validar el pago en efectivo
  cashValidation.value = validateCashPayment(cashAmount.value, amountDue);

  // Calcular desglose del vuelto
  if (change.value > 0) {
    changeBreakdownDisplay.value = calculateChangeBreakdown(change.value);
    console.log('💵 [PaymentModal] Desglose del vuelto:', changeBreakdownDisplay.value);
  } else {
    changeBreakdownDisplay.value = null;
  }
};

const applySuggestion = (suggestion) => {
  console.log('✨ [PaymentModal] Aplicando sugerencia:', suggestion);
  cashAmount.value = suggestion.amount;
  // calculateChange se ejecutará automáticamente por el watcher
};

// Helper para extraer el monto del cambio de la referencia
const parseChangeFromReference = (reference) => {
  if (!reference || !reference.includes('Cambio:')) return 0;

  // Extraer el monto del cambio de la referencia
  // Formato: "Cambio: S/ X.XX" o "Cambio: S/ X.XX (desglose)"
  const match = reference.match(/Cambio:\s*S\/\s*([\d,]+\.?\d*)/);
  if (match && match[1]) {
    return parseFloat(match[1].replace(/,/g, ''));
  }
  return 0;
};

const formatDenomination = (value) => {
  if (value >= 1) {
    return `S/ ${value}`;
  } else {
    return `S/ ${value.toFixed(2)}`;
  }
};

const getPaymentMethodName = (method) => {
  // Preferir el nombre personalizado por la tienda (pos_payment_methods).
  const custom = paymentMethodsStore.byCode[method]?.nombre;
  if (custom) return custom;

  const methods = {
    'efectivo': 'Efectivo',
    'tarjeta': 'Tarjeta de crédito/débito',
    'banco': 'Transferencia/Depósito bancario',
    'qr': 'Pago con QR',
    'kasnet-qr': 'Kasnet QR',
    'ligo-qr': 'Ligo QR',
    'mercadopago': 'Mercado Pago',
    'credito': 'Crédito',
    'giftcard': 'Gift Card',
    'puntos': 'Puntos',
    'nota_credito': 'Nota de Crédito'
  };

  return methods[method] || '';
};

const addPayment = () => {
  // Marcar que se intentó enviar el formulario
  attemptedSubmit.value = true;

  // Validar campos obligatorios según método de pago
  if (cardAuthMissing.value) {
    console.warn('⚠️ [PaymentModal] Falta número de autorización para pago con tarjeta');
    return;
  }

  if (paymentMethod.value === 'banco' && !bankOperationNumber.value) {
    console.warn('⚠️ [PaymentModal] Falta número de operación para pago bancario');
    return;
  }

  if (paymentMethod.value === 'nota_credito' && !creditNoteNumber.value) {
    console.warn('⚠️ [PaymentModal] Falta serie y número para nota de crédito');
    return;
  }

  let reference = '';
  let amount = 0;
  let roundingAmount = 0;

  switch (paymentMethod.value) {
    case 'efectivo':
      // 🔧 FIX: Usar remainingAmountDisplay que incluye redondeo para efectivo
      const amountDue = remainingAmountDisplay.value;

      // 🔧 CRITICAL FIX: Para pagos en efectivo con redondeos pequeños (0.01-0.09),
      // el monto del pago debe cubrir EXACTAMENTE el saldo pendiente redondeado
      // para que no quede ningún residuo

      // Si el usuario entrega exactamente el monto debido (o menos), registrar exactamente el monto debido
      if (cashAmount.value <= amountDue) {
        // Pago parcial o exacto: registrar el monto debido completo si el usuario dio suficiente
        amount = amountDue;
      } else {
        // Pago con cambio: registrar el monto debido
        amount = amountDue;
      }

      // Calcular cambio solo si el monto entregado excede el saldo
      const changeValue = cashAmount.value - amountDue;

      // 🔧 CRITICAL FIX: Verificar si el usuario está pagando el total redondeado
      const totalRedondeadoPreliminar = Math.round(props.total * 10) / 10;
      const esPagoAlTotalRedondeadoPreliminar = Math.abs(cashAmount.value - totalRedondeadoPreliminar) < 0.01;

      if (changeValue > 0) {
        reference = `Cambio: ${formatCurrency(changeValue)}`;

        // Agregar desglose del vuelto a la referencia si existe
        if (changeBreakdownDisplay.value && changeBreakdownDisplay.value.breakdown.length > 0) {
          const breakdown = changeBreakdownDisplay.value.breakdown
            .map(item => `${item.count}x${formatDenomination(item.value)}`)
            .join(', ');
          reference += ` (${breakdown})`;
        }
      } else if (changeValue < 0 && !esPagoAlTotalRedondeadoPreliminar) {
        // Pago parcial: el usuario no entregó suficiente Y no coincide con el total redondeado
        // En este caso, registrar solo lo que entregó
        amount = cashAmount.value;
        reference = `Pago parcial: S/ ${cashAmount.value.toFixed(2)}`;
      } else {
        // Pago exacto (changeValue === 0) o pago al total redondeado
        reference = 'Pago exacto';
        // Si es pago al total redondeado, el monto debe ser el que ingresó el usuario
        if (esPagoAlTotalRedondeadoPreliminar) {
          amount = cashAmount.value;
        }
      }

      // 🔧 CRITICAL FIX: Solo aplicar redondeo si:
      // 1. Es el primer pago (no hay pagos previos)
      // 2. El pago + redondeo en contra cubre el 100% del total
      // 3. Hay redondeo calculado
      //
      // IMPORTANTE: El redondeo EN CONTRA (negativo) actúa como un pago adicional del cliente
      // Ejemplo: Total S/ 38.33, Redondeo -S/ 0.03 → Cliente paga S/ 38.30 + S/ 0.03 = S/ 38.33

      // Calcular el total redondeado esperado
      const totalRedondeado = Math.round(props.total * 10) / 10;
      const redondeoCalculado = Math.round((totalRedondeado - props.total) * 100) / 100;

      // Verificar si el pago + redondeo en contra cubre el total
      const pagoMasRedondeo = cashAmount.value + Math.abs(Math.min(0, redondeoCalculado));
      const cubreElTotal = Math.abs(pagoMasRedondeo - props.total) < 0.01;

      // Es pago completo si:
      // - changeValue >= 0 (cubre el total original con cambio), O
      // - El pago + redondeo en contra cubre el total (ej: 38.30 + 0.03 = 38.33)
      const isFullPayment = changeValue >= 0 || cubreElTotal;

      if (props.payments.length === 0 && roundingToDisplay.value !== 0 && isFullPayment) {
        roundingAmount = roundingToDisplay.value;
        console.log('✅ [PaymentModal] Aplicando redondeo para pago completo en efectivo', {
          cashAmount: cashAmount.value,
          totalOriginal: props.total,
          totalRedondeado,
          redondeoCalculado,
          pagoMasRedondeo,
          cubreElTotal,
          changeValue
        });
      } else if (props.payments.length === 0 && !isFullPayment) {
        console.log('⚠️ [PaymentModal] NO aplicar redondeo - es pago parcial (se combinarán métodos)', {
          cashAmount: cashAmount.value,
          totalRedondeado,
          pagoMasRedondeo,
          diferencia: pagoMasRedondeo - props.total
        });
      }

      console.log('💰 [PaymentModal] Calculando pago en efectivo:', {
        montoIngresado: cashAmount.value,
        saldoPendiente: amountDue,
        montoAPagar: amount,
        cambio: changeValue,
        redondeo: roundingAmount,
        isFullPayment,
        esPagoCompleto: changeValue >= 0
      });
      break;

    case 'tarjeta':
      // Métodos exactos deben "absorber" el redondeo si existe
      // Usar el saldo real del invoice (sin redondeo) más cualquier redondeo aplicado
      amount = Math.min(paymentAmount.value, props.remainingAmount);

      // Si ya hay redondeo aplicado de un pago anterior de efectivo,
      // la tarjeta debe cubrir el monto exacto compensando el redondeo
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
        console.log('💳 [PaymentModal] Tarjeta absorbe redondeo:', {
          remainingAmount: props.remainingAmount,
          appliedRounding: cartStore.appliedRounding,
          adjustedAmount: amount
        });
      }
      reference = cardCode.value.trim() ? `Auth: ${cardCode.value.trim()}` : '';
      break;
    case 'banco':
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
        console.log('🏦 [PaymentModal] Banco absorbe redondeo:', {
          remainingAmount: props.remainingAmount,
          appliedRounding: cartStore.appliedRounding,
          adjustedAmount: amount
        });
      }
      reference = `Op: ${bankOperationNumber.value}`;
      break;
    case 'nota_credito':
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
      }
      reference = `NC: ${creditNoteNumber.value}`;
      break;
    case 'qr':
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
      }
      // Billetera resuelta por el backend (Yape/Plin) + nº de operación opcional.
      reference = qrConfig.value?.name ? `QR ${qrConfig.value.name}` : 'QR';
      if (qrOperationNumber.value) {
        reference += ` · Op: ${qrOperationNumber.value.trim()}`;
      }
      break;
    case 'kasnet-qr':
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
      }
      reference = `Kasnet QR: ${kasnetPago.value?.codigo_pago || ''}`.trim();
      break;
    case 'ligo-qr':
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
      }
      reference = `Ligo QR: ${ligoPago.value?.codigo_pago || ''}`.trim();
      break;
    case 'mercadopago':
      if (mpCobro.value?.estado !== 'pagado') {
        console.warn('⚠️ [PaymentModal] Mercado Pago aún no confirma el pago');
        return;
      }
      // Exactamente lo que cobró Mercado Pago: el backend lo compara con el
      // cobro y rechaza la venta si no coincide.
      amount = Number(mpCobro.value.monto_pagado ?? mpCobro.value.monto);
      reference = `MP op. ${mpCobro.value.mp_payment_id || ''}`.trim();
      break;
    case 'giftcard':
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
      }
      reference = `GC: ${giftCardCode.value}`;
      break;
    default:
      amount = Math.min(paymentAmount.value, props.remainingAmount);
      if (cartStore.appliedRounding !== 0 && props.payments.length > 0) {
        amount = Math.min(paymentAmount.value, props.remainingAmount - cartStore.appliedRounding);
      }
      reference = '';
  }

  console.log('💳 [PaymentModal] Agregando pago:', {
    method: paymentMethod.value,
    amount,
    reference,
    roundingAmount,
    roundingAmountType: typeof roundingAmount,
    isEfectivo: paymentMethod.value === 'efectivo',
    isDifferentFromZero: roundingAmount !== 0
  });

  // Emitir el evento con los datos del pago
  const paymentData = {
    method: paymentMethod.value,
    methodName: getPaymentMethodName(paymentMethod.value),
    amount: amount,
    reference: reference
  };

  // Agregar número de autorización si es pago con tarjeta
  if (paymentMethod.value === 'tarjeta' && cardCode.value.trim()) {
    paymentData.authorization_number = cardCode.value.trim();
    console.log('💳 [PaymentModal] authorization_number agregado:', cardCode.value);
  }

  // Agregar número de operación si es pago bancario
  if (paymentMethod.value === 'banco' && bankOperationNumber.value) {
    paymentData.authorization_number = bankOperationNumber.value.trim();
    console.log('🏦 [PaymentModal] authorization_number (operación bancaria) agregado:', bankOperationNumber.value);
  }

  // Agregar nº de operación (opcional) si es pago con QR
  if (paymentMethod.value === 'qr' && qrOperationNumber.value) {
    paymentData.authorization_number = qrOperationNumber.value.trim();
    console.log('🔳 [PaymentModal] authorization_number (operación QR) agregado:', qrOperationNumber.value);
  }

  // Cobro de Mercado Pago: el backend valida que figure pagado y lo enlaza a la venta
  if (paymentMethod.value === 'mercadopago' && mpCobro.value?.referencia) {
    paymentData.mpChargeRef = mpCobro.value.referencia;
  }

  // Agregar serie y número si es nota de crédito
  if (paymentMethod.value === 'nota_credito' && creditNoteNumber.value) {
    paymentData.credit_note_number = creditNoteNumber.value.trim();
    console.log('📄 [PaymentModal] credit_note_number agregado:', creditNoteNumber.value);
  }

  // Agregar redondeo solo si es efectivo y hay redondeo
  console.log('🔍 [PaymentModal] Verificando si agregar roundingAmount:', {
    method: paymentMethod.value,
    roundingAmount,
    shouldAdd: paymentMethod.value === 'efectivo' && roundingAmount !== 0
  });

  if (paymentMethod.value === 'efectivo' && roundingAmount !== 0) {
    paymentData.roundingAmount = roundingAmount;
    console.log('✅ [PaymentModal] roundingAmount agregado al paymentData');
  } else {
    console.log('❌ [PaymentModal] roundingAmount NO agregado');
  }

  console.log('📤 [PaymentModal] Emitiendo payment-added con:', paymentData);
  emit('payment-added', paymentData);

  // Siempre cerrar el modal después de agregar el pago
  closeModal();
};

const closeModal = () => {
  emit('update:modelValue', false);
  // Solo resetear el formulario, no la venta completa
  resetForm();
};

const closeTicket = () => {
  showTicket.value = false;
  emit('update:show-ticket', false);
};

const resetForm = () => {
  paymentMethod.value = '';
  paymentAmount.value = 0;
  cashAmount.value = 0;
  change.value = 0;
  cardCode.value = '';
  bankOperationNumber.value = '';
  creditNoteNumber.value = '';
  giftCardCode.value = '';
  currentReference.value = '';
  showTicket.value = false;
  showEmailForm.value = false;
  emailAddress.value = '';
  attemptedSubmit.value = false;
  paymentSuggestions.value = [];
  cashValidation.value = null;
  changeBreakdownDisplay.value = null;
  resetKasnet();
  resetLigo();
  resetMp();
  mpSinVenta.value = [];
};

// Propiedades computadas para el ticket
const totalPaid = computed(() => {
  const payments = displayPayments.value || [];
  return payments.reduce((sum, payment) => sum + payment.amount, 0);
});

const totalChange = computed(() => {
  const payments = displayPayments.value || [];
  const cashPayments = payments.filter(p => p.method === 'efectivo');
  let totalChangeAmount = 0;

  cashPayments.forEach(payment => {
    // Extraer el cambio de la referencia
    const match = payment.reference?.match(/Cambio: S\/\s*([\d.]+)/);
    if (match) {
      totalChangeAmount += parseFloat(match[1]);
    }
  });

  return Math.round(totalChangeAmount * 100) / 100;
});

// 🔧 FIX: Calcular redondeo SOLO para efectivo
// Si ya hay un pago en efectivo registrado, usar ese redondeo
// Si el método seleccionado es efectivo y es el primer pago, calcular redondeo anticipado
// 🔧 CRITICAL FIX: Si hay pagos previos y el método actual NO es efectivo, NO mostrar redondeo
// 🔧 CRITICAL FIX: Si es efectivo pero es pago parcial, NO mostrar redondeo
const roundingToDisplay = computed(() => {
  // 1. Si ya hay redondeo aplicado Y el método actual NO es efectivo Y hay pagos previos,
  //    NO mostrar redondeo (se eliminará al agregar el pago)
  if (cartStore.appliedRounding !== 0 && paymentMethod.value !== 'efectivo' && props.payments.length > 0) {
    console.log('🔍 [PaymentModal] Redondeo será eliminado al agregar método no-efectivo');
    return 0;
  }

  // 2. Si ya hay redondeo aplicado (pago en efectivo registrado), mostrarlo
  if (cartStore.appliedRounding !== 0) {
    console.log('🔍 [PaymentModal] Usando redondeo ya aplicado:', cartStore.appliedRounding);
    return cartStore.appliedRounding;
  }

  // 3. Si el método seleccionado es efectivo Y no hay pagos previos, calcular redondeo anticipado
  //    PERO SOLO si el monto ingresado cubre el 100% del total (pago completo)
  if (paymentMethod.value === 'efectivo' && props.payments.length === 0) {
    // Calcular el total redondeado esperado
    const totalBeforeRounding = props.total;
    const roundedTotal = Math.round(totalBeforeRounding * 10) / 10;
    const rounding = Math.round((roundedTotal - totalBeforeRounding) * 100) / 100;

    // Verificar si el pago coincide con el total redondeado
    const pagoCoincideConTotalRedondeado = Math.abs(cashAmount.value - roundedTotal) < 0.01;

    // Si hay monto ingresado y es menor al total Y NO coincide con el total redondeado → pago parcial
    if (cashAmount.value > 0 && cashAmount.value < props.total && !pagoCoincideConTotalRedondeado) {
      console.log('🔍 [PaymentModal] NO mostrar redondeo - pago parcial en efectivo', {
        cashAmount: cashAmount.value,
        total: props.total,
        roundedTotal,
        pagoCoincideConTotalRedondeado
      });
      return 0;
    }

    // Si es pago completo (monto >= total O coincide con total redondeado), calcular redondeo
    console.log('🔍 [PaymentModal] Calculando redondeo anticipado para pago completo:', {
      totalOriginal: totalBeforeRounding,
      totalRedondeado: roundedTotal,
      redondeo: rounding,
      cashAmount: cashAmount.value,
      pagoCoincideConTotalRedondeado
    });
    return rounding;
  }

  // 4. En cualquier otro caso (tarjeta, QR, etc.), NO mostrar redondeo
  return 0;
});

// Total a pagar considerando redondeo (solo si aplica)
const totalToPayDisplay = computed(() => {
  return props.total + roundingToDisplay.value;
});

// Saldo pendiente considerando redondeo (solo si aplica)
const remainingAmountDisplay = computed(() => {
  if (roundingToDisplay.value !== 0) {
    // Si hay redondeo a mostrar, usar el total redondeado
    const totalToPay = totalToPayDisplay.value;
    const totalPaidAmount = props.payments.reduce((sum, p) => sum + p.amount, 0);
    const remaining = Math.max(0, Math.round((totalToPay - totalPaidAmount) * 100) / 100);
    console.log('🔍 [PaymentModal] remainingAmountDisplay con redondeo:', {
      totalToPay,
      totalPaidAmount,
      remaining,
      roundingToDisplay: roundingToDisplay.value
    });
    return remaining;
  }
  // Si no hay redondeo, usar remainingAmount normal
  console.log('🔍 [PaymentModal] remainingAmountDisplay sin redondeo:', props.remainingAmount);
  return props.remainingAmount;
});

const roundingApplied = computed(() => {
  // Para el ticket: buscar el redondeo en el primer pago de efectivo
  const payments = displayPayments.value || [];
  const cashPayment = payments.find(p => p.method === 'efectivo');
  return cashPayment?.roundingAmount || cartStore.appliedRounding;
});

// Funciones helper para el ticket (similares a SaleDetail.vue)
const getCompanyInfo = () => {
  return buildCompanyInfo(authStore.selectedStore);
};

const getStoreAddress = () => {
  // Intentar obtener desde la respuesta de la orden
  if (props.completedSaleData?.store_address) {
    return props.completedSaleData.store_address;
  }

  // Intentar obtener desde authStore (tienda autenticada)
  const store = authStore.selectedStore;
  if (store?.direccionCompleta) {
    return store.direccionCompleta;
  }
  if (store?.direccion) {
    return store.direccion;
  }

  return null;
};

const getStorePhone = () => {
  // Intentar obtener desde la respuesta de la orden
  if (props.completedSaleData?.store_phone) {
    return props.completedSaleData.store_phone;
  }

  // Intentar obtener desde authStore (tienda autenticada)
  if (authStore.selectedStore?.telefono) {
    return authStore.selectedStore.telefono;
  }

  return null;
};

const getStoreName = () => {
  // Intentar obtener desde authStore
  if (authStore.selectedStore?.name) {
    return authStore.selectedStore.name;
  }

  // Intentar obtener desde la respuesta de la orden
  if (props.completedSaleData?.store_name) {
    return props.completedSaleData.store_name;
  }

  return 'LIMA'; // Default
};

const getNetsuiteCustomerCode = () => {
  // Prioridad 1: Desde displayCustomer
  if (displayCustomer.value?.netsuite_code) {
    return displayCustomer.value.netsuite_code;
  }

  // Prioridad 2: Desde completedSaleData
  if (props.completedSaleData?.customer?.netsuite_code) {
    return props.completedSaleData.customer.netsuite_code;
  }

  return null;
};

/**
 * Build order data object for thermal ESC/POS printing
 */
const buildThermalOrderData = () => ({
  companyInfo: getCompanyInfo(),
  storeName: getStoreName(),
  storeAddress: getStoreAddress(),
  storePhone: getStorePhone(),
  orderNumber: displayOrderNumber.value,
  billingDoc: displayBillingDocument.value,
  items: displayItems.value || [],
  payments: displayPayments.value || [],
  customer: displayCustomer.value,
  subtotal: displaySubtotal.value,
  tax: displayTax.value,
  icbper: displayIcbper.value,
  icbperRate: props.icbperRate,
  total: displayTotal.value,
  roundingAmount: displayRoundingAmount.value,
  totalAfterRounding: displayTotalAfterRounding.value,
  cajero: displayCajero.value,
  createdAt: props.completedSaleData?.createdAt || new Date().toISOString(),
});

const printTicket = async () => {
  // Intentar impresión térmica ESC/POS primero
  if (thermalReady.value) {
    const orderData = buildThermalOrderData();
    const printed = await thermalPrint(orderData);
    if (printed) {
      console.log('🖨️ [PaymentModal] Printed via thermal ESC/POS');
      return;
    }
  }

  // Fallback: PDF o window.print()
  if (displayBillingDocument.value?.files?.pdf) {
    console.log('📄 [PaymentModal] Opening billing document PDF:', displayBillingDocument.value.files.pdf);
    window.open(displayBillingDocument.value.files.pdf, '_blank');
  } else {
    console.log('🖨️ [PaymentModal] No PDF available, using window.print()');
    window.print();
  }
};

const printTicketDirect = async () => {
  console.log('🖨️ [PaymentModal] Printing ticket directly');

  // Intentar impresión térmica ESC/POS primero
  if (thermalReady.value) {
    const orderData = buildThermalOrderData();
    const printed = await thermalPrint(orderData);
    if (printed) {
      console.log('🖨️ [PaymentModal] Printed via thermal ESC/POS');
      return;
    }
    console.log('🖨️ [PaymentModal] Thermal print failed, falling back to HTML popup');
  }

  const companyInfo = getCompanyInfo();
  const storeName = getStoreName();
  const storeAddress = getStoreAddress();
  const storePhone = getStorePhone();
  const billingDoc = displayBillingDocument.value;
  const items = displayItems.value || [];
  const payments = displayPayments.value || [];
  const customer = displayCustomer.value;
  const createdAt = props.completedSaleData?.createdAt || new Date().toISOString();

  // Determinar tipo de documento
  let docType = 'COMPROBANTE ELECTRÓNICO';
  if (billingDoc?.serie) {
    const serie = billingDoc.serie.toString().toUpperCase();
    if (serie.startsWith('F')) docType = 'FACTURA ELECTRÓNICA';
    else if (serie.startsWith('B')) docType = 'BOLETA ELECTRÓNICA';
  }

  // Formatear fecha
  const formatDateLocal = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('es-PE', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const paper = getPaperFormat();

  const ticketHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Ticket de Venta #${displayOrderNumber.value}</title>
      <style>
        @page { size: ${paper.mm}mm auto; margin: 0; }
        body {
          font-family: 'Courier New', monospace;
          font-size: 11px;
          margin: 0;
          padding: 10px;
          width: ${paper.mm}mm;
        }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .line { border-top: 1px dashed #000; margin: 5px 0; }
        .item-row { display: flex; justify-content: space-between; margin: 2px 0; }
        .total { font-size: 13px; font-weight: bold; margin-top: 10px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 2px 0; }
        .right { text-align: right; }
        .small { font-size: 9px; }
        img { max-width: 60px; height: auto; }
      </style>
    </head>
    <body>
      <!-- Header -->
      ${companyInfo?.logoUrl ? `<div class="center"><img src="${companyInfo.logoUrl}" alt="Logo" /></div>` : ''}
      <div class="center bold">${companyInfo?.legalName || 'TICKET DE VENTA'}</div>
      ${storeAddress ? `<div class="center small">${storeAddress}</div>` : ''}
      ${companyInfo?.ruc ? `<div class="center small">RUC: ${companyInfo.ruc}</div>` : ''}
      ${storeName ? `<div class="center small">TIENDA ${storeName.toUpperCase()}</div>` : ''}
      ${storePhone ? `<div class="center small">TLF.: ${storePhone}</div>` : ''}
      <div class="line"></div>

      <!-- Información del Documento -->
      ${billingDoc ? `
        <div class="center bold">${docType}</div>
        <div class="center bold">${billingDoc.serie}-${billingDoc.correlative}</div>
      ` : `
        <div class="center bold">Nro: ${displayOrderNumber.value}</div>
      `}
      <div class="line"></div>

      <!-- Información General -->
      <div>Fecha: ${formatDateLocal(createdAt)}</div>
      <div>Cliente: ${customer?.name || 'Cliente General'}</div>
      ${customer?.document_number ? `<div>Doc: ${customer.document_number}</div>` : ''}
      <div class="line"></div>

      <!-- Productos -->
      <div class="bold">PRODUCTOS</div>
      <div class="line"></div>
      ${items.map(item => {
        const name = item.nombre || item.name || item.tittle || item.product_name || 'Producto';
        const price = parseFloat(item.precio || item.price || item.unit_price || 0);
        const quantity = parseFloat(item.quantity || item.cantidad || 1);
        const total = item.total !== undefined && item.total !== null ? parseFloat(item.total) : (quantity * price);
        const originalPrice = parseFloat(item.precio_original || item.original_price || item.precioOriginal || 0);
        const hasDiscount = originalPrice > price;
        const discountPercent = item.discount_percent || item.promocion?.value || item.promotion?.value || null;
        // Formatear precio unitario con precisión adecuada
        const formatPrice = (p) => { const n = parseFloat(p) || 0; const r2 = Math.round(n * 100) / 100; return Math.abs(n - r2) > 0.001 ? n.toFixed(3) : n.toFixed(2); };
        return `
          <div>
            ${name}${discountPercent ? ` <span style="font-size: 9px; background: #fee2e2; color: #dc2626; padding: 1px 3px; border-radius: 2px;">-${discountPercent}%</span>` : ''}
            <table>
              <tr>
                <td>${quantity} x ${hasDiscount ? `<span style="text-decoration: line-through; color: #999;">S/ ${formatPrice(originalPrice)}</span> ` : ''}S/ ${formatPrice(price)}</td>
                <td class="right">S/ ${total.toFixed(2)}</td>
              </tr>
            </table>
          </div>
        `;
      }).join('')}
      <div class="line"></div>

      <!-- Totales -->
      <table>
        <tr>
          <td>OPERACIONES GRAVADAS:</td>
          <td class="right">S/ ${parseFloat(displaySubtotal.value || 0).toFixed(2)}</td>
        </tr>
        <tr>
          <td>IGV (18%):</td>
          <td class="right">S/ ${parseFloat(displayTax.value || 0).toFixed(2)}</td>
        </tr>
        ${parseFloat(displayIcbper.value || 0) > 0 ? `
        <tr>
          <td>ICBPER (${parseFloat(props.icbperRate).toFixed(2)} x bolsa):</td>
          <td class="right">S/ ${parseFloat(displayIcbper.value).toFixed(2)}</td>
        </tr>
        ` : ''}
        ${displayRoundingAmount.value && parseFloat(displayRoundingAmount.value) !== 0 ? `
        <tr>
          <td>Redondeo:</td>
          <td class="right">S/ ${parseFloat(displayRoundingAmount.value).toFixed(2)}</td>
        </tr>
        ` : ''}
        <tr class="total">
          <td>TOTAL GENERAL S/:</td>
          <td class="right">S/ ${parseFloat(displayTotalAfterRounding.value || displayTotal.value || 0).toFixed(2)}</td>
        </tr>
      </table>

      <!-- Pagos -->
      ${payments.length > 0 ? `
        <div class="line"></div>
        <div class="bold">PAGOS</div>
        ${payments.map(p => `
          <div class="item-row">
            <span>${p.methodName || p.method_name || p.metodo || p.method || 'Pago'}</span>
            <span>S/ ${parseFloat(p.amount || p.monto || 0).toFixed(2)}</span>
          </div>
        `).join('')}
      ` : ''}
      <div class="line"></div>

      <!-- Footer Legal -->
      ${companyInfo?.sunat ? `
        <div class="center small" style="margin-bottom: 5px;">
          ${companyInfo.sunat.authorizationText || ''}
        </div>
        <div class="center small" style="margin-bottom: 10px;">
          ${companyInfo.sunat.representationText || ''}
        </div>
      ` : ''}

      <!-- QR Code -->
      ${billingDoc?.files?.pdf ? `
        <div class="center" style="margin: 10px 0;">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(billingDoc.files.pdf)}" alt="QR Comprobante" style="width: 120px; height: 120px; border: 1px solid #ccc; padding: 4px;" />
        </div>
      ` : ''}

      <!-- Website -->
      ${companyInfo?.website ? `
        <div class="center small" style="margin-bottom: 10px;">
          Para más productos visita<br />
          <span class="bold">${companyInfo.website}</span>
        </div>
      ` : ''}

      <div class="center bold">¡Gracias por su compra!</div>
      <div class="center small">${formatDateLocal(createdAt)}</div>
      ${displayCajero.value ? `<div class="center small">Cajero: ${displayCajero.value}</div>` : ''}
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'width=300,height=600');
  if (!printWindow) {
    console.error('❌ [PaymentModal] Could not open print window');
    return;
  }
  printWindow.document.write(ticketHTML);
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.focus();
    printWindow.print();
    setTimeout(() => printWindow.close(), 1000);
  };
};

const finalizeSale = () => {
  // Emitir evento para finalizar la venta
  emit('sale-finalized');
  closeModal();
};

const sendByEmail = async () => {
  if (sendingEmail.value) return;

  // Email destino: el del cliente si existe, sino el ingresado manualmente
  const targetEmail = (displayCustomer.value?.email || emailAddress.value || '').trim();

  if (!targetEmail) {
    // No hay email del cliente: abrir el formulario para ingresarlo
    showEmailForm.value = true;
    return;
  }

  // Si se ingresó manualmente, validar formato
  if (!displayCustomer.value?.email && !isValidEmail.value) return;

  // Necesitamos el ID de la orden ya creada para reenviar el comprobante
  const orderId = props.completedSaleData?.orderId;
  if (!orderId) {
    alert('No se pudo enviar el email: la venta no tiene un ID asociado. Puedes reenviarlo desde el detalle de la venta.');
    return;
  }

  try {
    sendingEmail.value = true;
    const response = await ordersApi.resendInvoiceEmail(orderId, targetEmail);

    // El interceptor de axios normaliza la respuesta a { success: true/false }
    if (response?.success) {
      alert(`Comprobante enviado por email a ${targetEmail}`);
      showEmailForm.value = false;
      emailAddress.value = '';
    } else {
      throw new Error(response?.message || 'Error al enviar el email');
    }
  } catch (err) {
    console.error('Error enviando comprobante por email:', err);
    alert(`No se pudo enviar el email: ${err.message || 'Error desconocido'}`);
  } finally {
    sendingEmail.value = false;
  }
};

const sendByWhatsApp = () => {
  // Obtener datos del comprobante y cliente
  const phone = displayCustomer.value?.phone;
  const pdfUrl = displayBillingDocument.value?.files?.pdf;
  const serie = displayBillingDocument.value?.serie;
  const correlative = displayBillingDocument.value?.correlative;
  const total = displayTotal.value;

  if (!phone || !pdfUrl) {
    console.error('No hay teléfono o PDF disponible');
    return;
  }

  // Limpiar número de teléfono (remover espacios y caracteres especiales)
  let cleanPhone = phone.replace(/[\s\-\(\)]/g, '');

  // Agregar código de país +51 (Perú) si no lo tiene
  if (!cleanPhone.startsWith('51') && !cleanPhone.startsWith('+51')) {
    cleanPhone = '51' + cleanPhone;
  }

  // Remover el símbolo + si existe
  cleanPhone = cleanPhone.replace('+', '');

  // Crear mensaje con información del comprobante y enlace al PDF (sin emojis)
  const documentNumber = serie && correlative ? `${serie}-${correlative}` : displayOrderNumber.value;
  const message = `Hola!\n\nTe compartimos tu comprobante de pago:\n\n*${documentNumber}*\nTotal: *${formatCurrency(total)}*\n\nVer/Descargar PDF:\n${pdfUrl}\n\nGracias por tu compra!`;

  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

  console.log('📱 [PaymentModal] Opening WhatsApp:', { phone: cleanPhone, documentNumber, pdfUrl });

  // Abrir WhatsApp Web en una nueva ventana
  window.open(whatsappUrl, '_blank');
};

// Formateo de moneda (now imported from utils/formatters.js)

// Watcher para mostrar el ticket cuando cambia la propiedad showTicket
watch(() => props.showTicket, (newValue) => {
  if (newValue) {
    showTicket.value = true;
    // Limpiar el estado de emisión manual al abrir el ticket de una venta nueva.
    emittedDocument.value = null;
    emitError.value = null;
  }
});

// Watcher para emitir el evento update:show-ticket cuando cambia showTicket
watch(showTicket, (newValue) => {
  emit('update:show-ticket', newValue);
});

// Watcher para recalcular cambio cuando cambia el monto en efectivo
watch(cashAmount, () => {
  if (paymentMethod.value === 'efectivo') {
    calculateChange();
  }
});

// Inicialización
watch(() => props.modelValue, (newVal) => {
  if (newVal) {
    resetForm();
    // Cargar (cacheada) la config de formas de pago de la tienda.
    paymentMethodsStore.fetchActive();
  }
});
</script>
