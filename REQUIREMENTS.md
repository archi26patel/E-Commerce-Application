# QUICKORA — Enterprise Quick Commerce Platform Requirements Specification

**Document ID:** REQ-QUICKORA-001  
**Version:** 1.0.0  
**Status:** Active Baseline (Phase 0 / P0-T01)  
**Brand Identity:** QUICKORA (Original Brand — Multi-Vendor Quick Commerce Marketplace)  
**Primary Market:** India | **Currency:** INR (`₹`) | **Tax Regime:** Indian GST (CGST, SGST, IGST) | **Primary Payment Gateway:** Razorpay  

---

## 1. Executive Summary & Vision

**QUICKORA** is an enterprise-grade, multi-vendor, multi-warehouse Quick Commerce marketplace engineered for rapid hyperlocal fulfillment (10–30 minute dark-store delivery windows) across Indian urban and semi-urban pin codes. Unlike single-vendor quick-commerce apps, QUICKORA connects multiple independent verified sellers and dark stores/warehouses to customers via location-aware inventory routing, transactional order splitting, live delivery partner orchestration, GST-compliant invoicing, and auditable financial settlements.

### 1.1 Business Objectives
1. **Hyperlocal Availability & Speed:** Show only products genuinely available in serviceable dark stores/warehouses matching the customer's exact delivery coordinates/pin code, with accurate dynamic ETAs.
2. **Multi-Vendor & Multi-Warehouse Scale:** Support multiple sellers supplying products stocked across one or more warehouses/dark stores, with clean parent-order and warehouse-scoped child-order splitting.
3. **Zero-Trust Financial & Inventory Integrity:** Prevent negative stock via row-level database locks/transactions, verify all Razorpay payments & webhooks server-side, compute GST/commissions/settlements strictly on the backend, and enforce idempotency across financial mutations.
4. **End-to-End Operational Visibility:** Provide six interconnected, role-protected portals for Customers, Sellers, Super Admins, Warehouse Staff, Delivery Partners, and Customer Support Agents.

---

## 2. Scope & Six Application Interfaces

| # | Interface | Route Prefix | Primary Users | Core Purpose |
|---|---|---|---|---|
| 1 | **Customer / Buyer Website** | `/` & `/(public)` & `/(customer)` | `CUSTOMER`, Public Guests | Hyperlocal discovery, search, cart, Razorpay/COD checkout, live tracking, returns, invoices, support |
| 2 | **Seller Dashboard** | `/seller/*` | `SELLER` | Onboarding, KYC submission, catalog, pricing, warehouse association, order fulfillment, commissions, payouts |
| 3 | **Super Admin Dashboard** | `/admin/*` | `SUPER_ADMIN`, `ADMIN` | Platform governance, KYC & product approvals, warehouses, commissions, GST config, settlements, RBAC, audit logs |
| 4 | **Delivery Partner Dashboard** | `/delivery/*` | `DELIVERY_PARTNER` | Onboarding/KYC, online/offline availability, assignment accept/reject, navigation, pickup, OTP delivery, earnings |
| 5 | **Warehouse / Dark Store Dashboard** | `/warehouse/*` | `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF` | Storage bins, stock inward/outward/transfers, batch/expiry/damage tracking, order picking, packing, dispatch handover |
| 6 | **Customer Support Dashboard** | `/support/*` | `CUSTOMER_SUPPORT` | Tickets, live customer communication, order inspection, cancellation/refund/replacement handling, escalations, SLAs |

---

## 3. Stakeholder Roles & Access Model

