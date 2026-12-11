# QUICKORA — Project Master Plan & Execution Roadmap

**Document ID:** PLAN-QUICKORA-001  
**Version:** 1.0.0  
**Project Name:** QUICKORA (Enterprise Multi-Vendor Quick Commerce Marketplace)  
**Market & Financial Standards:** India | INR (`₹`) | Indian GST (CGST/SGST/IGST) | Razorpay  

---

## 1. Project Overview & Scope

QUICKORA is a full-scale, production-oriented, multi-vendor, multi-warehouse Quick Commerce platform inspired functionally by Zepto, Blinkit, and BigBasket with an original brand identity, design system, and modular architecture.

### 1.1 Six Interconnected Interfaces
1. **Customer / Buyer Website** (`/`, `/products`, `/cart`, `/checkout`, `/account/*`)
2. **Seller Dashboard** (`/seller/*`)
3. **Super Admin Dashboard** (`/admin/*`)
4. **Delivery Partner Dashboard** (`/delivery/*`)
5. **Warehouse / Dark Store Dashboard** (`/warehouse/*`)
6. **Customer Support Dashboard** (`/support/*`)

### 1.2 Core 27 Modules
`auth`, `users`, `rbac`, `customers`, `sellers`, `products`, `categories`, `brands`, `inventory`, `warehouses`, `location`, `cart`, `coupons`, `checkout`, `orders`, `payments`, `refunds`, `delivery`, `commissions`, `settlements`, `invoices`, `notifications`, `support`, `reviews`, `analytics`, `audit`, `settings`.

---

## 2. Milestones & Phase Acceptance Criteria

| Milestone | Phase | Focus | Key Exit / Acceptance Criteria |
|---|---|---|---|
| **M0** | Phase 0 | Project Planning | All 6 interfaces, 27 modules, workflows, sitemap, architecture, DB schema, API catalog, tech stack, and 218-task roadmap documented. |
| **M1** | Phase 1 | Project Foundation | Next.js + TS strict + Tailwind + shadcn/ui + PostgreSQL + Prisma + layouts + design primitives + ESLint/Prettier/Vitest/Playwright operational; build & DB health verified. |
| **M2** | Phase 2 | Wireframe & UI/UX | Complete responsive wireframe & navigation/interaction specification across all 6 portals + `DESIGN_SYSTEM.md` verified. |
| **M3** | Phase 3 | Auth & RBAC | User/Role/Permission schema migrated, Argon2id/bcrypt password hashing, OTP verification, HTTP-only sessions, password recovery, route/API RBAC, auth UI & test suite passing. |
| **M4** | Phase 4 | Customer Frontend | Location selector, address CRUD, category/brand/product discovery, search & suggestions, filters, cart stepper, wishlist, profile & order history connected to real APIs. |
| **M5** | Phase 5 | Seller Panel | Seller onboarding, KYC upload & approval flow, product/image/pricing/inventory/warehouse management, child orders, commissions, settlements & reports enforced by seller ownership. |
| **M6** | Phase 6 | Super Admin Panel | Complete governance dashboards, KYC & product approvals, warehouse/category/brand/coupon/commission/GST/settlement/RBAC/audit/CMS controls backed by real DB queries & audit logs. |
| **M7** | Phase 7 | Warehouse Management | Warehouse schema & bins, stock inward/outward/transfers/adjustments, batch/expiry/damage/low-stock alerts, picking/packing/`READY_FOR_PICKUP` workflows preventing negative inventory. |
| **M8** | Phase 8 | Delivery Management | Rider onboarding/KYC, online/offline availability, non-duplicate assignment engine, pickup, map nav, server-verified customer delivery OTP, GPS updates, earnings & incentives. |
| **M9** | Phase 9 | Cart & Order Lifecycle | Persistent cart, server pricing, concurrency-safe stock reservation, parent/child split orders, 21-state transition service, cancellations, returns, replacements & refunds. |
| **M10** | Phase 10 | Payment Gateway & Finance | Razorpay sandbox orders, server HMAC signature & webhook verification, duplicate webhook protection, UPI/Card/NetBanking/COD, GST engine, invoices, commissions & settlements passing tests. |
| **M11** | Phase 11 | Real-Time Infrastructure | Authenticated WebSocket/SSE events for order, delivery, GPS, inventory & notifications with reconnection catch-up. |
| **M12** | Phase 12 | Customer Support | Support schema, ticket queue, assignment, status lifecycle, live chat, internal notes, refund/complaint/escalation handling & support reports. |
| **M13** | Phase 13 | Analytics & Reports | Database-backed sales, revenue, seller, customer, delivery, warehouse, inventory, payment analytics & CSV exports. |
| **M14** | Phase 14 | System Integration | End-to-end verification across all 6 interfaces removing any leftover stubs/placeholders and validating full multi-portal order lifecycle. |
| **M15** | Phase 15 | Quality Assurance | Full unit, API, DB, E2E Playwright (including full Checkout -> Warehouse -> Rider OTP -> Delivered -> Commission -> Invoice test), security, responsive, performance & a11y suite passing. |
| **M16** | Phase 16 | Production Readiness | Production config, env validation, migration runbook, storage/payment prod setup guides, monitoring, backup/recovery & final documentation synchronized. |

