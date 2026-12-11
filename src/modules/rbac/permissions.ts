import type { SystemRoleCode } from '@/constants';

export interface PermissionDefinition {
  code: string;
  module: string;
  description: string;
}

export const PERMISSIONS: PermissionDefinition[] = [
  { code: 'user.view', module: 'users', description: 'View customer and user accounts' },
  {
    code: 'user.manage',
    module: 'users',
    description: 'Suspend, activate, or manage user accounts',
  },
  { code: 'role.manage', module: 'rbac', description: 'Manage roles and permission assignments' },
  {
    code: 'seller.view',
    module: 'sellers',
    description: 'View seller profiles and onboarding status',
  },
  {
    code: 'seller.approve',
    module: 'sellers',
    description: 'Approve or reject seller KYC submissions',
  },
  {
    code: 'seller.suspend',
    module: 'sellers',
    description: 'Suspend or reactivate seller accounts',
  },
  { code: 'product.view', module: 'products', description: 'View internal product listings' },
  { code: 'product.create', module: 'products', description: 'Create new products and variants' },
  {
    code: 'product.update',
    module: 'products',
    description: 'Update product pricing and attributes',
  },
  { code: 'product.delete', module: 'products', description: 'Delete or archive products' },
  { code: 'product.approve', module: 'products', description: 'Approve or reject seller products' },
  {
    code: 'category.manage',
    module: 'categories',
    description: 'Create, update, and delete categories',
  },
  { code: 'brand.manage', module: 'brands', description: 'Create, update, and delete brands' },
  { code: 'warehouse.view', module: 'warehouses', description: 'View dark store details and bins' },
  {
    code: 'warehouse.manage',
    module: 'warehouses',
    description: 'Manage warehouses, bins, and staff',
  },
  {
    code: 'inventory.view',
    module: 'inventory',
    description: 'View stock quantities and movement history',
  },
  {
    code: 'inventory.update',
    module: 'inventory',
    description: 'Record stock inward, outward, expiry, damage, adjustments',
  },
  {
    code: 'inventory.transfer',
    module: 'inventory',
    description: 'Transfer stock across warehouses',
  },
  { code: 'order.view', module: 'orders', description: 'View authorized orders and timelines' },
  { code: 'order.create', module: 'orders', description: 'Create customer orders' },
  {
    code: 'order.update',
    module: 'orders',
    description: 'Transition authorized order fulfillment states',
  },
  { code: 'order.cancel', module: 'orders', description: 'Cancel eligible orders' },
  {
    code: 'payment.view',
    module: 'payments',
    description: 'View payment transactions and invoices',
  },
  {
    code: 'refund.approve',
    module: 'refunds',
    description: 'Approve and initiate customer refunds',
  },
  { code: 'coupon.manage', module: 'coupons', description: 'Manage promotional coupons' },
  {
    code: 'commission.manage',
    module: 'commissions',
    description: 'Configure seller and category commission rules',
  },
  {
    code: 'settlement.manage',
    module: 'settlements',
    description: 'Generate settlements and record seller payouts',
  },
  {
    code: 'delivery.assign',
    module: 'delivery',
    description: 'Assign or reassign delivery partners',
  },
  {
    code: 'delivery.manage',
    module: 'delivery',
    description: 'Approve delivery partner KYC and manage fleet',
  },
  {
    code: 'delivery.execute',
    module: 'delivery',
    description: 'Accept assignments, pickup, and verify delivery OTP',
  },
  {
    code: 'support.manage',
    module: 'support',
    description: 'Manage customer support tickets, chat, and escalations',
  },
  {
    code: 'notification.manage',
    module: 'notifications',
    description: 'Manage notification templates and broadcasts',
  },
  { code: 'cms.manage', module: 'cms', description: 'Manage homepage banners and legal content' },
  {
    code: 'report.view',
    module: 'analytics',
    description: 'View analytics dashboards and export reports',
  },
  { code: 'audit.view', module: 'audit', description: 'Inspect immutable platform audit logs' },
  {
    code: 'settings.manage',
    module: 'settings',
    description: 'Modify GST and platform system settings',
  },
];

export const ROLE_DESCRIPTIONS: Record<SystemRoleCode, { name: string; description: string }> = {
  SUPER_ADMIN: { name: 'Super Admin', description: 'Full platform governance and RBAC control' },
  ADMIN: { name: 'Admin', description: 'Marketplace operations, approvals, and governance' },
  SELLER: { name: 'Seller', description: 'Multi-vendor catalog, orders, and settlements' },
  WAREHOUSE_MANAGER: {
    name: 'Warehouse Manager',
    description: 'Dark store inventory, bins, staff, and fulfillment',
  },
  WAREHOUSE_STAFF: {
    name: 'Warehouse Staff',
    description: 'Order picking, packing, and stock inward',
  },
  DELIVERY_PARTNER: {
    name: 'Delivery Partner',
    description: 'Hyperlocal pickup, navigation, and OTP delivery',
  },
  CUSTOMER_SUPPORT: {
    name: 'Customer Support',
    description: 'Ticket triage, live chat, and refund coordination',
  },
  CUSTOMER: { name: 'Customer', description: 'Storefront buyer account' },
};

export const ROLE_PERMISSION_MAP: Record<SystemRoleCode, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((p) => p.code),
  ADMIN: PERMISSIONS.map((p) => p.code).filter((code) => code !== 'role.manage'),
  SELLER: [
    'product.view',
    'product.create',
    'product.update',
    'product.delete',
    'inventory.view',
    'inventory.update',
    'warehouse.view',
    'order.view',
    'order.update',
    'payment.view',
    'report.view',
  ],
  WAREHOUSE_MANAGER: [
    'warehouse.view',
    'warehouse.manage',
    'inventory.view',
    'inventory.update',
    'inventory.transfer',
    'order.view',
    'order.update',
    'delivery.assign',
    'report.view',
  ],
  WAREHOUSE_STAFF: [
    'warehouse.view',
    'inventory.view',
    'inventory.update',
    'order.view',
    'order.update',
  ],
  DELIVERY_PARTNER: ['delivery.execute', 'order.view'],
  CUSTOMER_SUPPORT: [
    'user.view',
    'order.view',
    'order.cancel',
    'payment.view',
    'support.manage',
    'report.view',
  ],
  CUSTOMER: ['order.view', 'order.create', 'order.cancel'],
};
