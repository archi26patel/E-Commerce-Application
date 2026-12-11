# QUICKORA — Complete Six-Portal Sitemap & Route Architecture

**Document ID:** SITEMAP-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 0 / P0-T03  

---

## 1. App Router Route Groups & Access Boundaries

| Route Group / Prefix | Portal | Layout Shell | Auth / Role Policy |
|---|---|---|---|
| `/(public)` & `/` | Customer Public & Storefront | Header + Location Bar + Footer | Public (`CUSTOMER` optional; location-aware) |
| `/(customer)/account/*` | Customer Account | Customer Header + Account Sidebar | Authenticated `CUSTOMER` |
| `/auth/*` | Shared Auth Views | Clean Auth Card Shell | Public (Guest only; redirects if logged in) |
| `/seller/*` | Seller Dashboard | Seller Sidebar + Topbar | Authenticated `SELLER` |
| `/admin/*` | Super Admin Dashboard | Admin Sidebar + Topbar | Authenticated `SUPER_ADMIN` / `ADMIN` + permission checks |
| `/delivery/*` | Delivery Partner Dashboard | Rider Mobile-First Shell + Nav | Authenticated `DELIVERY_PARTNER` |
| `/warehouse/*` | Warehouse / Dark Store Dashboard | Dark Store Ops Sidebar + Topbar | Authenticated `WAREHOUSE_MANAGER` / `WAREHOUSE_STAFF` |
| `/support/*` | Customer Support Dashboard | Support Inbox Sidebar + Topbar | Authenticated `CUSTOMER_SUPPORT` |

---

## 2. Interface 1: Customer / Buyer Website (`/` & `/(public)` & `/(customer)`)

### 2.1 Public & Authentication Pages
| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Homepage | `/` | Hyperlocal storefront, banners, categories, popular/recommended/best sellers, offers | Public |
| Location Selection (Modal & Dedicated Page) | `/location` | Search area/pin code, GPS detect, pick saved address, check serviceability | Public |
| Customer Login | `/auth/login` | Email/mobile + password or OTP login | Guest |
| Customer Registration | `/auth/register` | Create customer account + trigger OTP | Guest |
| OTP Verification | `/auth/verify-otp` | Verify 6-digit SMS/dev OTP | Public/Pending |
| Forgot Password | `/auth/forgot-password` | Request password recovery OTP/link | Guest |
| Password Reset | `/auth/reset-password` | Set new password via verified OTP/token | Guest |
| About Us | `/about` | Brand story, hyperlocal dark store model | Public |
| Contact Us | `/contact` | Support contact details & inquiry form | Public |
| Terms & Conditions | `/legal/terms` | Platform marketplace terms of service | Public |
| Privacy Policy | `/legal/privacy` | Data protection & DPDP compliance notice | Public |
| Refund Policy | `/legal/refund-policy` | Perishable/non-perishable return & refund rules | Public |
| Delivery Policy | `/legal/delivery-policy` | Delivery windows, fee slabs, verification rules | Public |

### 2.2 Shopping Pages
| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Product Categories Directory | `/categories` | Full category & subcategory tree | Public |
| Category Listing | `/categories/[slug]` | Category products filtered by selected location | Public |
| Product Listing (All/Filtered) | `/products` | Browse catalog with filters & sorting | Public |
| Product Details (PDP) | `/products/[slug]` | Variants, images, specs, availability, ETA, reviews | Public |
| Search Results | `/search` | Full search results + facets + inline suggestions API | Public |
| Search Suggestions (Overlay/Component) | Header Search Overlay | Instant debounced SKU/category/brand matches | Public |
| Offers & Deals | `/offers` | Active coupons, combo deals, flash discounts | Public |
| Brand Listing & Brand Store | `/brands` & `/brands/[slug]` | Shop by verified brand | Public |
| Wishlist | `/wishlist` | Saved products with one-click move to cart | `CUSTOMER` (or local preview -> prompt) |
| Shopping Cart | `/cart` | Full cart view, quantities, coupon check, summary | Public / `CUSTOMER` |
| Checkout & Payment Selection | `/checkout` | Address select, multi-warehouse split view, payment method, Razorpay/COD | `CUSTOMER` (OTP verified) |
| Order Confirmation | `/checkout/success/[orderId]` | Confirmed order ID, child splits, ETA, next actions | `CUSTOMER` (Owner) |

