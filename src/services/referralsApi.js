import apiClient from './axios';

/**
 * Referidos (doctores, afiliados) para atribuirles una venta del POS.
 *
 * Los códigos se administran en el backoffice (Marketing > Referidos). Acá solo
 * se buscan los ACTIVOS para que el cajero elija uno; el servidor vuelve a
 * validar el código al registrar la venta.
 *
 * Usa `pos/referral-codes` y no `referral-codes`: ese último exige el permiso
 * del módulo por usuario y un cajero no lo suele tener.
 */
export const referralsApi = {
  /**
   * Busca por nombre, código o documento. Sin término devuelve los primeros
   * por nombre. Respuesta: [{ code, name, document }].
   */
  async search(term = '') {
    const response = await apiClient.get('/pos/referral-codes', {
      params: { search: term || undefined }
    });
    return response.data?.data ?? [];
  }
};
