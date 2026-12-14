<template>
  <div class="h-full overflow-y-auto bg-gray-100">
    <div class="p-4 sm:p-6 max-w-6xl mx-auto">
      <nav class="flex gap-1 overflow-x-auto border-b border-gray-200 mb-6 -mx-1 px-1">
        <router-link
          v-for="tab in tabs"
          :key="tab.to"
          :to="tab.to"
          class="px-4 py-2 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors"
          :class="route.path.startsWith(tab.to)
            ? 'border-primary-600 text-primary-700 font-medium'
            : 'border-transparent text-gray-600 hover:text-gray-800'"
        >
          {{ tab.label }}
        </router-link>
      </nav>

      <router-view />
    </div>
  </div>
</template>

<script setup>
/**
 * Stock y compras: un solo lugar para todo lo que mueve el stock fuera de la
 * venta. Compras y proveedores están en todas las tiendas; el kardex, las
 * transferencias y el stock por almacén dependen del módulo de stock por
 * sucursal (flag `branchStock` de /pos/access).
 */
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../../stores/auth';

const route = useRoute();
const authStore = useAuthStore();

const tabs = computed(() => {
  const list = [
    { to: '/stock/purchases', label: 'Compras' },
    { to: '/stock/suppliers', label: 'Proveedores' },
  ];
  if (authStore.canBranchStock) {
    list.push(
      { to: '/stock/movements', label: 'Movimientos' },
      { to: '/stock/transfers', label: 'Transferencias' },
      { to: '/stock/branch-stock', label: 'Stock por almacén' },
    );
  }
  return list;
});
</script>