### 3.1 System Roles
1. **`SUPER_ADMIN`**: Unrestricted governance, role/permission management, system settings, GST/commission rules, financial approvals.
2. **`ADMIN`**: Operational governance delegated by Super Admin (KYC approvals, product approvals, category/brand/coupon management, support oversight).
3. **`SELLER`**: Business vendor managing own products, pricing, warehouse mappings, assigned child-orders, offers, and viewing own settlements/payouts.
4. **`WAREHOUSE_MANAGER`**: Dark store lead overseeing warehouse profile, bins, staff, inward/outward/transfer/adjustments, low-stock/expiry alerts, picking/packing oversight.
5. **`WAREHOUSE_STAFF`**: Operational picker/packer executing stock inward, cycle counts, order picking, barcode/SKU verification, packing, and handover to delivery partner.
6. **`DELIVERY_PARTNER`**: Rider/courier managing shift availability, accepting assignments, navigating pickup/drop, verifying customer delivery OTP, tracking earnings/incentives.
7. **`CUSTOMER_SUPPORT`**: Support agent triaging customer tickets, inspecting order/payment timelines, mediating cancellations/refunds/complaints, escalating issues.
8. **`CUSTOMER`**: Registered buyer (and guest browser pre-checkout) with mobile OTP verification, addresses, cart, wishlist, orders, reviews, and support tickets.

### 3.2 Granular RBAC Requirement
- Permissions follow `<domain>.<action>` naming (e.g., `product.create`, `product.update`, `product.delete`, `product.approve`, `order.view`, `order.update`, `inventory.view`, `inventory.update`, `seller.approve`, `seller.suspend`, `payment.view`, `refund.approve`, `warehouse.manage`, `delivery.assign`, `support.manage`, `report.view`, `role.manage`, `audit.view`, `settings.manage`).
- **Mandatory Server-Side Enforcement:** Every protected API endpoint and Server Action verifies both authenticated session validity and permission claims in the backend authorization service. Frontend guards only improve UX and are never treated as security boundaries.

---

## 4. Functional Requirements by Domain

### FR-01: Authentication, Session Security & Onboarding
- **FR-01.1:** Registration with email/mobile, full name, and strong password policy (hashed using Argon2id or bcrypt; never stored or returned in plaintext).
- **FR-01.2:** Mobile OTP verification (6-digit time-bound hashed OTP, max attempts, resend cooldown, rate limiting, IP/user throttling).
- **FR-01.3:** Secure HTTP-only, `SameSite=Lax` (or strict where appropriate), `Secure` (in HTTPS/prod) cookie-based sessions backed by revocable `sessions` records in PostgreSQL.
- **FR-01.4:** Password recovery & reset via verified OTP / signed time-limited reset token, invalidating active sessions on reset.
- **FR-01.5:** Multi-role login portals with unified identity foundation and portal-specific role validation & onboarding state checks (e.g., Seller KYC pending vs approved; Delivery Partner KYC pending vs active).

### FR-02: Location Serviceability & Multi-Warehouse Routing
- **FR-02.1:** Customer can select delivery address or detect/pick lat-lng coordinates & pin code via Location Selector before or during browsing.
- **FR-02.2:** Serviceability engine queries active warehouses/dark stores matching operating hours and Haversine/geospatial radius (`serviceable_radius_km` or polygon/pin code mapping).
- **FR-02.3:** Catalog queries filter SKUs strictly by `available_quantity > 0` across eligible serviceable warehouses for active, approved sellers.
- **FR-02.4:** Checkout blocks any cart item whose serviceable warehouse stock becomes insufficient or whose selected address falls outside delivery radius.

### FR-03: Multi-Vendor Catalog, Categories & Brands
- **FR-03.1:** Hierarchical categories (parent -> child -> leaf), category attributes, and category-level GST/HSN defaults & commission rates.
- **FR-03.2:** Brand directory with brand logos, verification status, and catalog filtering.
- **FR-03.3:** Products support variants (pack size, weight, flavor, SKU, barcode/EAN, MRP, selling price, HSN code, GST slab, shelf-life/perishability flag, multi-image gallery).
- **FR-03.4:** Seller-submitted products enter approval workflow (`DRAFT` -> `PENDING_APPROVAL` -> `APPROVED` / `REJECTED`) before customer visibility unless seller is pre-trusted per admin policy.

