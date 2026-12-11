# QUICKORA — REST API Architecture & Endpoint Specification

**Document ID:** API-QUICKORA-001  
**Version:** 2.0.0  
**Status:** Phase 16 Implemented & Verified Across All 6 Portals  
**Base URL:** `/api`  

---

## 1. API Design Standards

### 1.1 Standard Response Envelope
```json
// Success
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 100 }
}

// Error
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Requested quantity exceeds available warehouse stock.",
    "details": []
  }
}
```

### 1.2 Standard HTTP Status Codes
- `200 OK`, `201 Created`, `204 No Content`
- `400 Bad Request` (Zod validation failure / malformed JSON)
- `401 Unauthorized` (Missing/expired session)
- `403 Forbidden` (Missing RBAC permission or resource ownership mismatch)
- `404 Not Found`
- `409 Conflict` (Idempotency collision, invalid state transition, duplicate resource, stock lock conflict)
- `422 Unprocessable Entity` (Business rule failure, unserviceable address, expired coupon)
- `429 Too Many Requests` (Rate limit exceeded)
- `500 Internal Server Error` (Sanitized error; full details logged server-side)

---

## 2. Complete Endpoint Catalog by Module

### 2.1 Health & Location
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Liveness & PostgreSQL connectivity check |
| `POST` | `/api/location/check-serviceability` | Public | Resolve lat/lng or pincode -> serviceable warehouses & ETA |
| `GET` | `/api/location/geocode` | Public | Geocode query via Google Maps adapter / fallback |

### 2.2 Authentication & RBAC
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (Rate-limited) | Register user (`CUSTOMER` default) & send mobile OTP |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Email/Phone + Password login -> sets HTTP-only cookie |
| `POST` | `/api/auth/logout` | Authenticated | Revokes session in DB & clears cookie |
| `GET` | `/api/auth/me` | Authenticated | Current user profile, roles & permissions |
| `POST` | `/api/auth/send-otp` | Public (Rate-limited) | Issue/resend OTP with cooldown enforcement |
| `POST` | `/api/auth/verify-otp` | Public (Rate-limited) | Verify OTP for registration, login, or password reset |
| `POST` | `/api/auth/forgot-password` | Public (Rate-limited) | Trigger password recovery OTP |
| `POST` | `/api/auth/reset-password` | Public (Rate-limited) | Verify reset token/OTP, update password hash, revoke sessions |
| `GET/POST/PATCH` | `/api/admin/roles` & `/api/admin/roles/[id]/permissions` | `role.manage` | Manage RBAC roles & permission matrix |

### 2.3 Catalog, Categories, Brands & Customer Storefront
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/categories` | Public | Hierarchical category tree |
| `POST/PATCH/DELETE` | `/api/categories`, `/api/categories/[id]` | `category.manage` | Category CRUD |
| `GET` | `/api/brands` | Public | Brand directory |
| `POST/PATCH/DELETE` | `/api/brands`, `/api/brands/[id]` | `brand.manage` | Brand CRUD |
| `GET` | `/api/products` | Public | Location-aware product listing (filters, sort, pagination) |
| `GET` | `/api/products/suggestions` | Public | Debounced search autocomplete |
| `GET` | `/api/products/[id]` | Public | PDP details, variants, availability in selected area, reviews |
| `POST/PATCH/DELETE` | `/api/products`, `/api/products/[id]` | `product.create` / `product.update` / `product.delete` | Seller/Admin product management |
| `POST` | `/api/products/[id]/approve` | `product.approve` | Admin catalog moderation |
| `GET/POST/DELETE` | `/api/products/[id]/reviews` | Public (GET) / `CUSTOMER` (POST) | Verified reviews |

### 2.4 Customer Account, Addresses & Wishlist
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET/PATCH` | `/api/customer/profile` | `CUSTOMER` | View & update profile |
| `GET/POST` | `/api/customer/addresses` | `CUSTOMER` | List & add delivery addresses |
| `PATCH/DELETE` | `/api/customer/addresses/[id]` | `CUSTOMER` (Owner) | Edit/delete/set-default address |
| `GET/POST/DELETE` | `/api/wishlist`, `/api/wishlist/[variantId]` | `CUSTOMER` | Manage wishlist |

