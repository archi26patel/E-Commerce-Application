export const BRAND_NAME = 'QUICKORA' as const;
export const PRIMARY_CURRENCY = 'INR' as const;
export const CURRENCY_SYMBOL = '₹' as const;
export const SESSION_COOKIE_NAME = 'quickora_session' as const;
export const GUEST_CART_COOKIE_NAME = 'quickora_guest_cart' as const;
export const LOCATION_COOKIE_NAME = 'quickora_location' as const;

export const SYSTEM_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'SELLER',
  'WAREHOUSE_MANAGER',
  'WAREHOUSE_STAFF',
  'DELIVERY_PARTNER',
  'CUSTOMER_SUPPORT',
  'CUSTOMER',
] as const;

export type SystemRoleCode = (typeof SYSTEM_ROLES)[number];

export const ORDER_STATUSES = [
  'CART',
  'PENDING_PAYMENT',
  'PAYMENT_FAILED',
  'PLACED',
  'CONFIRMED',
  'PROCESSING',
  'PICKING',
  'PACKED',
  'READY_FOR_PICKUP',
  'ASSIGNED_TO_DELIVERY',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLATION_REQUESTED',
  'CANCELLED',
  'RETURN_REQUESTED',
  'RETURNED',
  'REFUND_PENDING',
  'REFUNDED',
  'REPLACEMENT_REQUESTED',
  'REPLACED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
