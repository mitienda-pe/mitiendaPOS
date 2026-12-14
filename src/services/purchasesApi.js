import apiClient from './axios';

/**
 * Compras de mercadería con costo, y proveedores (mismo API que el backoffice).
 *
 * Los montos vienen SIN IGV (o tal como se pagaron, si la tienda declaró que no
 * cobra IGV); `igv` y `total` aparte. Al recibir una compra el API suma el
 * stock y recalcula el costo promedio ponderado de cada producto.
 *
 * Abierto a todas las tiendas salvo las que usan un ERP (NetSuite) para el
 * inventario: ahí el API responde 403.
 */

export const PURCHASE_DOCUMENT_TYPES = [
  { value: 'factura', label: 'Factura' },
  { value: 'boleta', label: 'Boleta' },
  { value: 'guia', label: 'Guía de remisión' },
  { value: 'nota_venta', label: 'Nota de venta' },
  { value: 'ticket', label: 'Ticket' },
  { value: 'otro', label: 'Otro' },
];

export const PURCHASE_STATUS_LABELS = {
  borrador: 'Borrador',
  recibida: 'Recibida',
  anulada: 'Anulada',
};

export const SUPPLIER_DOCUMENT_TYPES = ['RUC', 'DNI', 'CE', 'OTRO'];

function unwrap(response) {
  const body = response?.data ?? {};
  return body.data ?? body;
}

/** Mensaje legible de un error del API (CI4 responde `messages.error` o `message`). */
export function apiError(e, fallback) {
  const data = e?.response?.data;
  if (data?.messages?.error) return data.messages.error;
  if (data?.messages && typeof data.messages === 'object') {
    const first = Object.values(data.messages)[0];
    if (typeof first === 'string') return first;
  }
  return data?.message || fallback;
}

export const purchasesApi = {
  /** Filtros: estado, proveedor_id, desde, hasta, q, page, per_page. */
  async list(filters = {}) {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') qs.append(k, String(v));
    });
    return unwrap(await apiClient.get(`/purchases?${qs.toString()}`));
  },

  async get(id) {
    return unwrap(await apiClient.get(`/purchases/${id}`));
  },

  /**
   * payload: { proveedor_id, almacen_id, comprobante_tipo, comprobante_serie,
   *   comprobante_numero, fecha_emision, precios_incluyen_igv, nota, recibir,
   *   items: [{ producto_id, productoatributo_id, cantidad, costo_unitario }] }
   */
  async create(payload) {
    return unwrap(await apiClient.post('/purchases', payload));
  },

  async receive(id) {
    return unwrap(await apiClient.post(`/purchases/${id}/receive`));
  },

  async void(id, motivo) {
    return unwrap(await apiClient.post(`/purchases/${id}/void`, { motivo: motivo || undefined }));
  },

  /** Almacenes donde el usuario puede recibir compras + cuál es el de por defecto. */
  async warehouses() {
    return unwrap(await apiClient.get('/purchases/warehouses'));
  },

  /** Producto + variantes con saldo y costo actual. No requiere el módulo de inventario. */
  async units(productoId, almacenId) {
    const qs = new URLSearchParams({ producto_id: String(productoId) });
    if (almacenId) qs.append('almacen_id', String(almacenId));
    return unwrap(await apiClient.get(`/purchases/units?${qs.toString()}`));
  },
};

export const suppliersApi = {
  async list({ q, incluirInactivos } = {}) {
    const qs = new URLSearchParams();
    if (q) qs.append('q', q);
    if (incluirInactivos) qs.append('incluir_inactivos', '1');
    return unwrap(await apiClient.get(`/suppliers?${qs.toString()}`));
  },

  async create(payload) {
    return unwrap(await apiClient.post('/suppliers', payload));
  },

  async update(id, payload) {
    return unwrap(await apiClient.put(`/suppliers/${id}`, payload));
  },

  async deactivate(id) {
    return unwrap(await apiClient.delete(`/suppliers/${id}`));
  },
};

export default purchasesApi;