---

## 3. Complete Task Inventory (218 Tasks across 17 Phases)

### Phase 0 — Project Planning (`P0-T01` .. `P0-T06`)
- **P0-T01:** Requirements Analysis -> `REQUIREMENTS.md`, `FEATURE_SPECIFICATION.md`
- **P0-T02:** Business Workflow Design (Dep: `P0-T01`) -> `USER_JOURNEYS.md`, `BUSINESS_WORKFLOWS.md`
- **P0-T03:** Complete Sitemap (Dep: `P0-T01`, `P0-T02`) -> `SITEMAP.md`
- **P0-T04:** Architecture Planning (Dep: `P0-T01`, `P0-T02`, `P0-T03`) -> `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `SECURITY.md`
- **P0-T05:** Technology and Dependency Selection (Dep: `P0-T04`) -> `TECH_STACK.md`
- **P0-T06:** Development Roadmap (Dep: `P0-T05`) -> `PROJECT_MASTER_PLAN.md`, `TASK_TRACKER.md`, `DEVELOPMENT_LOG.md`, baseline guides

### Phase 1 — Project Foundation (`P1-T01` .. `P1-T10`)
- **P1-T01:** Initialize Project (Next.js App Router, React, TypeScript strict) (Dep: `P0-T06`)
- **P1-T02:** Configure Tailwind and UI Library (`tailwindcss`, `shadcn/ui`, `lucide-react`) (Dep: `P1-T01`)
- **P1-T03:** Establish Folder Structure (`src/app`, `src/modules`, `src/components`, `src/services`, `src/lib`, `src/schemas`, `tests`) (Dep: `P1-T01`)
- **P1-T04:** Configure Environment Variables (`.env.example`, Zod `src/lib/env.ts`) (Dep: `P1-T03`)
- **P1-T05:** Configure PostgreSQL (Local PG connection / Docker / Postgres setup & verification) (Dep: `P1-T04`)
- **P1-T06:** Configure Prisma (`prisma/schema.prisma`, `src/lib/prisma.ts`, health check) (Dep: `P1-T05`)
- **P1-T07:** Create Shared Utilities (currency INR formatting, GST math helper, pagination, error/response classes, logger) (Dep: `P1-T03`)
- **P1-T08:** Establish Global Layout (Theme provider, QueryProvider, public/customer/seller/admin/warehouse/delivery/support layout shells) (Dep: `P1-T02`, `P1-T07`)
- **P1-T09:** Create Design System (UI tokens, Button, Input, Card, Table, Dialog, Badge, Toast, Skeleton, EmptyState) (Dep: `P1-T02`, `P1-T08`)
- **P1-T10:** Establish Quality Tools (ESLint, Prettier, Vitest, React Testing Library, Playwright) (Dep: `P1-T01`, `P1-T09`)

### Phase 2 — Complete Wireframe and UI/UX (`P2-T01` .. `P2-T09`)
- **P2-T01:** Customer Website Wireframe (Dep: `P0-T03`, `P1-T09`)
- **P2-T02:** Seller Dashboard Wireframe (Dep: `P0-T03`, `P1-T09`)
- **P2-T03:** Admin Dashboard Wireframe (Dep: `P0-T03`, `P1-T09`)
- **P2-T04:** Delivery Dashboard Wireframe (Dep: `P0-T03`, `P1-T09`)
- **P2-T05:** Warehouse Dashboard Wireframe (Dep: `P0-T03`, `P1-T09`)
- **P2-T06:** Customer Support Wireframe (Dep: `P0-T03`, `P1-T09`)
- **P2-T07:** Responsive Layout Specification (Dep: `P2-T01`..`P2-T06`)
- **P2-T08:** Navigation and Interaction Specification (Dep: `P2-T01`..`P2-T06`)
- **P2-T09:** Design System Documentation -> `WIREFRAME_SPECIFICATION.md`, `DESIGN_SYSTEM.md` (Dep: `P2-T07`, `P2-T08`)

### Phase 3 — Authentication and RBAC (`P3-T01` .. `P3-T12`)
- **P3-T01:** User Database Schema (`users`, `user_profiles`, `user_addresses`, `sessions`, `otp_verifications`, `login_attempts`) (Dep: `P1-T06`)
- **P3-T02:** Role and Permission Schema (`roles`, `permissions`, `role_permissions`, `user_roles`, `audit_logs` + seed) (Dep: `P3-T01`)
- **P3-T03:** Secure Password Hashing (`src/lib/crypto/password.ts`) (Dep: `P3-T01`)
- **P3-T04:** User Registration (`POST /api/auth/register`) (Dep: `P3-T02`, `P3-T03`)
- **P3-T05:** User Login (`POST /api/auth/login` + login attempt rate limiting) (Dep: `P3-T03`, `P3-T04`)
- **P3-T06:** OTP Verification (`POST /api/auth/send-otp`, `POST /api/auth/verify-otp`) (Dep: `P3-T01`, `P3-T04`)
- **P3-T07:** Session Management (HTTP-only cookie issuance, lookup, rotation, `logout`, `/api/auth/me`) (Dep: `P3-T05`)
- **P3-T08:** Password Recovery (`forgot-password`, `reset-password`, session revocation) (Dep: `P3-T06`, `P3-T07`)
- **P3-T09:** Role-Based Route Protection (`src/middleware.ts` + server layout guards) (Dep: `P3-T07`)
- **P3-T10:** Permission-Based API Authorization (`requireAuth`, `requirePermission`, ownership helpers) (Dep: `P3-T02`, `P3-T07`)
- **P3-T11:** Login and Registration UI (Customer & Portal auth pages + OTP + Forgot Password UI) (Dep: `P2-T09`, `P3-T08`)
- **P3-T12:** Authentication Test Suite (Unit + API integration tests for Auth & RBAC) (Dep: `P3-T09`, `P3-T10`, `P3-T11`)

### Phase 4 — Customer Frontend (`P4-T01` .. `P4-T16`)
*(Note: Phase 4 connects to catalog, location & initial cart/order APIs; full transactional checkout/payment/order engine deepens in Phases 7–10 and re-verifies in Phase 14. In Phase 4, baseline schema & real APIs for Categories, Brands, Products, Warehouses/Location serviceability, Addresses, Wishlist, and persistent Cart are created so NO feature uses fake static data!)*
- **P4-T01:** Customer Main Layout (Header, location pill, search, cart trigger, category strip, footer) (Dep: `P2-T09`, `P3-T11`)
- **P4-T02:** Homepage (Real DB banners, categories, popular/recommended/best-seller/deals carousels) (Dep: `P4-T01`)
- **P4-T03:** Location Selector (Pin code/coord serviceability modal & API + Zustand persistence) (Dep: `P4-T01`)
- **P4-T04:** Address Management (`/account/addresses` CRUD + default selection) (Dep: `P3-T10`, `P4-T03`)
- **P4-T05:** Category Navigation (`/categories`, `/categories/[slug]`, header mega-menu) (Dep: `P4-T02`)
- **P4-T06:** Product Listing (`/products`, `/brands`, `/offers` location-aware catalog API) (Dep: `P4-T03`, `P4-T05`)
- **P4-T07:** Product Details (`/products/[slug]` variants, stock by location, specs, reviews) (Dep: `P4-T06`)
- **P4-T08:** Product Search (`/search` full search results page) (Dep: `P4-T06`)
- **P4-T09:** Search Suggestions (Debounced instant suggestions API & popover) (Dep: `P4-T08`)
- **P4-T10:** Product Filtering and Sorting (Brand, price range, discount, availability, veg, sort) (Dep: `P4-T06`, `P4-T08`)
- **P4-T11:** Shopping Cart (Slide-over drawer & `/cart` connected to persistent Cart API) (Dep: `P4-T06`)
- **P4-T12:** Add-to-Cart Quantity Management (Inline `+ ADD` & stepper with stock bounds) (Dep: `P4-T11`)
- **P4-T13:** Wishlist (`/wishlist` + heart toggle API) (Dep: `P3-T10`, `P4-T06`)
- **P4-T14:** Customer Profile (`/account`, `/account/profile`, `/account/settings`) (Dep: `P3-T10`, `P4-T04`)
- **P4-T15:** Customer Order History UI (`/account/orders`, `/account/orders/[id]`, tracking/cancel/return views) (Dep: `P4-T14`)
- **P4-T16:** Responsive Customer Experience (Desktop/Laptop/Tablet/Mobile verification across all Customer views) (Dep: `P4-T01`..`P4-T15`)

### Phase 5 — Seller Panel (`P5-T01` .. `P5-T15`)
- **P5-T01:** Seller Profile Schema (`sellers`, `seller_business_profiles`, `seller_kyc_documents`, `seller_bank_accounts`, `seller_warehouses`, `seller_status_history`) (Dep: `P3-T02`)
- **P5-T02:** Seller Registration (`/seller/register`, `/seller/login`, onboarding API) (Dep: `P5-T01`, `P3-T07`)
- **P5-T03:** Business Profile Management (`/seller/onboarding`, `/seller/profile`) (Dep: `P5-T02`)
- **P5-T04:** KYC Document Submission (`/seller/kyc` + secure upload adapter) (Dep: `P5-T03`)
- **P5-T05:** KYC Approval Workflow (`/seller/kyc/status` + backend review state machine) (Dep: `P5-T04`)
- **P5-T06:** Seller Dashboard (`/seller/dashboard` real KPI metrics & alerts) (Dep: `P5-T05`)
- **P5-T07:** Seller Product Management (`/seller/products`, `/new`, `/edit` scoped by `seller_id`) (Dep: `P5-T06`)
- **P5-T08:** Product Image Management (`/seller/products/[id]/images`) (Dep: `P5-T07`)
- **P5-T09:** Pricing Management (`/seller/pricing` MRP, selling price, discounts, GST/HSN validation) (Dep: `P5-T07`)
- **P5-T10:** Inventory Management (`/seller/inventory`, `/seller/inventory/update`) (Dep: `P5-T07`)
- **P5-T11:** Warehouse Association (`/seller/warehouses` link products to dark stores) (Dep: `P5-T10`)
- **P5-T12:** Seller Order Management (`/seller/orders`, `/[id]`, `/process`, `/cancellations`, `/returns`) (Dep: `P5-T06`)
- **P5-T13:** Commission Management (`/seller/commissions` read-only ledger view) (Dep: `P5-T12`)
- **P5-T14:** Settlement and Payout Views (`/seller/settlements`, `/seller/payouts`) (Dep: `P5-T13`)
- **P5-T15:** Seller Reports (`/seller/reports`, `/seller/analytics`, CSV exports) (Dep: `P5-T14`)

### Phase 6 — Super Admin Panel (`P6-T01` .. `P6-T22`)
- **P6-T01:** Admin Layout (`/admin/*` shell + `SUPER_ADMIN`/`ADMIN` guard) (Dep: `P3-T09`, `P2-T03`)
- **P6-T02:** Admin Dashboard (`/admin/dashboard` live DB metrics & action queues) (Dep: `P6-T01`)
- **P6-T03:** Customer Management (`/admin/customers`, `/[id]`) (Dep: `P6-T02`)
- **P6-T04:** Seller Management (`/admin/sellers`, `/[id]`, suspend/activate) (Dep: `P5-T05`, `P6-T02`)
- **P6-T05:** Seller KYC Approval (`/admin/sellers/[id]/kyc` approve/reject + audit log) (Dep: `P6-T04`)
- **P6-T06:** Product Management (`/admin/products`, `/approvals`) (Dep: `P5-T07`, `P6-T02`)
- **P6-T07:** Category Management (`/admin/categories` tree CRUD) (Dep: `P6-T02`)
- **P6-T08:** Brand Management (`/admin/brands` CRUD) (Dep: `P6-T02`)
- **P6-T09:** Warehouse Management (`/admin/warehouses`, `/[id]`) (Dep: `P6-T02`)
- **P6-T10:** Inventory Management (`/admin/inventory`, `/movements`) (Dep: `P6-T09`)
- **P6-T11:** Order Management (`/admin/orders`, `/[id]`) (Dep: `P6-T02`)
- **P6-T12:** Payment Management (`/admin/payments`, `/[id]`) (Dep: `P6-T11`)
- **P6-T13:** Refund Management (`/admin/refunds`) (Dep: `P6-T12`)
- **P6-T14:** Coupon Management (`/admin/coupons`) (Dep: `P6-T02`)
- **P6-T15:** Commission Configuration (`/admin/commissions`) (Dep: `P6-T04`, `P6-T07`)
- **P6-T16:** Settlement Management (`/admin/settlements`) (Dep: `P6-T15`)
- **P6-T17:** GST and Invoice Configuration (`/admin/gst`, `/admin/invoices`) (Dep: `P6-T11`)
- **P6-T18:** Role and Permission Management (`/admin/roles`, `/admin/permissions`) (Dep: `P3-T02`, `P6-T01`)
- **P6-T19:** Notification Management (`/admin/notifications`) (Dep: `P6-T02`)
- **P6-T20:** Audit Logs (`/admin/audit-logs`) (Dep: `P6-T01`)
- **P6-T21:** System Settings (`/admin/settings`, `/admin/cms`) (Dep: `P6-T02`)
- **P6-T22:** Admin Reports (`/admin/reports`, `/analytics/sales`, `/analytics/revenue`) (Dep: `P6-T02`)

### Phase 7 — Warehouse Management (`P7-T01` .. `P7-T15`)
- **P7-T01:** Warehouse Schema (Full storage bins, batches, movements, transfers, adjustments) (Dep: `P6-T09`)
- **P7-T02:** Warehouse Onboarding (`/warehouse/login`, `/warehouse/profile`, `/warehouse/locations`) (Dep: `P7-T01`)
- **P7-T03:** Warehouse Dashboard (`/warehouse/dashboard`) (Dep: `P7-T02`)
- **P7-T04:** Warehouse Staff Management (`/warehouse/staff`) (Dep: `P7-T02`)
- **P7-T05:** Stock Inward (`/warehouse/inventory/inward`) (Dep: `P7-T03`)
- **P7-T06:** Stock Outward (`/warehouse/inventory/outward`) (Dep: `P7-T05`)
- **P7-T07:** Stock Transfer (`/warehouse/inventory/transfers`) (Dep: `P7-T05`)
- **P7-T08:** Inventory Adjustment (`/warehouse/inventory/adjustments`) (Dep: `P7-T05`)
- **P7-T09:** Batch and Expiry Tracking (`/warehouse/inventory/expiry`) (Dep: `P7-T05`)
- **P7-T10:** Damaged Stock Management (`/warehouse/inventory/damaged`) (Dep: `P7-T08`)
- **P7-T11:** Low Stock Alerts (`/warehouse/inventory/alerts`) (Dep: `P7-T03`)
- **P7-T12:** Order Picking (`/warehouse/orders/incoming`, `/warehouse/picking`, `/[orderId]`) (Dep: `P7-T03`)
- **P7-T13:** Order Packing (`/warehouse/packing`, `/[orderId]`) (Dep: `P7-T12`)
- **P7-T14:** Ready for Pickup Workflow (`/warehouse/ready-for-pickup`) (Dep: `P7-T13`)
- **P7-T15:** Warehouse Reports (`/warehouse/reports`, `/inventory/history`) (Dep: `P7-T14`)

### Phase 8 — Delivery Management (`P8-T01` .. `P8-T14`)
- **P8-T01:** Delivery Partner Schema (`delivery_partners`, docs, assignments, status history, locations, earnings, incentives) (Dep: `P3-T02`)
- **P8-T02:** Delivery Partner Onboarding (`/delivery/register`, `/delivery/login`, `/delivery/kyc`) (Dep: `P8-T01`)
- **P8-T03:** Delivery Partner Dashboard (`/delivery/dashboard`) (Dep: `P8-T02`)
- **P8-T04:** Online/Offline Availability (`/delivery/availability` + API) (Dep: `P8-T03`)
- **P8-T05:** Delivery Assignment Engine (Haversine nearest idle rider + partial unique index lock) (Dep: `P7-T14`, `P8-T04`)
- **P8-T06:** Assignment Acceptance (`/delivery/assignments`, `/[id]`, accept/reject) (Dep: `P8-T05`)
- **P8-T07:** Pickup Workflow (`/delivery/assignments/[id]/pickup`) (Dep: `P8-T06`)
- **P8-T08:** Delivery Navigation (`/pickup-nav`, `/deliver-nav`) (Dep: `P8-T07`)
- **P8-T09:** Customer Delivery OTP (Generation, hash storage, server verification) (Dep: `P8-T07`)
- **P8-T10:** Delivery Completion (`/verify-otp`, `/complete` -> `DELIVERED`) (Dep: `P8-T09`)
- **P8-T11:** Delivery Location Updates (GPS breadcrumb endpoint + map display) (Dep: `P8-T08`)
- **P8-T12:** Earnings Management (`/delivery/earnings`) (Dep: `P8-T10`)
- **P8-T13:** Incentives (`/delivery/incentives`) (Dep: `P8-T12`)
- **P8-T14:** Delivery Reports (`/delivery/history`, `/ratings`, Admin `/admin/delivery`) (Dep: `P8-T13`)

### Phase 9 — Cart and Order Management (`P9-T01` .. `P9-T16`)
- **P9-T01:** Cart Database Schema (`carts`, `cart_items`, `wishlists`, `coupons`, `coupon_usage`) (Dep: `P4-T11`)
- **P9-T02:** Cart APIs (`GET/POST/PATCH/DELETE`, guest merge) (Dep: `P9-T01`)
- **P9-T03:** Cart Price Calculation (Live variant price, delivery fee, handling fee) (Dep: `P9-T02`)
- **P9-T04:** Inventory Availability Validation (Serviceable warehouse stock check) (Dep: `P9-T03`, `P7-T05`)
- **P9-T05:** Coupon Validation (Rule engine + usage caps) (Dep: `P9-T03`)
- **P9-T06:** Checkout APIs (`/api/checkout/preview`, `/api/checkout` with idempotency) (Dep: `P9-T04`, `P9-T05`)
- **P9-T07:** Order Database Schema (`orders`, `fulfillment_orders`, `order_items`, `order_addresses`, `order_status_history`, cancels, returns, replacements) (Dep: `P9-T06`)
- **P9-T08:** Order Creation Service (Transactional parent/child creation) (Dep: `P9-T07`)
- **P9-T09:** Inventory Reservation Service (`SELECT ... FOR UPDATE` ordered locks + TTL expiry) (Dep: `P9-T08`)
- **P9-T10:** Parent and Child Order Support (Multi-warehouse & multi-seller splitting + parent status aggregation) (Dep: `P9-T09`)
- **P9-T11:** Order Lifecycle Management (Centralized 21-state `OrderLifecycleService` guard) (Dep: `P9-T10`)
- **P9-T12:** Order Cancellation (Pre-pickup cancel + automatic stock release) (Dep: `P9-T11`)
- **P9-T13:** Returns (Return request, approval, QC restock/damage) (Dep: `P9-T11`)
- **P9-T14:** Replacements (Replacement request & fulfillment) (Dep: `P9-T13`)
- **P9-T15:** Refund Requests (Customer/Support refund workflow linkage) (Dep: `P9-T12`, `P9-T13`)
- **P9-T16:** Order History and Tracking APIs (`/api/orders`, `/[id]`, `/tracking`) (Dep: `P9-T11`)

### Phase 10 — Payment Gateway & Financial Architecture (`P10-T01` .. `P10-T16`)
- **P10-T01:** Payment Architecture (`payment_transactions`, `payment_webhook_events`, `refunds`, `financial_ledger` schema) (Dep: `P9-T08`)
- **P10-T02:** Razorpay Sandbox Setup (`razorpay` SDK adapter + config diagnostics) (Dep: `P10-T01`)
- **P10-T03:** Payment Order Creation (`/api/payments/create-order`) (Dep: `P10-T02`)
- **P10-T04:** Payment Verification (`/api/payments/verify` HMAC-SHA256) (Dep: `P10-T03`)
- **P10-T05:** Webhook Signature Verification (`/api/payments/webhook` raw body HMAC) (Dep: `P10-T04`)
- **P10-T06:** Duplicate Webhook Protection (`payment_webhook_events` unique `(gateway, event_id)`) (Dep: `P10-T05`)
- **P10-T07:** UPI and Card Payment Support (Razorpay checkout options & method tracking) (Dep: `P10-T04`)
- **P10-T08:** Net Banking Support (Plus Wallet options in Razorpay checkout) (Dep: `P10-T07`)
- **P10-T09:** COD Workflow (Server COD eligibility, order confirmation, rider COD collection reconciliation) (Dep: `P9-T08`, `P8-T10`)
- **P10-T10:** Payment Failure Handling (`PAYMENT_FAILED` transitions, retry flow, reservation release) (Dep: `P10-T05`)
- **P10-T11:** Refund Integration (Razorpay full/partial refund API + ledger reversal) (Dep: `P9-T15`, `P10-T05`)
- **P10-T12:** Payment Transaction History (Admin & Customer transaction views) (Dep: `P10-T11`)
- **P10-T13:** GST Calculation Service (`CGST`, `SGST`, `IGST` + HSN rules) (Dep: `P9-T08`)
- **P10-T14:** Invoice Generation (Sequential FY GST invoice generation + printable/downloadable endpoint) (Dep: `P10-T13`)
- **P10-T15:** Seller Commission Calculation (Hierarchical commission rules on `DELIVERED`) (Dep: `P10-T14`)
- **P10-T16:** Seller Settlement (Settlement batching, `financial_ledger`, payout disbursement) (Dep: `P10-T15`)

### Phase 11 — Real-Time Functionality (`P11-T01` .. `P11-T08`)
- **P11-T01:** Real-Time Architecture (Authenticated event bus & channel ACLs) (Dep: `P9-T11`, `P8-T11`)
- **P11-T02:** WebSocket Infrastructure (WebSocket/SSE transport + connection registry) (Dep: `P11-T01`)
- **P11-T03:** Order Status Updates (Customer, Seller, Warehouse, Admin live sync) (Dep: `P11-T02`)
- **P11-T04:** Delivery Status Updates (Rider assignment & trip milestones) (Dep: `P11-T02`)
- **P11-T05:** Live Delivery Tracking (Streaming rider coordinates to authorized customer/admin) (Dep: `P11-T04`)
- **P11-T06:** Inventory Update Events (Low-stock & warehouse stock updates) (Dep: `P11-T02`)
- **P11-T07:** Notification Events (Live unread bell count & toast push) (Dep: `P11-T02`)
- **P11-T08:** Reconnection and Failure Handling (Exponential backoff + DB snapshot catch-up) (Dep: `P11-T03`..`P11-T07`)

### Phase 12 — Customer Support (`P12-T01` .. `P12-T10`)
- **P12-T01:** Support Database Schema (`support_tickets`, messages, assignments, escalations) (Dep: `P9-T11`)
- **P12-T02:** Support Dashboard (`/support/*` shell, overview & KPIs) (Dep: `P12-T01`, `P3-T09`)
- **P12-T03:** Ticket Creation (Customer `/account/support` + Agent `/support/tickets/new`) (Dep: `P12-T02`)
- **P12-T04:** Ticket Assignment (`/support/assignments` & auto-routing) (Dep: `P12-T03`)
- **P12-T05:** Ticket Status Management (`OPEN`..`CLOSED` + SLA timers) (Dep: `P12-T04`)
- **P12-T06:** Live Chat (Real-time ticket chat + internal staff notes) (Dep: `P11-T02`, `P12-T05`)
- **P12-T07:** Refund Support (Support refund initiation/triage linked to orders) (Dep: `P10-T11`, `P12-T05`)
- **P12-T08:** Complaint Management (`/support/complaints` & cancellation review) (Dep: `P12-T05`)
- **P12-T09:** Escalation Workflow (`/support/escalations` to Admin/Warehouse) (Dep: `P12-T08`)
- **P12-T10:** Support Reports (`/support/reports` FRT, MTTR, CSAT) (Dep: `P12-T09`)

### Phase 13 — Analytics and Reports (`P13-T01` .. `P13-T10`)
- **P13-T01:** Analytics Architecture (Real SQL/Prisma aggregation queries & date-range filters) (Dep: `P10-T16`, `P12-T10`)
- **P13-T02:** Admin Sales Analytics (Dep: `P13-T01`)
- **P13-T03:** Revenue Analytics (GMV, commission, GST, refunds) (Dep: `P13-T02`)
- **P13-T04:** Seller Performance Reports (Dep: `P13-T01`)
- **P13-T05:** Customer Analytics (Retention, cohorts, AOV) (Dep: `P13-T01`)
- **P13-T06:** Delivery Analytics (SLA, trip time, acceptance rate) (Dep: `P13-T01`)
- **P13-T07:** Warehouse Analytics (Pick/pack time, fill rate) (Dep: `P13-T01`)
- **P13-T08:** Inventory Analytics (Turnover, dead/expiring value) (Dep: `P13-T01`)
- **P13-T09:** Payment Analytics (Method split, failure/refund rates) (Dep: `P13-T01`)
- **P13-T10:** Report Export (CSV download endpoints across portals) (Dep: `P13-T02`..`P13-T09`)

### Phase 14 — Complete System Integration (`P14-T01` .. `P14-T10`)
- **P14-T01:** Customer and Backend Integration (Verify zero mock/demo fallbacks on critical flows) (Dep: `P4-T16`, `P9-T16`, `P10-T14`, `P11-T08`)
- **P14-T02:** Seller and Backend Integration (Dep: `P5-T15`, `P10-T16`)
- **P14-T03:** Admin and Backend Integration (Dep: `P6-T22`, `P13-T10`)
- **P14-T04:** Warehouse and Backend Integration (Dep: `P7-T15`, `P11-T06`)
- **P14-T05:** Delivery and Backend Integration (Dep: `P8-T14`, `P11-T05`)
- **P14-T06:** Support and Backend Integration (Dep: `P12-T10`, `P11-T07`)
- **P14-T07:** Complete Order Journey Integration (Multi-portal end-to-end linkage) (Dep: `P14-T01`..`P14-T06`)
- **P14-T08:** Payment Integration Verification (Razorpay sandbox + webhooks + COD + refunds) (Dep: `P14-T07`)
- **P14-T09:** Inventory Integration Verification (Concurrent reservation + deduction + restock) (Dep: `P14-T07`)
- **P14-T10:** Notification Integration Verification (In-app + email/SMS adapter dispatch) (Dep: `P14-T07`)

### Phase 15 — Quality Assurance (`P15-T01` .. `P15-T16`)
- **P15-T01:** Unit Testing (Dep: `P14-T10`)
- **P15-T02:** API Integration Testing (Dep: `P15-T01`)
- **P15-T03:** Database Testing (Constraints, transactions, concurrency locks) (Dep: `P15-T02`)
- **P15-T04:** Customer End-to-End Testing (Playwright full shopping & checkout) (Dep: `P15-T03`)
- **P15-T05:** Seller Workflow Testing (Dep: `P15-T03`)
- **P15-T06:** Admin Permission Testing (RBAC negative & positive tests) (Dep: `P15-T03`)
- **P15-T07:** Warehouse Workflow Testing (Dep: `P15-T03`)
- **P15-T08:** Delivery Workflow Testing (Dep: `P15-T03`)
- **P15-T09:** Support Workflow Testing (Dep: `P15-T03`)
- **P15-T10:** Payment Testing (Success, failure, replay, signature, webhook, refund) (Dep: `P15-T03`)
- **P15-T11:** Security Testing (Auth, IDOR, CSRF, rate limit, upload validation, leakage) (Dep: `P15-T06`, `P15-T10`)
- **P15-T12:** Responsive Testing (Desktop, Laptop, Tablet, Mobile viewports) (Dep: `P15-T04`..`P15-T09`)
- **P15-T13:** Performance Testing (Query plans, bundle checks, API latencies) (Dep: `P15-T12`)
- **P15-T14:** Accessibility Testing (Keyboard nav, ARIA, contrast checks) (Dep: `P15-T12`)
- **P15-T15:** Regression Testing (Full suite including complete Customer->Warehouse->Rider OTP->Invoice E2E) (Dep: `P15-T11`..`P15-T14`)
- **P15-T16:** Bug Fixing & Final QA Signoff (Dep: `P15-T15`)

### Phase 16 — Final Deployment (`P16-T01` .. `P16-T13`)
- **P16-T01:** Production Configuration (`next.config`, Dockerfile, standalone build) (Dep: `P15-T16`)
- **P16-T02:** Environment Variable Setup (Prod secrets checklist & validation) (Dep: `P16-T01`)
- **P16-T03:** Production Database Migration (`prisma migrate deploy` verification) (Dep: `P16-T02`)
- **P16-T04:** Storage Configuration (S3/Cloudinary prod guide) (Dep: `P16-T02`)
- **P16-T05:** Payment Production Configuration (Razorpay live switch & webhook guide) (Dep: `P16-T02`)
- **P16-T06:** Hosting Configuration (Docker Compose / Cloud Run / Vercel + RDS instructions) (Dep: `P16-T01`)
- **P16-T07:** Domain Setup Instructions (DNS & multi-portal routing) (Dep: `P16-T06`)
- **P16-T08:** SSL and Security Configuration (TLS, HSTS, CSP headers) (Dep: `P16-T07`)
- **P16-T09:** Production Deployment Verification (Local production build/start verification + external prod checklist) (Dep: `P16-T03`, `P16-T08`)
- **P16-T10:** Monitoring Configuration (Health endpoints, structured logging, Sentry hooks) (Dep: `P16-T09`)
- **P16-T11:** Backup Strategy (Automated PG dump / PITR policy) (Dep: `P16-T09`)
- **P16-T12:** Recovery Strategy (RPO/RTO runbooks & restore drill) (Dep: `P16-T11`)
- **P16-T13:** Final Documentation (Complete audit & doc synchronization) (Dep: `P16-T12`)