### 2.3 Customer Account Pages (`/account/*`)
| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Customer Dashboard | `/account` | Account summary, active order card, quick links | `CUSTOMER` |
| My Profile | `/account/profile` | View name, email, verified phone, preferences | `CUSTOMER` |
| Edit Profile | `/account/profile/edit` | Update profile details & avatar | `CUSTOMER` |
| My Addresses | `/account/addresses` | Saved addresses list + default toggle + delete | `CUSTOMER` |
| Add Address | `/account/addresses/new` | Pin-drop/coordinate/address creation form | `CUSTOMER` |
| Edit Address | `/account/addresses/[id]/edit` | Edit saved delivery address | `CUSTOMER` (Owner) |
| My Orders | `/account/orders` | Paginated order history + status filters | `CUSTOMER` |
| Order Details | `/account/orders/[id]` | Line items, child splits, GST breakdown, invoice download | `CUSTOMER` (Owner) |
| Order Tracking | `/account/orders/[id]/tracking` | Live WebSocket timeline, rider map/pin, Delivery OTP | `CUSTOMER` (Owner) |
| Cancel Order | `/account/orders/[id]/cancel` | Select reason & confirm eligible cancellation | `CUSTOMER` (Owner) |
| Return Request | `/account/orders/[id]/return` | Select delivered items, reason, photo evidence | `CUSTOMER` (Owner) |
| Replacement Request | `/account/orders/[id]/replace` | Request item replacement | `CUSTOMER` (Owner) |
| Refund Details | `/account/orders/[id]/refund` | Refund status, Razorpay ARN/ref, timeline | `CUSTOMER` (Owner) |
| My Reviews | `/account/reviews` | Submitted ratings/reviews + pending review items | `CUSTOMER` |
| Notifications | `/account/notifications` | Order, promo, support alerts + read toggles | `CUSTOMER` |
| Support Tickets | `/account/support` & `/account/support/[id]` | Raise tickets, live chat with agent | `CUSTOMER` |
| Account Settings | `/account/settings` | Password change, notification prefs, active sessions | `CUSTOMER` |

---

## 3. Interface 2: Seller Dashboard (`/seller/*`)

| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Seller Login | `/seller/login` | Merchant sign-in portal | Guest |
| Seller Registration | `/seller/register` | Create merchant account | Guest |
| Business Information (Onboarding) | `/seller/onboarding` | Legal name, GSTIN, PAN, bank account setup | `SELLER` |
| KYC Submission | `/seller/kyc` | Upload GST, PAN, cancelled cheque, address proof | `SELLER` |
| KYC Status | `/seller/kyc/status` | Review status, rejection notes, resubmit flow | `SELLER` |
| Seller Dashboard | `/seller/dashboard` | Sales KPIs, pending orders, stock alerts, payout summary | `SELLER` |
| Business Profile | `/seller/profile` | View/update store profile & bank mask | `SELLER` |
| Product Listing | `/seller/products` | Manage seller SKUs, approval status, quick toggles | `SELLER` + `product.view` |
| Add Product | `/seller/products/new` | Create product + variants + HSN + GST | `SELLER` + `product.create` |
| Edit Product | `/seller/products/[id]/edit` | Update specs, status | `SELLER` + `product.update` |
| Product Images | `/seller/products/[id]/images` | Upload, reorder, set primary image | `SELLER` + `product.update` |
| Product Categories | `/seller/categories` | Browse platform categories & commission rates | `SELLER` |
| Product Pricing & Offers | `/seller/pricing` | Bulk MRP/selling price & discount management | `SELLER` + `product.update` |
| Inventory Overview | `/seller/inventory` | Cross-warehouse SKU stock visibility | `SELLER` + `inventory.view` |
| Stock Update / Replenishment | `/seller/inventory/update` | Request/update inward quantities | `SELLER` + `inventory.update` |
| Warehouse Association | `/seller/warehouses` | Map seller catalog to serviceable dark stores | `SELLER` |
| Order Listing | `/seller/orders` | Child orders containing seller items | `SELLER` + `order.view` |
| Order Details | `/seller/orders/[id]` | Line items, warehouse status, customer city, GST | `SELLER` + `order.view` |
| Order Processing | `/seller/orders/[id]/process` | Confirm/reject seller fulfillment action | `SELLER` + `order.update` |
| Cancellation Requests | `/seller/orders/cancellations` | Review cancelled seller orders | `SELLER` |
| Returns | `/seller/returns` | Inspect returned items & restock/damage outcomes | `SELLER` |
| Commission Overview | `/seller/commissions` | Per-order & category commission deductions | `SELLER` |
| Settlement Overview | `/seller/settlements` | Scheduled & completed settlement batches | `SELLER` |
| Payout History | `/seller/payouts` | Bank transfer logs & UTR references | `SELLER` |
| Sales Reports | `/seller/reports` | Filterable sales/GST CSV exports | `SELLER` + `report.view` |
| Performance Analytics | `/seller/analytics` | Fill rate, return rate, top SKUs, SLA trends | `SELLER` |
| Notifications | `/seller/notifications` | Order, KYC, approval, payout alerts | `SELLER` |
| Seller Support | `/seller/support` | Merchant helpdesk tickets | `SELLER` |
| Account Settings | `/seller/settings` | Password, notification preferences | `SELLER` |

