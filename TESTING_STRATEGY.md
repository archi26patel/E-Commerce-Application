# QUICKORA — Testing Strategy & QA Framework

**Document ID:** TEST-QUICKORA-001  
**Version:** 2.0.0  
**Status:** Phase 16 Finalized & Executed  

---

## 1. Automated Verification Suites (`15` Vitest Files / `33` Tests + `5` Playwright Chromium E2E Specs)
1. **Unit Tests (`tests/unit/`, Vitest):**
   - `auth-crypto.test.ts`: bcrypt password hashing, AES-256-GCM field encryption/decryption, OTP PEPPER hashing.
   - `utils.test.ts`: INR currency formatting, Haversine distance, Indian CGST/SGST/IGST calculations, pagination helpers.
   - `components.test.tsx`: ProductCard, UI primitives.
2. **PostgreSQL Integration Tests (`tests/integration/`, Vitest + Serialized PostgreSQL 17):**
   - `auth-rbac.test.ts`, `storefront.test.ts`, `seller.test.ts`, `admin.test.ts`, `warehouse.test.ts`, `delivery.test.ts`, `orders.test.ts`, `payments.test.ts`, `realtime.test.ts`, `support.test.ts`, `analytics.test.ts`, `e2e-workflow.test.ts`.
   - Validates `SELECT ... FOR UPDATE` oversell prevention, partial unique active rider assignment constraints, `pg_advisory_xact_lock` sequential GST invoice/ticket generation, internal-note privacy stripping, and Razorpay HMAC timing-safe checks.
3. **Browser End-to-End Suites (`tests/e2e/`, Playwright Chromium via `scripts/run-e2e.mjs`):**
   - `health.spec.ts`, `auth.spec.ts`, `storefront.spec.ts`, `full-lifecycle.spec.ts` (Customer Checkout -> Warehouse Pick/Pack/Dispatch -> Delivery Partner OTP Handover -> `DELIVERED`), and `responsive-a11y.spec.ts` (`1440px`, `768px`, `390px` across all portal entrypoints).

## 2. Verification Gates Executed
- `npx tsc --noEmit`
- `npm run lint`
- `npm run test:all`
- `npm run build`
- `npm run test:e2e`
