# QUICKORA — Technology Stack & Dependency Architecture

**Document ID:** TECH-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 0 / P0-T05  
**Target Runtime Observed:** Node.js `v26.14.0` (via `fnm`), npm `11.21.3`, Git `2.55.0`  

---

## 1. Core Stack Matrix

| Layer | Selected Technology | Rationale |
|---|---|---|
| **Meta-Framework** | **Next.js (App Router, TypeScript)** | Unified Server Components (SEO for storefront), API route handlers, middleware, and multi-portal routing in one modular TypeScript codebase. |
| **UI Library** | **React 19 + TypeScript (Strict Mode)** | Type-safe component composition, Server/Client boundary optimization. |
| **Styling & Design System** | **Tailwind CSS + shadcn/ui + Lucide React** | Rapid consistent design token application across all 6 portals with accessible Radix UI primitives (`shadcn/ui`). |
| **Forms & Validation** | **React Hook Form + Zod + `@hookform/resolvers`** | Shared schema validation across client forms and server API route handlers (`src/schemas/*`). |
| **Client State & Server Cache** | **TanStack Query v5 + Zustand v5** | TanStack Query for server data caching/invalidation/polling; Zustand for persisted location selector & cart drawer UI state. |
| **Database & ORM** | **PostgreSQL + Prisma ORM** | Strong relational integrity, migrations, transactions (`prisma.$transaction`), check constraints, and raw SQL locks (`FOR UPDATE`) when needed. |
| **Authentication & Crypto** | **HTTP-Only Sessions + Argon2id / bcryptjs + Node `crypto`** | Secure password hashing (`argon2` if native binary builds on Node 26/Win, otherwise `bcryptjs` cost >= 12 / Node `crypto.scrypt`), SHA-256 session tokens & OTPs, HMAC-SHA256 webhooks. |
| **Payments** | **Razorpay Official Node SDK (`razorpay`)** | Native support for Indian UPI, Cards, NetBanking, Wallets, Sandbox orders, signature verification, and refunds. |
| **Storage / Media** | **Adapter (`Cloudinary` / `AWS S3` / Local Secure Dev)** | Environment-driven signed upload & image optimization adapter. |
| **Maps & Geolocation** | **Google Maps API Adapter + Haversine Engine** | Geocoding & turn-by-turn links when API key present; exact Haversine radius serviceability math in PostgreSQL/TypeScript. |
| **Real-Time** | **Server-Sent Events (SSE) / WebSocket Adapter (`ws` / `socket.io`)** | Authenticated real-time order, delivery, warehouse & support updates with automatic reconnect & DB snapshot catch-up. |
| **Testing & Quality** | **Vitest + React Testing Library + Playwright + ESLint + Prettier** | Fast unit/API/DB integration tests (`vitest`), browser E2E (`playwright`), strict formatting & linting. |

---

## 2. Package Selection & Compatibility Notes

- **Node.js Compatibility:** Host environment runs Node.js `v26.14.0`. During Phase 1 (`P1-T01`, `P1-T02`, `P1-T06`, `P1-T10`), exact installed package versions from `package.json` will be locked and appended below in Section 3.
- **PostgreSQL Availability Note:** Local inspection showed `psql` and `docker` are not yet installed on default PATH. During `P1-T05`, we will verify local PostgreSQL availability / provision PostgreSQL (or Prisma Postgres / local PG installation) and verify live connectivity before advancing beyond Phase 1.
- **Password Hashing Strategy on Windows Node v26:** Prefer `bcryptjs` (pure JS, zero native C++ build friction across Windows/Node 26, cost factor 12) or `@node-rs/argon2` (if prebuilt N-API binary resolves cleanly). Final verified library will be recorded in `P1-T01`/`P3-T03`.

---

## 3. Verified Package Version Registry (Phase 1 Verified)

| Package | Target Baseline | Verified Installed Version | Purpose |
|---|---|---|---|
| `next` | `^15` | `15.5.29` (`^15.3.0`) | App Router & API framework |
| `react` / `react-dom` | `^19` | `^19.0.0` | UI runtime |
| `typescript` | `^5` | `5.9.3` (`^5.7.0`) | Static type safety (`strict: true`) |
| `tailwindcss` | `^3.4` | `^3.4.19` | Utility CSS & design tokens |
| `prisma` / `@prisma/client` | `^6` | `6.19.3` | ORM & migrations |
| `embedded-postgres` / `pg` | `^17` / `^8` | `17.12.0-beta.19` / `^8.23.1` | PostgreSQL 17.12 runtime & client |
| `zod` | `^3` | `^3.25.76` | Schema validation |
| `@tanstack/react-query` / `zustand` | `^5` | `^5.108.7` / `^5.1.0` | Server cache & client UI state |
| `react-hook-form` / `@hookform/resolvers` | `^7` / `^5` | `^7.93.0` / `^5.9.2` | Form management |
| `vitest` / `@testing-library/react` | `^3` / `^16` | `3.2.7` / `^16.3.3` | Unit & API/component tests |
| `@playwright/test` | `^1` | `1.65.2` | End-to-end Chromium tests |
| `eslint` / `prettier` | `^9` / `^3` | `^9.39.5` / `^3.10.2` | Linting & formatting |