---

## 4. Interface 3: Super Admin Dashboard (`/admin/*`)

| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Admin Login | `/admin/login` | Admin portal authentication | Guest |
| Admin Dashboard | `/admin/dashboard` | Platform KPIs, GMV chart, live SLA & pending queues | `report.view` |
| Sales Overview | `/admin/analytics/sales` | Order volume, AOV, category/warehouse sales | `report.view` |
| Revenue Analytics | `/admin/analytics/revenue` | Commissions, GST collected, refunds, net margin | `report.view` |
| Customer Management | `/admin/customers` | Customer directory, search, status controls | `user.view` |
| Customer Details | `/admin/customers/[id]` | Orders, addresses, wallet/refunds, tickets | `user.view` |
| Seller Management | `/admin/sellers` | Seller directory, status filter | `seller.view` |
| Seller Details | `/admin/sellers/[id]` | Business info, bank mask, warehouses, performance | `seller.view` |
| KYC Review & Seller Approval | `/admin/sellers/[id]/kyc` | Inspect docs, approve/reject with audit reason | `seller.approve` |
| Seller Suspension (Action/Modal) | `/admin/sellers/[id]` | Suspend/reactivate seller & cascade hide SKUs | `seller.suspend` |
| Product Management | `/admin/products` | Global catalog search, status toggle | `product.view` |
| Product Approval | `/admin/products/approvals` | Review & approve/reject seller-submitted SKUs | `product.approve` |
| Category Management | `/admin/categories` | Category tree CRUD, GST/commission defaults | `category.manage` |
| Brand Management | `/admin/brands` | Brand CRUD & verification | `brand.manage` |
| Warehouse Management | `/admin/warehouses` | Dark stores list & create modal/form | `warehouse.manage` |
| Warehouse Details | `/admin/warehouses/[id]` | Coordinates, radius, staff, inventory summary | `warehouse.manage` |
| Inventory Management | `/admin/inventory` | Platform-wide warehouse stock levels | `inventory.view` |
| Inventory Movement History | `/admin/inventory/movements` | Immutable stock ledger explorer | `inventory.view` |
| Order Management | `/admin/orders` | All parent & child orders with filters | `order.view` |
| Order Details | `/admin/orders/[id]` | Full split graph, status override, logs | `order.update` |
| Delivery Management | `/admin/delivery` | Live assignment board & manual reassignment | `delivery.assign` |
| Delivery Partner Management | `/admin/delivery-partners` | Rider KYC approvals, shifts, ratings | `delivery.manage` |
| Payment Management | `/admin/payments` | Razorpay & COD transaction registry | `payment.view` |
| Transaction Details | `/admin/payments/[id]` | Gateway payload, signature state, webhooks | `payment.view` |
| Refund Management | `/admin/refunds` | Refund queue, approval & Razorpay execution | `refund.approve` |
| Commission Configuration | `/admin/commissions` | Global, category & seller commission rules | `commission.manage` |
| Seller Settlements | `/admin/settlements` | Generate batches & mark payouts paid | `settlement.manage` |
| Coupon Management | `/admin/coupons` | Promo codes CRUD & redemption analytics | `coupon.manage` |
| GST Configuration | `/admin/gst` | HSN defaults, tax slabs, invoice series | `settings.manage` |
| Invoice Management | `/admin/invoices` | Search & download platform tax invoices | `payment.view` |
| Support Management | `/admin/support` | Support SLA oversight & escalations | `support.manage` |
| Notification Management | `/admin/notifications` | Templates & broadcast campaigns | `notification.manage` |
| Reports | `/admin/reports` | Scheduled & downloadable CSV financial/ops exports | `report.view` |
| Role Management | `/admin/roles` | Custom/system roles CRUD | `role.manage` |
| Permission Management | `/admin/permissions` | Granular role-permission assignment matrix | `role.manage` |
| Audit Logs | `/admin/audit-logs` | Immutable actor/action/diff explorer | `audit.view` |
| System Settings | `/admin/settings` | Delivery fees, COD caps, OTP expiry, timeouts | `settings.manage` |
| Website Content Management | `/admin/cms` | Homepage banners, featured categories, legal pages | `cms.manage` |

