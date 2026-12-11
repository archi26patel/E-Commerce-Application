# QUICKORA — Local Environment Setup Guide

**Document ID:** ENV-QUICKORA-001  
**Version:** 2.0.0  

---

## 1. Prerequisites
- **Node.js:** `v20+` / `v22+` / `v26.14.0`.
- **PostgreSQL:** PostgreSQL 17.12 (automatically managed locally via `scripts/pg-local.mjs`, or via `docker-compose.yml` / external managed PostgreSQL).
- **Playwright Chromium:** Installed in `.playwright/` for headless multi-portal E2E tests.

## 2. Bootstrap & Verification Commands
1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and secrets.
2. Run `npm install`.
3. Run `npm run db:migrate` to execute all Prisma migrations cleanly against local PostgreSQL.
4. Run `npm run db:seed` to populate 8 RBAC roles, 25+ permissions, 3 dark stores, sellers, catalog SKUs, riders, support ticket `TKT-2026-000001`, and sample delivered order `QK-2026-100001`.
5. Run `npm run dev` to launch QUICKORA at `http://localhost:3000`.
6. Run Verification Suites:
   - `npm run lint` & `npx tsc --noEmit` & `npm run format:check`
   - `npm run test:all` (15 Vitest unit + PostgreSQL integration suites)
   - `npm run build` (Next.js standalone production bundle)
   - `npm run test:e2e` (5 Playwright Chromium E2E suites including full cross-portal OTP order lifecycle)
