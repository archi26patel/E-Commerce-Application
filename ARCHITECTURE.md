# QUICKORA — System Architecture Specification

**Document ID:** ARCH-QUICKORA-001  
**Version:** 1.0.0  
**Status:** Phase 0 Approved Architecture Baseline  

---

## 1. Architectural Pattern & Principles

QUICKORA uses a **Modular Monolith Architecture** built on **Next.js App Router (TypeScript strict mode)** with strict domain isolation inside `src/modules/<domain>/`.

### Why Modular Monolith (with Clean Extraction Boundaries)?
- **Single Deployable Integrity:** Zero network serialization overhead between Checkout, Inventory Reservation, Order Splitting, GST Calculation, and Commission Ledger inside a single ACID PostgreSQL transaction (`prisma.$transaction`).
- **Strict Layering:**
  1. **Presentation Layer (`src/app/*`, `src/components/*`):** React Server Components for SEO/initial data + Client Components using TanStack Query & Zustand. Zero business rules or raw SQL/Prisma inside UI components.
  2. **Transport / Route Layer (`src/app/api/*`):** Thin HTTP adapters responsible solely for: parsing request, checking session/auth, invoking `authorize(session, permission)`, validating body/query with Zod, calling the Domain Service, and formatting standardized JSON responses.
  3. **Domain Service Layer (`src/modules/<domain>/*.service.ts`):** Pure TypeScript business logic, state machines (`OrderLifecycleService`), concurrency-safe transactions, and domain error throwing (`AppError`).
  4. **Data Access Layer (`src/lib/prisma.ts`, `src/modules/<domain>/*.repository.ts`):** Prisma ORM queries and raw SQL (`$queryRaw`) strictly where PostgreSQL `FOR UPDATE` locks or Haversine/PostGIS geo queries are required.
  5. **Integration Adapters (`src/services/integrations/*`):** Pluggable providers behind interfaces (`PaymentGatewayAdapter`, `StorageAdapter`, `MapsAdapter`, `SmsAdapter`, `EmailAdapter`, `RealtimeAdapter`) enabling sandbox/local dev fallbacks and clean production swapping.
- **Future Extraction Path:** If transaction volume requires splitting out high-throughput workers (e.g., WebSocket server or Settlement batch jobs) into a dedicated **NestJS** microservice, `src/modules/*` services are already decoupled from Next.js HTTP primitives (`NextRequest`/`NextResponse`) and can be mounted inside NestJS modules without rewriting domain logic.

---

## 2. Frontend Architecture

```
src/app/
├── (public)/          # Storefront, Location, Search, Categories, PDP, Legal
├── (customer)/        # Protected Customer Account (/account/*, /checkout, /wishlist)
├── auth/              # Customer Login, Register, OTP, Password Recovery
├── seller/            # Seller Dashboard Portal (/seller/*)
├── admin/             # Super Admin Portal (/admin/*)
├── warehouse/         # Dark Store / Warehouse Portal (/warehouse/*)
├── delivery/          # Delivery Partner Portal (/delivery/*)
└── support/           # Customer Support Portal (/support/*)
```

### State Management Strategy
- **Server State (TanStack Query):** Catalog, cart sync, orders, inventory, tickets, analytics, pagination, background refetching.
- **Client / Ephemeral UI State (Zustand):** Selected delivery location (`lat`, `lng`, `pincode`, `label`, `serviceableWarehouseIds` persisted in cookie + localStorage), Cart Drawer open/close, active filter panel, theme (`light`/`dark`), sidebar collapsed state.
- **Form State:** React Hook Form + `@hookform/resolvers/zod` sharing exact Zod schemas from `src/schemas/*` with backend APIs.

---

## 3. Backend & Module Architecture

### 27 Domain Modules (`src/modules/`)
1. `auth` — Registration, Login, Logout, OTP, Password Reset, Session management
2. `users` — User profiles, status controls
3. `rbac` — Roles, Permissions, Role-Permission cache/resolver, `authorize()` guard
4. `customers` — Addresses, Wishlist, Customer dashboard metrics
5. `sellers` — Seller onboarding, Business profile, KYC docs, Bank info, Warehouse links
6. `products` — Products, Variants, Attributes, Images, Approval workflow
7. `categories` — Category tree, HSN/GST/Commission defaults
8. `brands` — Brand CRUD & verification
9. `inventory` — Stock buckets, FEFO batches, Inward/Outward/Transfer/Adjustments, Movements, Reservations
10. `warehouses` — Dark store geo profiles, Operating hours, Bins, Staff mapping
11. `location` — Haversine serviceability resolution, Dynamic ETA engine, Geocoding adapter
12. `cart` — Persistent cart, Guest-to-user merge, Price & Stock hydration
13. `coupons` — Promo rules, Validation, Usage tracking
14. `checkout` — Address/Serviceability checks, Split preview, Server pricing, Idempotent initiation
15. `orders` — Parent & Child orders, `OrderLifecycleService` 21-state machine, Cancels, Returns, Replacements
16. `payments` — Razorpay order create, HMAC signature verify, Webhook deduplication, COD, Reconciliation
17. `refunds` — Refund eligibility, Approval, Razorpay refund execution, Restock triggers
18. `delivery` — Partner KYC, Shifts, Assignment Engine, Pickup, OTP delivery verify, GPS tracking, Earnings
19. `commissions` — Rule evaluation (Seller+Cat > Seller > Cat > Global), Ledger accrual
20. `settlements` — Settlement batches, Payout disbursements, Double-entry `financial_ledger`
21. `invoices` — Sequential FY GST invoice generation (CGST/SGST/IGST), Downloadable HTML/PDF
22. `notifications` — Multi-channel dispatch (In-App, Email, SMS, Push), Preferences, Templates
23. `support` — Tickets, Assignment, Live messages, Internal notes, Escalations
24. `reviews` — Verified purchase verification, Rating aggregation, Moderation
25. `analytics` — SQL/Prisma KPI aggregations, Time-series revenue, CSV export
26. `audit` — Append-only `audit_logs` writer & filtered query viewer
27. `settings` — Platform configuration key-value store & Homepage CMS banners