### 2.5 Cart, Coupons & Checkout
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/cart` | Public (Guest token) / `CUSTOMER` | Hydrated cart with live prices, availability & split preview |
| `POST` | `/api/cart/items` | Public / `CUSTOMER` | Add item to cart with stock check |
| `PATCH/DELETE` | `/api/cart/items/[id]` | Public / `CUSTOMER` | Update quantity or remove line item |
| `POST` | `/api/cart/apply-coupon` | Public / `CUSTOMER` | Validate & attach coupon code |
| `GET/POST/PATCH` | `/api/coupons`, `/api/coupons/[id]` | Public active list / `coupon.manage` | Coupon CRUD |
| `POST` | `/api/checkout/preview` | `CUSTOMER` | Server calculation of subtotal, discount, delivery fee, GST & warehouse splits |
| `POST` | `/api/checkout` | `CUSTOMER` (Idempotency-Key) | Create Parent + Child orders, reserve stock & init payment |

### 2.6 Orders, Cancellations, Returns & Invoices
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/orders` | Authenticated (Scoped by role) | List orders (Customer own, Seller own, Warehouse own, Admin all) |
| `GET` | `/api/orders/[id]` | Authenticated + Ownership/`order.view` | Full parent + child orders + GST + timeline |
| `GET` | `/api/orders/[id]/tracking` | Authenticated + Ownership/`order.view` | Real-time status, rider coordinates & Delivery OTP (for Customer owner) |
| `POST` | `/api/orders/[id]/cancel` | `CUSTOMER` (Owner) / `order.update` | Request or execute eligible cancellation + release stock |
| `POST` | `/api/orders/[id]/return` | `CUSTOMER` (Owner) | Create return request |
| `POST` | `/api/orders/[id]/replace` | `CUSTOMER` (Owner) | Create replacement request |
| `PATCH` | `/api/orders/[id]/status` | `order.update` | Centralized lifecycle state transition |
| `GET` | `/api/orders/[id]/invoice` | Authenticated + Ownership/`payment.view` | Retrieve/download GST Tax Invoice |

### 2.7 Payments, Refunds, Invoices & Webhooks
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `POST` | `/api/payments/create-order` | `CUSTOMER` (Idempotency-Key) | Create Razorpay order or diagnostic state for `PENDING_PAYMENT` |
| `POST` | `/api/payments/verify` | `CUSTOMER` | Timing-safe Razorpay HMAC-SHA256 verification -> `PLACED` & `CAPTURED` |
| `POST` | `/api/payments/failure` | `CUSTOMER` | Record failure & release reserved inventory cleanly |
| `POST` | `/api/payments/webhook` | Public (Razorpay HMAC verified) | Idempotent async webhook reconciliation (`payment_webhook_events`) |
| `GET` | `/api/payments` | `payment.view` | Admin payment transaction registry |
| `POST` | `/api/payments/[id]/refund` | `refund.approve` | Issue full/partial Razorpay or COD refund & ledger entry |
| `GET` | `/api/invoices/[id]` | Authenticated + Ownership/`payment.view` | Render downloadable printable HTML GST tax invoice |

### 2.8 Sellers, Commissions & Settlements
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `POST` | `/api/sellers/register` | Public/User | Register seller onboarding profile |
| `GET/PATCH` | `/api/sellers/me` | `SELLER` | Own business profile & bank info (masked) |
| `POST` | `/api/sellers/me/kyc` | `SELLER` | Submit KYC docs |
| `GET` | `/api/sellers/me/reports` | `SELLER` | Seller sales CSV & GST summary export |
| `GET` | `/api/sellers`, `/api/sellers/[id]` | `seller.view` | Admin seller directory & detail |
| `POST` | `/api/sellers/[id]/approve` | `seller.approve` | Approve/Reject KYC |
| `POST` | `/api/sellers/[id]/suspend` | `seller.suspend` | Suspend/Reactivate seller |
| `GET/POST/PATCH` | `/api/admin/commissions` & `[id]` | `commission.manage` | Configure global/category/seller commissions |
| `GET/POST` | `/api/admin/settlements` | `settlement.manage` | Batch & execute seller UTR settlements |

