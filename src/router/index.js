import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useShiftStore } from '../stores/shift';

// Lazy-loaded components
const Landing = () => import('../views/Landing.vue');
const Login = () => import('../views/Login.vue');
const CashierLogin = () => import('../views/CashierLogin.vue');
const POS = () => import('../views/POS.vue');
const Dashboard = () => import('../views/Dashboard.vue');
const Inventory = () => import('../views/Inventory.vue');
const Customers = () => import('../views/Customers.vue');
const Vouchers = () => import('../views/Vouchers.vue');
const Menu = () => import('../views/Menu.vue');
const Returns = () => import('../views/Returns.vue');
const Sales = () => import('../views/Sales.vue');
const Promotions = () => import('../views/Promotions.vue');
const Cashier = () => import('../views/Cashier.vue');
const Branches = () => import('../views/Branches.vue');
const Preferences = () => import('../views/Preferences.vue');
const Settings = () => import('../views/Settings.vue');
const CashierAccountsHierarchy = () => import('../views/CashierAccountsHierarchy.vue');
const NetsuiteBranches = () => import('../views/NetsuiteBranches.vue');
const NetsuiteUsers = () => import('../views/NetsuiteUsers.vue');
const NetsuiteGeneralConfig = () => import('../views/NetsuiteGeneralConfig.vue');
const NetsuiteSync = () => import('../views/NetsuiteSync.vue');
const Help = () => import('../views/Help.vue');

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { requiresAuth: false }
  },
  {
    path: '/cashier-login',
    name: 'CashierLogin',
    component: CashierLogin,
    meta: { requiresAuth: false }
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('../views/Register.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: () => import('../views/ForgotPassword.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/reset-password',
    name: 'ResetPassword',
    component: () => import('../views/ResetPassword.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/menu',
    name: 'Menu',
    component: Menu,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/pos',
    name: 'POS',
    component: POS,
    meta: { requiresAuth: true, requiresActiveShift: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: Dashboard,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/inventory',
    name: 'Inventory',
    component: Inventory,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/inventory/create',
    name: 'CreateProduct',
    component: () => import('../views/CreateProduct.vue'),
    // Solo admin/supervisor. La vista refuerza esto considerando también el rol
    // del cajero activo (login por PIN), ya que el guard solo mira authStore.
    meta: { requiresAuth: true, roles: ['supervisor', 'administrador'] }
  },
  {
    path: '/inventory/import',
    name: 'ImportProducts',
    component: () => import('../views/ImportProducts.vue'),
    meta: { requiresAuth: true, roles: ['supervisor', 'administrador'] }
  },
  {
    path: '/inventory/:id/edit',
    name: 'EditProduct',
    // Reutiliza el formulario de CreateProduct en modo edición (detecta route.params.id).
    component: () => import('../views/CreateProduct.vue'),
    meta: { requiresAuth: true, roles: ['supervisor', 'administrador'] }
  },
  {
    path: '/customers',
    name: 'Customers',
    component: Customers,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/vouchers',
    name: 'Vouchers',
    component: Vouchers,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/returns',
    name: 'Returns',
    component: Returns,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    // Ruta antigua de Documentos: los comprobantes ahora se ven como una
    // columna dentro del historial de Ventas. Se mantiene el redirect por compatibilidad.
    path: '/documents',
    redirect: '/sales'
  },
  {
    path: '/sales',
    name: 'Sales',
    component: Sales,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/sales/:id',
    name: 'SaleDetail',
    component: () => import('../views/SaleDetail.vue'),
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/cotizaciones',
    name: 'Cotizaciones',
    component: () => import('../views/Cotizaciones.vue'),
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/promotions',
    name: 'Promotions',
    component: Promotions,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/promotions/:id',
    name: 'PromotionDetail',
    component: () => import('../views/PromotionDetail.vue'),
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/cashier',
    name: 'Cashier',
    component: Cashier,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/my-shift',
    name: 'MyShift',
    component: () => import('../views/MyShift.vue'),
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/shifts',
    name: 'Shifts',
    component: () => import('../views/Shifts.vue'),
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/shifts/:id',
    name: 'ShiftDetail',
    component: () => import('../views/ShiftDetail.vue'),
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    // Stock y compras: compras a proveedores con costo, kardex y transferencias.
    // Solo administración; el menú lo oculta en tiendas con NetSuite y el API
    // responde 403 ahí.
    path: '/stock',
    component: () => import('../views/stock/StockHubView.vue'),
    meta: { requiresAuth: true, roles: ['supervisor', 'administrador'] },
    children: [
      { path: '', redirect: '/stock/purchases' },
      {
        path: 'purchases',
        name: 'StockPurchases',
        component: () => import('../views/stock/PurchasesView.vue')
      },
      {
        path: 'suppliers',
        name: 'StockSuppliers',
        component: () => import('../views/stock/SuppliersView.vue')
      },
      {
        path: 'movements',
        name: 'InventoryMovements',
        component: () => import('../views/settings/InventoryMovementsView.vue'),
        meta: { requiresModule: 'branchStock' }
      },
      {
        path: 'transfers',
        name: 'InventoryTransfers',
        component: () => import('../views/settings/InventoryTransfersView.vue'),
        meta: { requiresModule: 'branchStock' }
      },
      {
        path: 'branch-stock',
        name: 'BranchStock',
        component: () => import('../views/settings/BranchStockView.vue'),
        meta: { requiresModule: 'branchStock' }
      }
    ]
  },
  {
    path: '/settings',
    component: Settings,
    meta: { requiresAuth: true, roles: ['supervisor', 'administrador'] },
    children: [
      {
        path: '',
        redirect: '/settings/branches'
      },
      {
        path: 'branches',
        name: 'Branches',
        component: Branches
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('../views/Users.vue')
      },
      {
        path: 'printer',
        name: 'PrinterSettings',
        component: () => import('../components/settings/PrinterSettings.vue')
      },
      {
        path: 'info',
        name: 'StoreInfo',
        component: () => import('../views/settings/StoreInfoView.vue'),
        meta: { requiresModule: 'storeInfo' }
      },
      {
        path: 'preferences',
        name: 'BusinessPreferences',
        component: () => import('../views/settings/BusinessPreferencesView.vue'),
        meta: { requiresModule: 'preferences' }
      },
      {
        path: 'brands',
        name: 'Brands',
        component: () => import('../views/settings/BrandsListView.vue'),
        meta: { requiresModule: 'brands' }
      },
      {
        path: 'categories',
        name: 'Categories',
        component: () => import('../views/settings/CategoriesListView.vue'),
        meta: { requiresModule: 'categories' }
      },
      {
        path: 'billing',
        name: 'BillingProviders',
        component: () => import('../views/settings/billing/BillingProvidersView.vue'),
        meta: { requiresModule: 'billing' }
      },
      {
        path: 'billing/nubefact',
        name: 'NubefactConfig',
        component: () => import('../views/settings/billing/NubefactConfigView.vue'),
        meta: { requiresModule: 'billing' }
      },
      {
        path: 'billing/bizlinks',
        name: 'BizlinksConfig',
        component: () => import('../views/settings/billing/BizlinksConfigView.vue'),
        meta: { requiresModule: 'billing' }
      },
      {
        // La tienda tiene que estar habilitada (SUNAT_SERVICE_ALLOWED_STORES): la
        // vista lo consulta al montar y el backend rechaza la escritura si no.
        path: 'billing/sunat',
        name: 'SunatConfig',
        component: () => import('../views/settings/billing/SunatConfigView.vue'),
        meta: { requiresModule: 'billing' }
      },
      {
        path: 'reports',
        name: 'Reports',
        component: () => import('../views/settings/ReportsView.vue'),
        meta: { requiresModule: 'reports' }
      },
      {
        path: 'payment-methods',
        name: 'PaymentMethods',
        component: () => import('../views/settings/PaymentMethodsView.vue'),
        meta: { requiresModule: 'paymentMethods' }
      },
      // Se mudaron a /stock: enlaces viejos y marcadores siguen funcionando.
      { path: 'branch-stock', redirect: '/stock/branch-stock' },
      { path: 'inventory-movements', redirect: '/stock/movements' },
      { path: 'inventory-transfers', redirect: '/stock/transfers' },
      {
        path: 'netsuite/preferences',
        name: 'Preferences',
        component: Preferences
      },
      {
        path: 'netsuite/general',
        name: 'NetsuiteGeneralConfig',
        component: NetsuiteGeneralConfig
      },
      {
        path: 'netsuite/branches',
        name: 'NetsuiteBranches',
        component: NetsuiteBranches
      },
      {
        path: 'netsuite/users',
        name: 'NetsuiteUsers',
        component: NetsuiteUsers
      },
      {
        path: 'netsuite/cashier-accounts',
        name: 'CashierAccounts',
        component: CashierAccountsHierarchy
      },
      {
        path: 'netsuite/sync',
        name: 'NetsuiteSync',
        component: NetsuiteSync,
        meta: { adminOnly: true }
      }
    ]
  },
  {
    path: '/help',
    name: 'Help',
    component: Help,
    meta: { requiresAuth: true, roles: ['cajero', 'supervisor', 'administrador'] }
  },
  {
    path: '/superadmin/stores',
    name: 'SuperAdminStores',
    component: () => import('../views/SuperAdminStores.vue'),
    meta: { requiresAuth: true, requiresSuperAdmin: true }
  },
  {
    // Landing pública del producto. El guard manda a /menu si ya hay sesión,
    // así que el cajero nunca aterriza en el marketing.
    path: '/',
    name: 'Landing',
    component: Landing,
    meta: { requiresAuth: false }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

// Navigation guard
router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore();
  const shiftStore = useShiftStore();
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth);
  const requiresActiveShift = to.meta.requiresActiveShift;
  const requiredRoles = to.meta.roles;

  // Páginas de entrada, accesibles sin sesión. Con sesión abierta no tienen
  // sentido: la raíz es la landing pública, no el destino del cajero.
  const isEntryPage = to.path === '/' || to.path === '/login' || to.path === '/cashier-login';

  // Check authentication
  if (requiresAuth && !authStore.isAuthenticated) {
    // Redirigir a login de cajeros por defecto (más común en POS)
    // El usuario puede cambiar manualmente a /login si es admin
    next('/cashier-login');
    return;
  }

  // Superadmin-only routes (p.ej. el selector de tiendas para impersonar)
  if (to.meta.requiresSuperAdmin && !authStore.isSuperAdmin) {
    next('/menu');
    return;
  }

  // Check role permissions
  if (requiresAuth && requiredRoles && !requiredRoles.includes(authStore.userRole)) {
    next('/unauthorized');
    return;
  }

  // Check module gating (flags from /pos/access). Fail-open if flags not yet
  // loaded; the backend (CheckModuleAccess) is the real gate. Only block when a
  // flag is explicitly disabled for the store.
  const requiredModule = to.meta.requiresModule;
  if (requiresAuth && requiredModule) {
    const flags = authStore.accessFlags;
    if (flags && Object.keys(flags).length > 0 && flags[requiredModule] === false) {
      next('/settings/branches');
      return;
    }
  }

  // Check active shift for POS
  if (requiresActiveShift) {
    // Ensure shift store is loaded
    if (!shiftStore.activeShift) {
      await shiftStore.fetchActiveShift();
    }

    if (!shiftStore.hasActiveShift) {
      console.warn('🚫 [ROUTER] Access to POS denied - No active shift');
      alert('⚠️ Debes abrir un turno de caja para acceder al POS');
      next('/menu');
      return;
    }
  }

  // Redirect to menu if already authenticated and trying to access entry pages
  if (isEntryPage && authStore.isAuthenticated) {
    next('/menu');
    return;
  }

  next();
});

export default router;