---

## 5. Interface 4: Delivery Partner Dashboard (`/delivery/*`)

| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Delivery Login | `/delivery/login` | Rider mobile/password login | Guest |
| Registration | `/delivery/register` | Rider onboarding registration | Guest |
| KYC | `/delivery/kyc` | DL, RC, Aadhaar/PAN, payout details | `DELIVERY_PARTNER` |
| Dashboard | `/delivery/dashboard` | Shift toggle, active task card, today's earnings | `DELIVERY_PARTNER` |
| Availability Management | `/delivery/availability` | Online/Offline toggle, preferred zone, GPS status | `DELIVERY_PARTNER` |
| Delivery Assignments | `/delivery/assignments` | Offered & active delivery tasks | `DELIVERY_PARTNER` |
| Assignment Details | `/delivery/assignments/[id]` | Pickup store, drop address, items summary, payout | `DELIVERY_PARTNER` |
| Pickup Navigation | `/delivery/assignments/[id]/pickup-nav` | Map route to dark store | `DELIVERY_PARTNER` |
| Pickup Confirmation | `/delivery/assignments/[id]/pickup` | Confirm parcel handover from warehouse | `DELIVERY_PARTNER` |
| Customer Navigation | `/delivery/assignments/[id]/deliver-nav` | Map route to customer coordinates | `DELIVERY_PARTNER` |
| Delivery OTP Verification | `/delivery/assignments/[id]/verify-otp` | Collect COD (if due) & verify Customer OTP | `DELIVERY_PARTNER` |
| Delivery Completion | `/delivery/assignments/[id]/complete` | Delivery summary & credited earning confirmation | `DELIVERY_PARTNER` |
| Delivery History | `/delivery/history` | Past completed/cancelled trips | `DELIVERY_PARTNER` |
| Earnings | `/delivery/earnings` | Daily/weekly payouts & base/distance breakdown | `DELIVERY_PARTNER` |
| Incentives | `/delivery/incentives` | Peak-hour & milestone bonus progress | `DELIVERY_PARTNER` |
| Ratings | `/delivery/ratings` | Customer ratings & feedback summary | `DELIVERY_PARTNER` |
| Notifications | `/delivery/notifications` | Assignment, payout, policy alerts | `DELIVERY_PARTNER` |
| Support | `/delivery/support` | Rider emergency & payout helpdesk | `DELIVERY_PARTNER` |
| Profile Settings | `/delivery/profile` | Vehicle info, bank info, password | `DELIVERY_PARTNER` |

---

## 6. Interface 5: Warehouse / Dark Store Dashboard (`/warehouse/*`)

| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Warehouse Login | `/warehouse/login` | Staff/Manager authentication | Guest |
| Warehouse Dashboard | `/warehouse/dashboard` | Live order queue, pick/pack SLA, stock health alerts | `warehouse.view` |
| Warehouse Profile | `/warehouse/profile` | Dark store address, geo-radius, operating hours | `warehouse.manage` |
| Storage Locations | `/warehouse/locations` | Aisles, racks, shelf bins management | `warehouse.manage` |
| Inventory Overview | `/warehouse/inventory` | Total, available, reserved, damaged, expired summary | `inventory.view` |
| Product Stock | `/warehouse/inventory/stock` | SKU-level search, bin mapping, batch quantities | `inventory.view` |
| Stock Inward | `/warehouse/inventory/inward` | Receive seller stock + batch + expiry entry | `inventory.update` |
| Stock Outward | `/warehouse/inventory/outward` | Outward dispatch & vendor returns | `inventory.update` |
| Stock Transfers | `/warehouse/inventory/transfers` | Create, dispatch & receive inter-warehouse transfers | `inventory.transfer` |
| Stock Adjustment | `/warehouse/inventory/adjustments` | Audited cycle-count +/- adjustments | `inventory.update` |
| Expiry Tracking | `/warehouse/inventory/expiry` | Expiring-soon (7/15/30 days) & expired write-offs | `inventory.update` |
| Damaged Stock | `/warehouse/inventory/damaged` | Quarantine & write-off damaged units | `inventory.update` |
| Low-Stock Alerts | `/warehouse/inventory/alerts` | SKUs below reorder threshold | `inventory.view` |
| Incoming Orders | `/warehouse/orders/incoming` | `CONFIRMED`/`PROCESSING` orders ready to pick | `order.view` |
| Order Picking | `/warehouse/picking` | Active pick queue assigned to staff | `order.update` |
| Picking Details | `/warehouse/picking/[orderId]` | Bin-ordered checklist + SKU scan verification | `order.update` |
| Packing | `/warehouse/packing` & `/warehouse/packing/[orderId]` | Seal package, confirm bag count -> `PACKED` | `order.update` |
| Ready-for-Pickup Orders | `/warehouse/ready-for-pickup` | Dispatch bay orders awaiting rider handover | `order.update` |
| Inventory History | `/warehouse/inventory/history` | Full movement audit trail for dark store | `inventory.view` |
| Staff Management | `/warehouse/staff` | Dark store pickers/packers roster | `warehouse.manage` |
| Warehouse Reports | `/warehouse/reports` | Pick time, fill rate, shrinkage, expiry exports | `report.view` |
| Notifications | `/warehouse/notifications` | New order, low-stock, rider arrival alerts | `warehouse.view` |
| Settings | `/warehouse/settings` | Printer/scanner & operational preferences | `warehouse.manage` |

---

## 7. Interface 6: Customer Support Dashboard (`/support/*`)

| Page Name | Route | Purpose | Permission |
|---|---|---|---|
| Support Login | `/support/login` | Support agent login | Guest |
| Support Dashboard | `/support/dashboard` | Open tickets, SLA breaches, agent workload | `support.manage` |
| Ticket Listing | `/support/tickets` | Filterable queue by status, priority, category | `support.manage` |
| Ticket Details | `/support/tickets/[id]` | Unified workspace: thread, customer, order, actions | `support.manage` |
| Create Ticket | `/support/tickets/new` | Log inbound phone/email issue into ticket | `support.manage` |
| Ticket Assignment | `/support/assignments` | Assign/reassign tickets across agents | `support.manage` |
| Live Chat | `/support/chat` | Active real-time customer support sessions | `support.manage` |
| Customer Details | `/support/customers/[id]` | Customer order history, refund frequency, flags | `support.manage` |
| Order Details | `/support/orders/[id]` | Order lifecycle, child orders, payment, rider | `order.view` |
| Cancellation Requests | `/support/cancellations` | Review late cancellation requests | `support.manage` |
| Refund Requests | `/support/refunds` | Triage & initiate eligible customer refunds | `support.manage` |
| Complaint Management | `/support/complaints` | Quality, rider behavior, missing-item complaints | `support.manage` |
| Escalation Management | `/support/escalations` | Tier-2/Admin escalations & SLA tracking | `support.manage` |
| Internal Notes | Integrated in `/support/tickets/[id]` | Agent-only internal notes hidden from customers | `support.manage` |
| Ticket History | `/support/history` | Resolved/closed searchable archive | `support.manage` |
| Performance Reports | `/support/reports` | FRT, MTTR, CSAT, escalation rates | `report.view` |
| Notifications | `/support/notifications` | SLA alerts, replies, escalations | `support.manage` |
| Profile Settings | `/support/settings` | Agent availability status & preferences | `support.manage` |