### 2.9 Warehouses & Inventory
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET/POST/PATCH` | `/api/admin/warehouses`, `[id]` | `warehouse.view` / `warehouse.manage` | Dark store management |
| `GET/POST` | `/api/warehouse/locations` | `warehouse.manage` | Dark store storage bins CRUD |
| `GET` | `/api/warehouse/inventory` | `inventory.view` | Stock overview (total/available/reserved/damaged/expired) |
| `POST` | `/api/warehouse/inventory/inward` | `inventory.update` | Receive stock + batch/expiry |
| `POST` | `/api/warehouse/inventory/outward` | `inventory.update` | FEFO outward dispatch |
| `POST` | `/api/warehouse/inventory/adjustments` | `inventory.update` | Damage, expiry & cycle-count adjustments |
| `GET/POST` | `/api/warehouse/transfers` & `[id]/action` | `inventory.transfer` | Create/dispatch/receive inter-warehouse stock transfer |
| `POST` | `/api/warehouse/orders/[id]/transition` | `order.update` | Claim, pick, pack & mark `READY_FOR_PICKUP` |
| `GET` | `/api/warehouse/reports` | `report.view` | Export warehouse stock movement ledger CSV |

### 2.10 Delivery Partners
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `POST` | `/api/delivery/register` & `/api/delivery/kyc` | Public/`DELIVERY_PARTNER` | Rider onboarding & KYC docs |
| `PATCH` | `/api/delivery/me/availability` | `DELIVERY_PARTNER` | Toggle Online/Offline (requires KYC `APPROVED`) |
| `POST` | `/api/delivery/me/location` | `DELIVERY_PARTNER` | Stream rider GPS coordinates + SSE publish |
| `GET` | `/api/delivery/me` & `/api/delivery/assignments` | `DELIVERY_PARTNER` / `delivery.assign` | View offered, active & completed assignments |
| `POST` | `/api/delivery/assignments` | `delivery.assign` | Haversine nearest-rider assignment |
| `POST` | `/api/delivery/assignments/[id]/decision` | `DELIVERY_PARTNER` | Accept or reject assignment |
| `PATCH` | `/api/delivery/assignments/[id]/status` | `DELIVERY_PARTNER` | Confirm pickup / Out for delivery |
| `POST` | `/api/delivery/assignments/[id]/verify-otp` | `DELIVERY_PARTNER` | Server-verify 4-digit Customer Delivery OTP -> `DELIVERED` |

### 2.11 Real-Time SSE, Support, Notifications, Analytics, Audit & Settings
| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/realtime/stream?channel=...` | Authenticated + Channel ACL | Live SSE pub/sub (`order`, `warehouse`, `delivery`, `support`, `user`, `admin:feed`) |
| `GET/POST` | `/api/support/tickets` | Authenticated | Scoped ticket list & creation |
| `GET` | `/api/support/tickets/[id]` | Owner / `support.manage` | Ticket details (internal notes stripped for non-staff) |
| `POST` | `/api/support/tickets/[id]/messages` | Owner / `support.manage` | Live customer reply or internal note |
| `PATCH/POST` | `/api/support/tickets/[id]/{assign,status,escalate,refund}` | `support.manage` | Assign agent, transition status, Tier-2 escalate, refund action |
| `GET` | `/api/support/reports` | `support.manage` | FRT/MTTR SLA KPIs & CSV export (`?format=csv`) |
| `GET/PATCH/PUT` | `/api/notifications`, `/api/notifications/preferences` | Authenticated | Persisted user notifications, read receipt & channel opt-ins |
| `GET` | `/api/analytics` | `report.view` | 7-domain live database analytics + CSV export (`?domain=...&format=csv`) |
| `GET` | `/api/admin/audit-logs` | `audit.view` | Query immutable governance audit trail |
| `GET/PATCH` | `/api/admin/settings` | `settings.manage` | Platform & GST configuration |