### Dependency Rule (Zero Circular Imports)
- **Foundational:** `audit`, `settings`, `notifications`, `rbac`, `auth`, `users`
- **Catalog & Geo:** `categories`, `brands`, `location`, `warehouses`, `sellers` -> `products` -> `inventory`
- **Commerce Core:** `cart`, `coupons` -> `checkout` -> `orders`, `payments`, `invoices`
- **Post-Order & Ops:** `delivery`, `refunds`, `commissions` -> `settlements`
- **Cross-Cutting:** `support`, `reviews`, `analytics`
Cross-module calls go strictly downward or emit domain events via `src/lib/events.ts`.

---

## 4. Database Architecture

- **Engine:** PostgreSQL 16+
- **ORM:** Prisma ORM with versioned SQL migrations (`prisma/migrations/`).
- **Primary Keys:** UUIDv4 (`@id @default(uuid())`) across all tables to prevent enumeration attacks and support distributed ID generation.
- **Monetary Precision:** `Decimal(12, 2)` for currency amounts; `Decimal(5, 2)` for tax/commission percentages; `Decimal(10, 7)` for latitude/longitude coordinates.
- **Concurrency & Constraints:**
  - `SELECT ... FOR UPDATE` on `warehouse_inventory` in sorted `id` order during reservation/deduction.
  - SQL `CHECK` constraints ensuring `total_quantity >= 0`, `available_quantity >= 0`, `reserved_quantity >= 0`, `damaged_quantity >= 0`, `expired_quantity >= 0`.
  - Partial unique index on `delivery_assignments(fulfillment_order_id) WHERE status IN ('OFFERED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY')` preventing duplicate active rider assignments.
  - Unique constraints on `payment_webhook_events(gateway, event_id)` and `orders(idempotency_key)`.

---

## 5. Authentication & Authorization Architecture

1. **Password Security:** `argon2id` (memory-hard, salt-per-password) via Node `argon2` or `@node-rs/argon2` (with safe fallback/verification check in Phase 1). Passwords require minimum 8 chars with complexity validation via Zod.
2. **Session Management:**
   - Login issues a cryptographically random 32-byte opaque session token.
   - Only its `SHA-256` hash is stored in PostgreSQL `sessions` (`token_hash`, `user_id`, `expires_at`, `revoked_at`, `ip_address`, `user_agent`).
   - Raw token is set in HTTP-only, `SameSite=Lax`, `Path=/`, `Secure` (production) cookie `quickora_session`.
   - Allows immediate server-side revocation on logout, password reset, or admin user suspension.
3. **RBAC Enforcement:**
   - Middleware (`src/middleware.ts`) handles coarse portal-cookie presence & login redirects.
   - Server Components and API Route Handlers call `requireAuth()` and `requirePermission('order.update')` which query live session + active user status + role permissions from DB (with short-lived request-scoped memoization).
   - Resource ownership checks (`assertSellerOwnsProduct`, `assertCustomerOwnsOrder`, `assertWarehouseAccess`) prevent IDOR vulnerabilities.

---

## 6. Real-Time & Integration Architecture

```mermaid
flowchart TB
    Browser[6 Frontend Portals]
    Next[Next.js App Router + API Routes]
    WS[Realtime Event Bus / WebSocket + SSE]
    PG[(PostgreSQL)]
    RZP[Razorpay API & Webhooks]
    Maps[Google Maps / Geospatial]
    Store[Cloudinary / S3 / Local Storage]
    Notify[SMS / Email / Push Adapters]

    Browser <--> Next
    Browser <--> WS
    Next --> PG
    Next --> RZP
    RZP -->|Signed Webhook| Next
    Next --> Maps
    Next --> Store
    Next --> Notify
    Next -->|Publish Authorized Events| WS
```

### Real-Time Channel Security
- Channels scoped by ownership/role:
  - `order:<orderId>` -> authorized Customer owner, assigned Warehouse staff, assigned Rider, Support/Admin.
  - `warehouse:<warehouseId>` -> assigned Warehouse Manager/Staff, Admin.
  - `delivery:<partnerId>` -> owning Delivery Partner, Admin.
  - `support:<ticketId>` -> Customer ticket owner, Support Agents, Admin.
- Client authenticates WebSocket/SSE stream using HTTP-only session cookie handshake; unauthorized subscriptions are rejected immediately.
- Critical state is always persisted to PostgreSQL before emitting real-time events; clients reconcile missed events on reconnect by fetching `/api/...` snapshot timestamps.

---

## 7. Deployment Architecture

- **Runtime:** Containerized Node.js (Next.js standalone output) + optional standalone WebSocket worker process behind Reverse Proxy (Nginx / Cloud Load Balancer / Vercel + Managed Worker).
- **Database:** Managed PostgreSQL with PgBouncer connection pooling, automated daily snapshots + Point-In-Time Recovery (PITR).
- **Storage:** S3 / Cloudinary CDN with private signed URLs for Seller/Rider KYC documents and public CDN URLs for product catalog images.
- **Observability:** Structured JSON logs (`pino`), correlation request IDs, `/api/health` readiness/liveness probe, Sentry/OpenTelemetry hooks.
