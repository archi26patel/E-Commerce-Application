# QUICKORA — Master Task Tracker

**Status Legend:** `NOT STARTED` | `IN PROGRESS` | `TESTING` | `BLOCKED` | `COMPLETED`  
**Total Tasks:** 218 (Phases 0–16)

| Task ID | Task Name | Phase | Dependencies | Status | Verification |
|---|---|---|---|---|---|
| P0-T01 | Requirements Analysis | 0 | None | COMPLETED | Verified `REQUIREMENTS.md` & `FEATURE_SPECIFICATION.md` |
| P0-T02 | Business Workflow Design | 0 | P0-T01 | COMPLETED | Verified `USER_JOURNEYS.md` & `BUSINESS_WORKFLOWS.md` |
| P0-T03 | Complete Sitemap | 0 | P0-T01, P0-T02 | COMPLETED | Verified `SITEMAP.md` covering all 6 portals |
| P0-T04 | Architecture Planning | 0 | P0-T01, P0-T02, P0-T03 | COMPLETED | Verified `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `SECURITY.md` |
| P0-T05 | Technology and Dependency Selection | 0 | P0-T04 | COMPLETED | Verified `TECH_STACK.md` |
| P0-T06 | Development Roadmap | 0 | P0-T05 | COMPLETED | Verified `PROJECT_MASTER_PLAN.md`, `TASK_TRACKER.md`, `DEVELOPMENT_LOG.md` & all baseline docs |
| P1-T01 | Initialize Project | 1 | P0-T06 | COMPLETED | Verified Next.js 15.5.29, React 19, TypeScript strict (`tsc --noEmit` & `next build` pass) |
| P1-T02 | Configure Tailwind and UI Library | 1 | P1-T01 | COMPLETED | Verified `tailwind.config.ts`, `globals.css`, `components.json`, Lucide icons, `tsc` & `next build` |
| P1-T03 | Establish Folder Structure | 1 | P1-T01 | COMPLETED | Verified 63 modular directories, `src/constants`, `src/types`, `README.md`, `tsc --noEmit` |
| P1-T04 | Configure Environment Variables | 1 | P1-T03 | COMPLETED | Verified `.env.example`, `.env`, and Zod validation in `src/lib/env.ts` (`tsc --noEmit` pass) |
| P1-T05 | Configure PostgreSQL | 1 | P1-T04 | COMPLETED | Verified PostgreSQL 17.12 runtime via `embedded-postgres` & `scripts/pg-local.mjs --check` |
| P1-T06 | Configure Prisma | 1 | P1-T05 | COMPLETED | Verified `prisma/schema.prisma`, `src/lib/prisma.ts`, `/api/health`, initial migration & build |
| P1-T07 | Create Shared Utilities | 1 | P1-T03 | COMPLETED | Verified errors, logger, api-response, INR/GST/geo/pagination & Zod schemas (`tsc --noEmit` pass) |
| P1-T08 | Establish Global Layout | 1 | P1-T02, P1-T07 | COMPLETED | Verified `Providers`, `PublicShell`, `DashboardShell`, and all 6 portal layouts (`tsc` & `next build` pass) |
| P1-T09 | Create Design System | 1 | P1-T02, P1-T08 | COMPLETED | Verified UI primitives (`Button`, `Input`, `Card`, `Dialog`, `Select`, `Tabs`, `Table`, `KPI`, `Toast`) & build |
| P1-T10 | Establish Quality Tools | 1 | P1-T01, P1-T09 | COMPLETED | Verified Prettier (`format:check`), ESLint (0 errors), Vitest (8/8 pass), Playwright Chromium (`1/1` E2E pass) |
| P2-T01 | Customer Website Wireframe | 2 | P0-T03, P1-T09 | COMPLETED | Verified `docs/design/WIREFRAME_CUSTOMER.md` |
| P2-T02 | Seller Dashboard Wireframe | 2 | P0-T03, P1-T09 | COMPLETED | Verified `docs/design/WIREFRAME_SELLER.md` |
| P2-T03 | Admin Dashboard Wireframe | 2 | P0-T03, P1-T09 | COMPLETED | Verified `docs/design/WIREFRAME_ADMIN.md` |
| P2-T04 | Delivery Dashboard Wireframe | 2 | P0-T03, P1-T09 | COMPLETED | Verified `docs/design/WIREFRAME_DELIVERY.md` |
| P2-T05 | Warehouse Dashboard Wireframe | 2 | P0-T03, P1-T09 | COMPLETED | Verified `docs/design/WIREFRAME_WAREHOUSE.md` |
| P2-T06 | Customer Support Wireframe | 2 | P0-T03, P1-T09 | COMPLETED | Verified `docs/design/WIREFRAME_SUPPORT.md` |
| P2-T07 | Responsive Layout Specification | 2 | P2-T01..P2-T06 | COMPLETED | Verified `WIREFRAME_SPECIFICATION.md` Section 2 |
| P2-T08 | Navigation and Interaction Specification | 2 | P2-T01..P2-T06 | COMPLETED | Verified `WIREFRAME_SPECIFICATION.md` Section 3 |
| P2-T09 | Design System Documentation | 2 | P2-T07, P2-T08 | COMPLETED | Verified `DESIGN_SYSTEM.md` synced with `src/components/ui/*` |
| P3-T01 | User Database Schema | 3 | P1-T06 | COMPLETED | Verified migration `20261210094325_auth_and_rbac` (`users`, `user_profiles`, `user_addresses`, `sessions`, `otp_verifications`, `login_attempts`) |
| P3-T02 | Role and Permission Schema | 3 | P3-T01 | COMPLETED | Verified 8 roles, 36 permissions, `role_permissions` & `prisma/seed.ts` execution |
| P3-T03 | Secure Password Hashing | 3 | P3-T01 | COMPLETED | Verified `bcryptjs` (cost 12) + SHA-256/HMAC/AES-256-GCM crypto helpers (`tsc` pass) |
| P3-T04 | User Registration | 3 | P3-T02, P3-T03 | COMPLETED | Implemented `AuthService.register`, `registerSchema`, `POST /api/auth/register` |
| P3-T05 | User Login | 3 | P3-T03, P3-T04 | COMPLETED | Implemented rate-limited `AuthService.login` & `POST /api/auth/login` |
| P3-T06 | OTP Verification | 3 | P3-T01, P3-T04 | COMPLETED | Implemented `OtpService`, SMS adapter, `/api/auth/send-otp` & `/verify-otp` |
| P3-T07 | Session Management | 3 | P3-T05 | COMPLETED | Implemented `SessionService` HTTP-only DB cookies, `/api/auth/me` & `/logout` |
| P3-T08 | Password Recovery | 3 | P3-T06, P3-T07 | COMPLETED | Implemented `/api/auth/forgot-password` & `/reset-password` with session revocation |
| P3-T09 | Role-Based Route Protection | 3 | P3-T07 | COMPLETED | Implemented `src/middleware.ts` & `requirePortalPageAccess` |
| P3-T10 | Permission-Based API Authorization | 3 | P3-T02, P3-T07 | COMPLETED | Implemented `requireAuth`, `requirePermission`, `AuditService`, `/api/admin/roles` |
| P3-T11 | Login and Registration UI | 3 | P2-T09, P3-T08 | COMPLETED | Built Customer Auth, OTP, Forgot/Reset Password & all 5 Portal Login UIs |
| P3-T12 | Authentication Test Suite | 3 | P3-T09, P3-T10, P3-T11 | COMPLETED | Verified 13 Vitest tests (crypto + live PG Auth/RBAC) + 2 Playwright E2E + build |
| P4-T01 | Customer Main Layout | 4 | P2-T09, P3-T11 | COMPLETED | Upgraded `PublicShell` with Location, Search, Auth, Cart Drawer & mobile bar |
| P4-T02 | Homepage | 4 | P4-T01 | COMPLETED | Built DB-backed Homepage with campaigns, categories, popular/offers/recommended |
| P4-T03 | Location Selector | 4 | P4-T01 | COMPLETED | Built `LocationService`, `/api/location/check-serviceability`, modal & `/location` |
| P4-T04 | Address Management | 4 | P3-T10, P4-T03 | COMPLETED | Built `/api/customer/addresses` & `/account/addresses` CRUD UI |
| P4-T05 | Category Navigation | 4 | P4-T02 | COMPLETED | Built `/categories`, `/categories/[slug]` & header category navigation |
| P4-T06 | Product Listing | 4 | P4-T03, P4-T05 | COMPLETED | Built `/products`, `/offers`, `/brands`, `/brands/[slug]` & location-aware APIs |
| P4-T07 | Product Details | 4 | P4-T06 | COMPLETED | Built `/products/[slug]` variants, warehouse stock, ETA, reviews |
| P4-T08 | Product Search | 4 | P4-T06 | COMPLETED | Built `/search` & `CatalogService.listProducts` query matching |
| P4-T09 | Search Suggestions | 4 | P4-T08 | COMPLETED | Built `/api/products/suggestions` & debounced `SearchBar` popover |
| P4-T10 | Product Filtering and Sorting | 4 | P4-T06, P4-T08 | COMPLETED | Built `CatalogBrowser` price/discount/category/brand/stock filters & sorting |
| P4-T11 | Shopping Cart | 4 | P4-T06 | COMPLETED | Built DB-backed `CartService`, `/api/cart*`, `CartDrawer` & `/cart` |
| P4-T12 | Add-to-Cart Quantity Management | 4 | P4-T11 | COMPLETED | Built zero-nav `ProductCard` `+ ADD` / stepper with stock bounds |
| P4-T13 | Wishlist | 4 | P3-T10, P4-T06 | COMPLETED | Built `/api/wishlist`, `ProductCard` heart toggle & `/wishlist` |
| P4-T14 | Customer Profile | 4 | P3-T10, P4-T04 | COMPLETED | Built `/account`, `/account/profile`, `/account/settings` |
| P4-T15 | Customer Order History UI | 4 | P4-T14 | COMPLETED | Built `/account/orders`, `/[id]`, `/tracking` connected to real DB orders |
| P4-T16 | Responsive Customer Experience | 4 | P4-T01..P4-T15 | COMPLETED | Verified Desktop (1440px) & Mobile (390px) responsive E2E, 15/15 Vitest, 3/3 Playwright & build |
| P5-T01 | Seller Profile Schema | 5 | P3-T02 | COMPLETED | Applied migration `20261210100608_seller_kyc_commissions_settlements` |
| P5-T02 | Seller Registration | 5 | P5-T01, P3-T07 | COMPLETED | Built `/seller/register` & `POST /api/sellers/register` |
| P5-T03 | Business Profile Management | 5 | P5-T02 | COMPLETED | Built `/seller/onboarding`, `/seller/profile`, AES-256-GCM encryption & masking |
| P5-T04 | KYC Document Submission | 5 | P5-T03 | COMPLETED | Built `/api/uploads`, `POST /api/sellers/me/kyc` & `/seller/kyc` |
| P5-T05 | KYC Approval Workflow | 5 | P5-T04 | COMPLETED | Built `ONBOARDING -> KYC_SUBMITTED -> APPROVED/REJECTED` & `/seller/kyc/status` |
| P5-T06 | Seller Dashboard | 5 | P5-T05 | COMPLETED | Built `/seller/dashboard` & `GET /api/sellers/me/dashboard` |
| P5-T07 | Seller Product Management | 5 | P5-T06 | COMPLETED | Built `/seller/products`, `/new`, `/[id]/edit` with strict `sellerId` ownership |
| P5-T08 | Product Image Management | 5 | P5-T07 | COMPLETED | Built `/seller/products/[id]/images` & upload wiring |
| P5-T09 | Pricing Management | 5 | P5-T07 | COMPLETED | Built `/seller/pricing` inline MRP/selling price editor with `price <= mrp` guard |
| P5-T10 | Inventory Management | 5 | P5-T07 | COMPLETED | Built `/seller/inventory`, `/update` preventing negative stock |
| P5-T11 | Warehouse Association | 5 | P5-T10 | COMPLETED | Built `/seller/warehouses` & `POST /api/sellers/me/warehouses` |
| P5-T12 | Seller Order Management | 5 | P5-T06 | COMPLETED | Built `/seller/orders`, `/[id]`, `/cancellations`, `/returns` & process API |
| P5-T13 | Commission Management | 5 | P5-T12 | COMPLETED | Built `/seller/commissions` backed by `seller_commissions` |
| P5-T14 | Settlement and Payout Views | 5 | P5-T13 | COMPLETED | Built `/seller/settlements` & `/seller/payouts` |
| P5-T15 | Seller Reports | 5 | P5-T14 | COMPLETED | Built `/seller/reports`, `/analytics` & CSV export; verified Vitest 6 files/16 tests, build & 3/3 E2E |
| P6-T01 | Admin Layout | 6 | P3-T09, P2-T03 | COMPLETED | Built `/admin` layout, 23-link sidebar nav, and server RBAC gate |
| P6-T02 | Admin Dashboard | 6 | P6-T01 | COMPLETED | Built `/admin/dashboard` with live GMV, commission, SLA & audit KPIs |
| P6-T03 | Customer Management | 6 | P6-T02 | COMPLETED | Built `/admin/customers`, `/[id]` & audited suspend/activate APIs |
| P6-T04 | Seller Management | 6 | P5-T05, P6-T02 | COMPLETED | Built `/admin/sellers` & `/api/admin/sellers` directory & filters |
| P6-T05 | Seller KYC Approval | 6 | P6-T04 | COMPLETED | Built `/admin/sellers/[id]/kyc` approve/reject/suspend workflow |
| P6-T06 | Product Management | 6 | P5-T07, P6-T02 | COMPLETED | Built `/admin/products` & `/approvals` SKU moderation queue |
| P6-T07 | Category Management | 6 | P6-T02 | COMPLETED | Built `/admin/categories` CRUD with HSN/GST/commission defaults |
| P6-T08 | Brand Management | 6 | P6-T02 | COMPLETED | Built `/admin/brands` CRUD with active-product delete guard |
| P6-T09 | Warehouse Management | 6 | P6-T02 | COMPLETED | Built `/admin/warehouses` & `/[id]` geo-radius dark store controls |
| P6-T10 | Inventory Management | 6 | P6-T09 | COMPLETED | Built `/admin/inventory` & `/movements` negative-stock-safe adjustments |
| P6-T11 | Order Management | 6 | P6-T02 | COMPLETED | Built `/admin/orders`, `/[id]` & `/delivery` oversight |
| P6-T12 | Payment Management | 6 | P6-T11 | COMPLETED | Built `/admin/payments` & `/[id]` gateway/COD ledger |
| P6-T13 | Refund Management | 6 | P6-T12 | COMPLETED | Built `/admin/refunds` approve/reject workflow with audit trail |
| P6-T14 | Coupon Management | 6 | P6-T02 | COMPLETED | Built `/admin/coupons` create/toggle engine with date validation |
| P6-T15 | Commission Configuration | 6 | P6-T04, P6-T07 | COMPLETED | Built `/admin/commissions` hierarchical rule engine |
| P6-T16 | Settlement Management | 6 | P6-T15 | COMPLETED | Built `/admin/settlements` batch generator & UTR payout recording |
| P6-T17 | GST and Invoice Configuration | 6 | P6-T11 | COMPLETED | Built `/admin/gst` tax entity settings & `/admin/invoices` registry |
| P6-T18 | Role and Permission Management | 6 | P3-T02, P6-T01 | COMPLETED | Built `/admin/roles` permission matrix & custom role creator |
| P6-T19 | Notification Management | 6 | P6-T02 | COMPLETED | Built `/admin/notifications` SMS/Email/Push template manager |
| P6-T20 | Audit Logs | 6 | P6-T01 | COMPLETED | Built `/admin/audit-logs` explorer with Before/After JSON diff modal |
| P6-T21 | System Settings | 6 | P6-T02 | COMPLETED | Built `/admin/settings` thresholds & `/admin/cms` banner manager |
| P6-T22 | Admin Reports | 6 | P6-T02 | COMPLETED | Built `/admin/reports`, `/analytics/*` & live CSV export; 18/18 tests & 3/3 E2E pass |
| P7-T01 | Warehouse Schema | 7 | P6-T09 | COMPLETED | Applied migration `20261210103308_warehouse_inventory_ops` with SQL check constraints |
| P7-T02 | Warehouse Onboarding | 7 | P7-T01 | COMPLETED | Built `/warehouse/profile`, `/locations` & bin management APIs |
| P7-T03 | Warehouse Dashboard | 7 | P7-T02 | COMPLETED | Built `/warehouse/dashboard` & `/api/warehouse/dashboard` live metrics |
| P7-T04 | Warehouse Staff Management | 7 | P7-T02 | COMPLETED | Built `/warehouse/staff` role assignments & roster management |
| P7-T05 | Stock Inward | 7 | P7-T03 | COMPLETED | Built `/warehouse/inventory`, `/inward` batch GRN & `InventoryMovement` ledger |
| P7-T06 | Stock Outward | 7 | P7-T05 | COMPLETED | Built `/warehouse/inventory/outward` FEFO batch deduction & negative guard |
| P7-T07 | Stock Transfer | 7 | P7-T05 | COMPLETED | Built `/warehouse/inventory/transfers` 2-phase dispatch/receive workflows |
| P7-T08 | Inventory Adjustment | 7 | P7-T05 | COMPLETED | Built `/warehouse/inventory/adjustments` cycle count & correction logs |
| P7-T09 | Batch and Expiry Tracking | 7 | P7-T05 | COMPLETED | Built `/warehouse/inventory/expiry` FEFO alert tiers & batch write-offs |
| P7-T10 | Damaged Stock Management | 7 | P7-T08 | COMPLETED | Built `/warehouse/inventory/damaged` quarantine bucket movements |
| P7-T11 | Low Stock Alerts | 7 | P7-T03 | COMPLETED | Built `/warehouse/inventory/alerts` reorder threshold & expiry queue |
| P7-T12 | Order Picking | 7 | P7-T03 | COMPLETED | Built `/warehouse/orders/incoming`, `/picking`, `/[orderId]` checklists |
| P7-T13 | Order Packing | 7 | P7-T12 | COMPLETED | Built `/warehouse/packing`, `/[orderId]` packing & sealing flow |
| P7-T14 | Ready for Pickup Workflow | 7 | P7-T13 | COMPLETED | Built `/warehouse/ready-for-pickup` staging & status transition API |
| P7-T15 | Warehouse Reports | 7 | P7-T14 | COMPLETED | Built `/warehouse/reports`, `/history`, `/notifications` & CSV export; 20/20 tests & 3/3 E2E pass |
| P8-T01 | Delivery Partner Schema | 8 | P3-T02 | COMPLETED | Applied migration `20261210104235_delivery_partner_ops` with `uq_active_delivery_assignment` |
| P8-T02 | Delivery Partner Onboarding | 8 | P8-T01 | COMPLETED | Built `/delivery/register`, `/kyc` & `/api/admin/delivery-partners/[id]/kyc` |
| P8-T03 | Delivery Partner Dashboard | 8 | P8-T02 | COMPLETED | Built `/delivery/dashboard` live tasks, ratings & KPIs |
| P8-T04 | Online/Offline Availability | 8 | P8-T03 | COMPLETED | Built `/delivery/availability` & KYC-gated Online toggle |
| P8-T05 | Delivery Assignment Engine | 8 | P7-T14, P8-T04 | COMPLETED | Built Haversine nearest-rider engine & partial unique lock in DB |
| P8-T06 | Assignment Acceptance | 8 | P8-T05 | COMPLETED | Built `/delivery/assignments`, `/[id]` accept/reject workflow |
| P8-T07 | Pickup Workflow | 8 | P8-T06 | COMPLETED | Built pickup confirmation (`ACCEPTED -> PICKED_UP`) & timeline |
| P8-T08 | Delivery Navigation | 8 | P8-T07 | COMPLETED | Built dark store pickup & customer drop Google Maps deep links |
| P8-T09 | Customer Delivery OTP | 8 | P8-T07 | COMPLETED | Built server-side 4-digit OTP hash verification (max 5 attempts) |
| P8-T10 | Delivery Completion | 8 | P8-T09 | COMPLETED | Built `DELIVERED` transition, COD collection check & sibling parent sync |
| P8-T11 | Delivery Location Updates | 8 | P8-T08 | COMPLETED | Built `POST /api/delivery/me/location` GPS breadcrumb logger |
| P8-T12 | Earnings Management | 8 | P8-T10 | COMPLETED | Built `/delivery/earnings` crediting base + distance fees transactionally |
| P8-T13 | Incentives | 8 | P8-T12 | COMPLETED | Built `/delivery/incentives` milestone streak counters & auto-unlock |
| P8-T14 | Delivery Reports | 8 | P8-T13 | COMPLETED | Built `/delivery/{history,ratings,support,profile}` & Dispatch CTA; 21/21 tests pass |
| P9-T01 | Cart Database Schema | 9 | P4-T11 | COMPLETED | Verified `carts`, `cart_items`, `wishlists`, `coupons` & added `coupon_usage` |
| P9-T02 | Cart APIs | 9 | P9-T01 | COMPLETED | Verified `CartService` guest-to-user merge & REST cart CRUD |
| P9-T03 | Cart Price Calculation | 9 | P9-T02 | COMPLETED | Live server-side MRP/selling price, dynamic fee & threshold math |
| P9-T04 | Inventory Availability Validation | 9 | P9-T03, P7-T05 | COMPLETED | Serviceable radius & live `WarehouseInventory` validation before order |
| P9-T05 | Coupon Validation | 9 | P9-T03 | COMPLETED | Server coupon expiry, `minOrderAmount`, global & per-user limit enforcement |
| P9-T06 | Checkout APIs | 9 | P9-T04, P9-T05 | COMPLETED | Built `/api/checkout/preview`, `/api/checkout` & interactive `/checkout` |
| P9-T07 | Order Database Schema | 9 | P9-T06 | COMPLETED | Applied migration `20261210105327_order_lifecycle_post_ops` |
| P9-T08 | Order Creation Service | 9 | P9-T07 | COMPLETED | Built `CheckoutService.placeOrder` with backend pricing & idempotency keys |
| P9-T09 | Inventory Reservation Service | 9 | P9-T08 | COMPLETED | Deterministic `SELECT ... FOR UPDATE` row locks + TTL release helper |
| P9-T10 | Parent and Child Order Support | 9 | P9-T09 | COMPLETED | Multi-warehouse/seller splits & proportional coupon allocation |
| P9-T11 | Order Lifecycle Management | 9 | P9-T10 | COMPLETED | Centralized 21-state `OrderLifecycleService` transition validator |
| P9-T12 | Order Cancellation | 9 | P9-T11 | COMPLETED | Pre-pickup cancel API releasing reserved stock atomically |
| P9-T13 | Returns | 9 | P9-T11 | COMPLETED | Built `POST /api/orders/[id]/return` & customer return request flow |
| P9-T14 | Replacements | 9 | P9-T13 | COMPLETED | Built `POST /api/orders/[id]/replace` & customer replacement UI |
| P9-T15 | Refund Requests | 9 | P9-T12, P9-T13 | COMPLETED | Paid pre-pickup cancellations route straight to `REFUND_PENDING` queue |
| P9-T16 | Order History and Tracking APIs | 9 | P9-T11 | COMPLETED | Built tracking API + encrypted PIN handover display; 23/23 tests & 3/3 E2E pass |
| P10-T01 | Payment Architecture | 10 | P9-T08 | COMPLETED | Applied migration `20261210110156_payments_gst_invoices_ledger` |
| P10-T02 | Razorpay Sandbox Setup | 10 | P10-T01 | COMPLETED | Installed `razorpay` SDK + built `RazorpayAdapter` with config diagnostics |
| P10-T03 | Payment Order Creation | 10 | P10-T02 | COMPLETED | Built `POST /api/payments/create-order` & customer payment panel |
| P10-T04 | Payment Verification | 10 | P10-T03 | COMPLETED | Built timing-safe HMAC-SHA256 verification on `POST /api/payments/verify` |
| P10-T05 | Webhook Signature Verification | 10 | P10-T04 | COMPLETED | Built raw-body HMAC verification on `POST /api/payments/webhook` |
| P10-T06 | Duplicate Webhook Protection | 10 | P10-T05 | COMPLETED | Enforced `(gateway, eventId)` unique key deduplication on `payment_webhook_events` |
| P10-T07 | UPI and Card Payment Support | 10 | P10-T04 | COMPLETED | Enabled UPI, Credit & Debit Cards via Razorpay checkout options & `methodDetail` |
| P10-T08 | Net Banking Support | 10 | P10-T07 | COMPLETED | Enabled Net Banking & Wallets options + diagnostic config alert |
| P10-T09 | COD Workflow | 10 | P9-T08, P8-T10 | COMPLETED | Server COD ceiling, OTP handover & automatic `PAID` settlement on delivery |
| P10-T10 | Payment Failure Handling | 10 | P10-T05 | COMPLETED | Built `POST /api/payments/failure` & `PAYMENT_FAILED` stock reservation release |
| P10-T11 | Refund Integration | 10 | P9-T15, P10-T05 | COMPLETED | Built full & partial refund flow (`POST /api/payments/[orderId]/refund`) + ledger debit |
| P10-T12 | Payment Transaction History | 10 | P10-T11 | COMPLETED | Wired `FinancialLedger`, `PaymentTransaction` & Admin/Customer payment views |
| P10-T13 | GST Calculation Service | 10 | P9-T08 | COMPLETED | Calculated intra-state CGST/SGST vs interstate IGST from HSN slabs |
| P10-T14 | Invoice Generation | 10 | P10-T13 | COMPLETED | Sequential FY tax invoice generator & printable `GET /api/invoices/[id]` |
| P10-T15 | Seller Commission Calculation | 10 | P10-T14 | COMPLETED | Auto-accrued hierarchical seller commissions on `DELIVERED` |
| P10-T16 | Seller Settlement | 10 | P10-T15 | COMPLETED | Verified end-to-end settlement batching & UTR payout (`25/25` tests pass) |
| P11-T01 | Real-Time Architecture | 11 | P9-T11, P8-T11 | COMPLETED | Built ACL-enforced SSE/pub-sub `RealtimeBus` (`order`, `warehouse`, `delivery`, `user`, `support`, `admin`) |
| P11-T02 | WebSocket Infrastructure | 11 | P11-T01 | COMPLETED | Implemented SSE real-time stream `GET /api/realtime/stream` + client hook `useRealtimeChannel` |
| P11-T03 | Order Status Updates | 11 | P11-T02 | COMPLETED | Emitted live `ORDER_STATUS_UPDATED` on checkout, payment capture, warehouse transitions, delivery & cancellation |
| P11-T04 | Delivery Status Updates | 11 | P11-T02 | COMPLETED | Emitted live `DELIVERY_STATUS_UPDATED` across rider offer response, pickup, transit & OTP delivery |
| P11-T05 | Live Delivery Tracking | 11 | P11-T04 | COMPLETED | Emitted `DELIVERY_LOCATION_UPDATED` on rider GPS pings; attached `LiveTrackerListener` on tracking & rider dashboards |
| P11-T06 | Inventory Update Events | 11 | P11-T02 | COMPLETED | Emitted `INVENTORY_UPDATED` on checkout reservation, cancellation release, inward, outward & adjustments |
| P11-T07 | Notification Events | 11 | P11-T02 | COMPLETED | Routed `NOTIFICATION_RECEIVED` & `user:<id>` scoped ACL channel ready for persisted notifications |
| P11-T08 | Reconnection and Failure Handling | 11 | P11-T03..P11-T07 | COMPLETED | Added exponential backoff (1s–30s) + reconnect resync + verified `tests/integration/realtime.test.ts` (`27/27` pass) |
| P12-T01 | Support Database Schema | 12 | P9-T11 | COMPLETED | Migrated `20261210112402_support_tickets_and_notifications` (`SupportTicket`, `SupportTicketMessage`, `Assignment`, `Escalation`, `Notification`, `NotificationPreference`) |
| P12-T02 | Support Dashboard | 12 | P12-T01, P3-T09 | COMPLETED | Built SLA KPIs & urgency queue at `/support/dashboard` |
| P12-T03 | Ticket Creation | 12 | P12-T02 | COMPLETED | Advisory-locked sequential `TKT-YYYY-000001` creation on `/support/tickets/new` & `/account/support` |
| P12-T04 | Ticket Assignment | 12 | P12-T03 | COMPLETED | Agent queue & assignment audit tracking (`SupportTicketAssignment`) at `/support/assignments` |
| P12-T05 | Ticket Status Management | 12 | P12-T04 | COMPLETED | Validated status transitions, satisfaction ratings & reopen/close workflows |
| P12-T06 | Live Chat | 12 | P11-T02, P12-T05 | COMPLETED | Built real-time SSE `support:<id>` conversation desk (`/support/chat`, `/support/tickets/[id]`, `/account/support/[id]`) with internal notes stripped for customers |
| P12-T07 | Refund Support | 12 | P10-T11, P12-T05 | COMPLETED | Integrated support refund coordination, refundable cap validation & RBAC finance escalation |
| P12-T08 | Complaint Management | 12 | P12-T05 | COMPLETED | Built `/support/complaints` & `/support/cancellations` decision queues |
| P12-T09 | Escalation Workflow | 12 | P12-T08 | COMPLETED | Built Tier-2 escalation creation, tracking & resolution workflow (`/support/escalations`) |
| P12-T10 | Support Reports | 12 | P12-T09 | COMPLETED | Built FRT, MTTR, category & agent workload reports + CSV export; verified `29/29` Vitest + `3/3` E2E |
| P13-T01 | Analytics Architecture | 13 | P10-T16, P12-T10 | COMPLETED | Built centralized database aggregation service `AnalyticsService` (`src/modules/analytics/analytics.service.ts`) |
| P13-T02 | Admin Sales Analytics | 13 | P13-T01 | COMPLETED | Upgraded `/admin/analytics/sales` with GMV, AOV, Top SKUs, Category Mix & Status Funnel |
| P13-T03 | Revenue Analytics | 13 | P13-T02 | COMPLETED | Upgraded `/admin/analytics/revenue` with CGST/SGST/IGST tax totals, take-rate & Financial Ledger breakdown |
| P13-T04 | Seller Performance Reports | 13 | P13-T01 | COMPLETED | Built Seller Scorecard analytics table (GMV, commission, fulfillment rate, payable) |
| P13-T05 | Customer Analytics | 13 | P13-T01 | COMPLETED | Built Customer Cohort repeat-buyer rate & top LTV leaderboard |
| P13-T06 | Delivery Analytics | 13 | P13-T01 | COMPLETED | Built Fleet SLA completion rate, avg delivery minutes & partner leaderboard |
| P13-T07 | Warehouse Analytics | 13 | P13-T01 | COMPLETED | Built Dark Store throughput & utilization analytics across active warehouses |
| P13-T08 | Inventory Analytics | 13 | P13-T01 | COMPLETED | Built Stock Valuation, low-stock SKU count, expiry & shrinkage metrics |
| P13-T09 | Payment Analytics | 13 | P13-T01 | COMPLETED | Built COD vs Razorpay payment mix, capture success rate & refund tracking |
| P13-T10 | Report Export | 13 | P13-T02..P13-T09 | COMPLETED | Built CSV export endpoints (`/api/analytics?domain=...&format=csv`) & verified `31/31` Vitest + `3/3` E2E |
| P14-T01 | Customer and Backend Integration | 14 | P4-T16, P9-T16, P10-T14, P11-T08 | COMPLETED | Connected customer storefront, cart, checkout, tracking, support & notifications to real APIs |
| P14-T02 | Seller and Backend Integration | 14 | P5-T15, P10-T16 | COMPLETED | Upgraded `/seller/notifications`, `/seller/support`, and `/seller/support/[id]` to live DB ticketing & inbox |
| P14-T03 | Admin and Backend Integration | 14 | P6-T22, P13-T10 | COMPLETED | Wired Admin analytics, operations, KYC, GST, settlement & RBAC views to PostgreSQL services |
| P14-T04 | Warehouse and Backend Integration | 14 | P7-T15, P11-T06 | COMPLETED | Integrated dark-store alerts + persistent notification inbox at `/warehouse/notifications` |
| P14-T05 | Delivery and Backend Integration | 14 | P8-T14, P11-T05 | COMPLETED | Upgraded `/delivery/notifications`, `/delivery/support`, and `/delivery/support/[id]` to real DB workflows |
| P14-T06 | Support and Backend Integration | 14 | P12-T10, P11-T07 | COMPLETED | Verified bidirectional Customer/Seller/Rider <-> Support live chat, escalations & refund handoff |
| P14-T07 | Complete Order Journey Integration | 14 | P14-T01..P14-T06 | COMPLETED | Connected checkout -> warehouse pick/pack -> rider OTP delivery -> GST invoice & commission accrual |
| P14-T08 | Payment Integration Verification | 14 | P14-T07 | COMPLETED | Verified Razorpay order/signature/webhook/refund & COD capture paths with financial ledger entries |
| P14-T09 | Inventory Integration Verification | 14 | P14-T07 | COMPLETED | Verified zero-negative `FOR UPDATE` reservation, release on cancel/fail & consumption on delivery |
| P14-T10 | Notification Integration Verification | 14 | P14-T07 | COMPLETED | Wired persisted DB notifications on order placement, OTP delivery & ticket replies across portals |
| P15-T01 | Unit Testing | 15 | P14-T10 | COMPLETED | Verified crypto, formatters, GST & UI component unit specs (`15/15` Vitest files pass) |
| P15-T02 | API Integration Testing | 15 | P15-T01 | COMPLETED | Verified REST endpoint validation, RBAC guards, idempotency & error handlers |
| P15-T03 | Database Testing | 15 | P15-T02 | COMPLETED | Verified PostgreSQL 17 `FOR UPDATE`, partial unique indexes, `pg_advisory_xact_lock` & CHECK constraints |
| P15-T04 | Customer End-to-End Testing | 15 | P15-T03 | COMPLETED | Verified customer browse -> cart -> checkout -> OTP -> tracking -> DELIVERED flow |
| P15-T05 | Seller Workflow Testing | 15 | P15-T03 | COMPLETED | Verified seller onboarding, KYC, catalog approval & commission/settlement isolation (`tests/integration/seller.test.ts`) |
| P15-T06 | Admin Permission Testing | 15 | P15-T03 | COMPLETED | Verified `SUPER_ADMIN` vs `ADMIN` `role.manage` & KYC/inventory governance (`tests/integration/admin.test.ts`) |
| P15-T07 | Warehouse Workflow Testing | 15 | P15-T03 | COMPLETED | Verified inward, FEFO, damage quarantine, transfers & pick/pack transitions (`tests/integration/warehouse.test.ts`) |
| P15-T08 | Delivery Workflow Testing | 15 | P15-T03 | COMPLETED | Verified rider KYC gate, nearest assignment, partial unique lock & OTP completion (`tests/integration/delivery.test.ts`) |
| P15-T09 | Support Workflow Testing | 15 | P15-T03 | COMPLETED | Verified ticket SLA, privacy stripping of internal notes & escalations (`tests/integration/support.test.ts`) |
| P15-T10 | Payment Testing | 15 | P15-T03 | COMPLETED | Verified HMAC timing-safe signatures, webhook deduplication, partial/full refunds & GST invoices (`tests/integration/payments.test.ts`) |
| P15-T11 | Security Testing | 15 | P15-T06, P15-T10 | COMPLETED | Verified cross-tenant IDOR blocking, RBAC permission boundaries & sensitive field masking (`tests/integration/e2e-workflow.test.ts`) |
| P15-T12 | Responsive Testing | 15 | P15-T04..P15-T09 | COMPLETED | Verified `<=4px` horizontal overflow across `1440px`, `768px`, and `390px` viewports (`tests/e2e/responsive-a11y.spec.ts`) |
| P15-T13 | Performance Testing | 15 | P15-T12 | COMPLETED | Verified Next.js production bundle sizes (103 kB shared JS) & indexed DB integration timings |
| P15-T14 | Accessibility Testing | 15 | P15-T12 | COMPLETED | Verified baseline DOM landmarks, image `alt` coverage & accessible form controls across 30 route/viewport views |
| P15-T15 | Regression Testing | 15 | P15-T11..P15-T14 | COMPLETED | Re-ran `33/33` Vitest unit/integration tests and `5/5` Chromium E2E specs (`full-lifecycle.spec.ts` passed in 8.2s) |
| P15-T16 | Bug Fixing | 15 | P15-T15 | COMPLETED | Resolved strict login input locators, mobile Suspense checks & invoice sequence concurrency |
| P16-T01 | Production Configuration | 16 | P15-T16 | COMPLETED | Enabled `output: 'standalone'`, `poweredByHeader: false` & HTTP security headers in `next.config.ts` |
| P16-T02 | Environment Variable Setup | 16 | P16-T01 | COMPLETED | Validated Zod runtime env schema (`src/lib/env.ts`) & documented production secrets in `.env.example` & `ENVIRONMENT_SETUP.md` |
| P16-T03 | Production Database Migration | 16 | P16-T02 | COMPLETED | Verified 9 clean Prisma SQL migrations (`prisma migrate deploy` flow documented in `DEPLOYMENT.md` & `DATABASE_SCHEMA.md`) |
| P16-T04 | Storage Configuration | 16 | P16-T02 | COMPLETED | Documented local/Cloudinary/AWS S3 storage env vars & private KYC isolation in `INTEGRATION_GUIDE.md` & `DEPLOYMENT.md` |
| P16-T05 | Payment Production Configuration | 16 | P16-T02 | COMPLETED | Documented Razorpay live key/webhook switch (`RAZORPAY_WEBHOOK_SECRET`) & HMAC verification cutover checklist |
| P16-T06 | Hosting Configuration | 16 | P16-T01 | COMPLETED | Built multi-stage `Dockerfile`, `.dockerignore`, and PostgreSQL 17 + web `docker-compose.yml` |
| P16-T07 | Domain Setup Instructions | 16 | P16-T06 | COMPLETED | Documented reverse proxy SSE streaming & canonical domain settings in `DEPLOYMENT.md` |
| P16-T08 | SSL and Security Configuration | 16 | P16-T07 | COMPLETED | Added HSTS Nginx template, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` & `Permissions-Policy` headers |
| P16-T09 | Production Deployment | 16 | P16-T03, P16-T08 | BLOCKED | Awaits external target cloud hosting & live Razorpay/Cloudinary/SMTP credentials; local production standalone build verified |
| P16-T10 | Monitoring Configuration | 16 | P16-T09 | COMPLETED | Verified `/api/health` readiness endpoint, Docker `HEALTHCHECK`, structured logging (`src/lib/logger.ts`) & alerting rules |
| P16-T11 | Backup Strategy | 16 | P16-T09 | COMPLETED | Created `scripts/backup-db.mjs` (`pg_dump --format=custom`), gitignored `/backups`, documented RPO<=5m policy |
| P16-T12 | Recovery Strategy | 16 | P16-T11 | COMPLETED | Documented step-by-step `pg_restore`, migration catch-up & webhook reconciliation runbook (`DEPLOYMENT.md`) |
| P16-T13 | Final Documentation | 16 | P16-T12 | COMPLETED | Synchronized `README.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `TESTING_STRATEGY.md`, `NEXT_SESSION_INSTRUCTIONS.md`, `TASK_TRACKER.md`, `DEVELOPMENT_LOG.md` |
