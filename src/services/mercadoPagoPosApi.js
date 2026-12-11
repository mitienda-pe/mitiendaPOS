import apiClient from './axios';

/**
 * Cobro con link de Mercado Pago.
 *
 * En caja (inmediato): se genera el link por el monto, el cliente lo paga con
 * su celular (escanea el QR o lo recibe por WhatsApp) y el POS consulta el
 * estado hasta que Mercado Pago confirma. Recién ahí se agrega el pago; al
 * crear la venta, el backend exige que el cobro (`mp_charge_ref`) figure pagado.
 *
 * Diferido: la venta se registra impaga (payment_mode 'mp_link') y después se
 * genera el link para esa venta. Cuando el cliente paga, el backend registra el
 * cobro solo (webhook + conciliación), sin que nadie toque el POS.
 *
 * Todas las funciones devuelven { success, data, error } y no lanzan.
 */
const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.messages?.error || error.message || fallback;

async function call(fn, fallback) {
  try {
    const response = await fn();
    return { success: response.data.success !== false, data: response.data.data };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error, fallback),
      data: error.response?.data?.data ?? null,
      status: error.response?.status,
    };
  }
}

export const mercadoPagoPosApi = {
  initiate({ monto, cajero_id }) {
    return call(
      () => apiClient.post('/pos/payments/mercadopago/initiate', { monto, cajero_id }),
      'No se pudo generar el link de Mercado Pago'
    );
  },

  status(referencia) {
    return call(
      () => apiClient.get(`/pos/payments/mercadopago/status/${encodeURIComponent(referencia)}`),
      'No se pudo consultar el cobro'
    );
  },

  cancel(referencia) {
    return call(
      () => apiClient.post(`/pos/payments/mercadopago/cancel/${encodeURIComponent(referencia)}`),
      'No se pudo cancelar el cobro'
    );
  },

  /** Cobros pagados en caja que no terminaron en venta (últimas 24 h). */
  unclaimed() {
    return call(
      () => apiClient.get('/pos/payments/mercadopago/unclaimed'),
      'No se pudieron consultar los cobros pendientes'
    );
  },

  /** Link para una venta ya registrada e impaga. Vence el anterior si lo había. */
  createOrderLink(orderId, { vigencia_horas, cajero_id } = {}) {
    return call(
      () => apiClient.post(`/pos/orders/${orderId}/mp-link`, { vigencia_horas, cajero_id }),
      'No se pudo generar el link de Mercado Pago'
    );
  },

  getOrderLink(orderId) {
    return call(
      () => apiClient.get(`/pos/orders/${orderId}/mp-link`),
      'No se pudo consultar el link de Mercado Pago'
    );
  },
};

/** Texto para WhatsApp con el link. */
export function mpWhatsappUrl(url, total, telefono = '') {
  const texto = encodeURIComponent(`Puedes pagar ${total} con Mercado Pago aquí: ${url}`);
  const tel = (telefono || '').replace(/\D/g, '');
  // Sin teléfono, wa.me abre el selector de contactos.
  return tel ? `https://wa.me/${tel}?text=${texto}` : `https://wa.me/?text=${texto}`;
}