### FR-04: Inventory & Warehouse / Dark Store Operations
- **FR-04.1:** Separate tracked inventory buckets per `(warehouse_id, product_variant_id, seller_id)`: `total_quantity`, `available_quantity`, `reserved_quantity`, `damaged_quantity`, `expired_quantity`.
- **FR-04.2:** Database check constraints enforce `>= 0` on all inventory buckets and `total = available + reserved + damaged + expired` (or explicit auditable reconciliation rule).
- **FR-04.3:** Every stock change writes an immutable `inventory_movements` entry (`INWARD`, `OUTWARD`, `RESERVE`, `RELEASE`, `DEDUCT`, `TRANSFER_OUT`, `TRANSFER_IN`, `DAMAGED`, `EXPIRED`, `ADJUSTMENT`).
- **FR-04.4:** Batch & expiry date tracking (`stock_batches`) with FEFO (First-Expired, First-Out) visibility and expiry/low-stock automated alert thresholds.
- **FR-04.5:** Warehouse picking and packing workflows: incoming order queue -> assign picker -> item pick verification (SKU/barcode scan support) -> pack confirmation -> `READY_FOR_PICKUP`.

### FR-05: Cart, Coupons, Checkout & Order Lifecycle
- **FR-05.1:** Persistent database-backed cart supporting guest-to-user merge on login, add/increment/decrement/remove, real-time stock checks, and multi-warehouse grouping preview.
- **FR-05.2:** Coupon engine supporting percentage, flat discount, free delivery, min cart value, max discount cap, per-user usage limit, total usage limit, validity window, and category/seller applicability.
- **FR-05.3:** Checkout computes item totals, discounts, delivery fee, handling fee, and GST breakdown (CGST + SGST for intra-state; IGST for inter-state) strictly on the server.
- **FR-05.4:** Order splitting: When items in a single checkout originate from different warehouses or sellers, create one **Parent Order** (`orders`) for customer payment/summary and linked **Child Orders / Fulfillment Orders** (`order_fulfillments` or self-referencing `parent_order_id`) per warehouse/seller so each dark store & delivery assignment runs independently.
- **FR-05.5:** Centralized Order State Machine supporting valid transitions across all 21 lifecycle states:
  `CART`, `PENDING_PAYMENT`, `PAYMENT_FAILED`, `PLACED`, `CONFIRMED`, `PROCESSING`, `PICKING`, `PACKED`, `READY_FOR_PICKUP`, `ASSIGNED_TO_DELIVERY`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLATION_REQUESTED`, `CANCELLED`, `RETURN_REQUESTED`, `RETURNED`, `REFUND_PENDING`, `REFUNDED`, `REPLACEMENT_REQUESTED`, `REPLACED`.
- **FR-05.6:** Idempotency keys (`idempotency_key`) required on order creation, payment order creation, payment verification, and refund issuance.

### FR-06: Payments, GST Invoicing, Commissions & Settlements
- **FR-06.1:** Razorpay integration (Sandbox/Test mode by default) supporting UPI, Credit/Debit Cards, Net Banking, Wallets, plus Cash on Delivery (COD) with configurable COD limits/eligibility.
- **FR-06.2:** Server-side Razorpay Order creation -> frontend checkout modal -> server-side HMAC-SHA256 payment signature verification (`razorpay_order_id|razorpay_payment_id` with secret) + Razorpay webhook signature verification (`X-Razorpay-Signature`) with duplicate `event_id` deduplication (`payment_webhook_events`).
- **FR-06.3:** Automated Tax Invoice generation upon order confirmation/delivery with sequential FY-aware invoice numbers, Seller GSTIN, Customer billing/shipping state, HSN/SAC, taxable value, CGST/SGST/IGST, and printable/downloadable PDF/HTML invoice view.
- **FR-06.4:** Configurable commission engine (platform default %, category %, seller-specific %, fixed fee) calculating platform fee, GST on commission (TCS/TDS/commission GST fields where configured), and net seller payable recorded in `seller_commissions`, `seller_settlements`, `seller_payouts`, and `financial_ledger`.
- **FR-06.5:** Full and partial refunds via Razorpay Refunds API + ledger reversal + inventory release/restock logic.

### FR-07: Delivery Orchestration & Real-Time Updates
- **FR-07.1:** Delivery Partner onboarding with driving license, vehicle RC, Aadhaar/PAN verification documents, and vehicle details.
- **FR-07.2:** Assignment engine matches `READY_FOR_PICKUP` orders to online, KYC-approved, non-busy delivery partners nearest to the warehouse; prevents duplicate active assignment via DB unique partial index/transactional lock.
- **FR-07.3:** Pickup confirmation at warehouse and 4/6-digit Delivery OTP verification at customer doorstep (server-validated OTP stored hashed/encrypted, never blindly trusted from client).
- **FR-07.4:** Real-time updates via WebSocket/SSE channel for order status transitions, delivery partner live coordinates, warehouse incoming order alerts, low-stock alerts, and support live chat — with room/channel authorization checks and polling fallback on reconnection.

### FR-08: Customer Support, Reviews, Notifications & Analytics
- **FR-08.1:** Customer Support ticketing system linked to orders/users with SLA priority, assignment, internal notes, live customer messages, escalations, and direct refund/cancellation triage actions.
- **FR-08.2:** Verified-purchase product ratings & reviews with moderation capability.
- **FR-08.3:** Multi-channel notification dispatch abstraction (In-App real-time + Email + SMS/OTP + Push) with persisted notification log & user preferences.
- **FR-08.4:** Database-driven analytics & CSV/JSON exportable reports across Admin, Seller, Warehouse, Delivery, and Support portals.

---

## 5. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Security** | Argon2id/bcrypt password hashing; HTTP-only session cookies; strict Zod validation on all inputs; Prisma parameterized queries; CSP/XSS/CSRF mitigation; rate limiting on auth/OTP/checkout; HMAC webhook verification; masked sensitive PII/KYC/bank fields; immutable audit logs for sensitive/admin actions. |
| **Data Integrity** | ACID transactions (`prisma.$transaction`) for stock reservation, order creation, payment verification, cancellation restock, and settlement ledger entries; optimistic/pessimistic concurrency control for inventory updates. |
| **Performance** | Indexed geospatial & catalog queries; server-side pagination on all tables/listings; minimal client bundles with App Router Server Components; debounced search suggestions; optimistic UI only backed by real API confirmations. |
| **Responsiveness & Accessibility** | Responsive across Desktop (>=1280px), Laptop (1024–1279px), Tablet (768–1023px), Mobile (<768px); WCAG 2.1 AA contrast, keyboard navigation, focus indicators, semantic ARIA labels. |
| **Maintainability & Testing** | Modular domain separation (`src/modules/*`); zero business logic in UI components; ESLint + Prettier + TypeScript strict mode (`tsc --noEmit`); Vitest unit/API/DB tests + Playwright E2E suite. |

---

## 6. External Integrations & Credential Strategy

| Integration | Purpose | Strategy / Fallback in Development | Required Env Variables |
|---|---|---|---|
| **PostgreSQL** | Primary relational database | Local PostgreSQL / Prisma Postgres; migrations via Prisma | `DATABASE_URL` |
| **Razorpay** | Online payments & refunds | Official Razorpay Node SDK in Test/Sandbox mode + explicit configuration check state if keys absent | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| **Cloudinary / S3** | Product images, KYC docs | Signed upload adapter supporting Cloudinary/S3 when configured + local secure dev storage adapter fallback | `STORAGE_PROVIDER`, `CLOUDINARY_*` / `AWS_S3_*` |
| **Google Maps** | Geocoding, distance, navigation | Google Maps JS/Directions API adapter when key provided + Haversine geospatial math & interactive OpenStreetMap/Leaflet or coordinate preview fallback | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_SERVER_KEY` |
| **SMS / OTP Provider** | Mobile OTP & delivery OTP | Pluggable SMS provider (MSG91/Twilio) + secure dev server console/sandbox OTP preview mode (clearly flagged non-prod) | `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID` |
| **Email Provider** | Transactional emails, invoices | Nodemailer/Resend SMTP adapter + dev mail logger fallback | `EMAIL_PROVIDER`, `SMTP_*` / `RESEND_API_KEY` |
| **WebSocket / Realtime** | Live tracking & alerts | Dedicated WebSocket server / Socket.IO or authenticated SSE + DB-backed polling sync fallback | `REALTIME_WS_URL`, `REALTIME_SECRET` |
