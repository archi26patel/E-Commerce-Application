# QUICKORA — Session Recovery & Final Handoff Instructions

**Project Name:** QUICKORA (Enterprise Multi-Vendor Quick Commerce Marketplace)  
**Architecture Summary:** Next.js 15 App Router (TypeScript strict mode, standalone Docker build) with PostgreSQL 17.12 + Prisma 6.19.3 ORM (9 migrations), modular domain services under `src/modules/`, Tailwind CSS + Radix/UI primitives across all 6 portals (`/`, `/seller`, `/admin`, `/warehouse`, `/delivery`, `/support`), HTTP-only DB-backed sessions + RBAC, Razorpay timing-safe HMAC verification, GST invoicing, hierarchical commissions, SSE real-time streams, and persisted support/notification workflows.  
**Current Development Phase:** Phase 0–15 Complete; Phase 16 Configuration, Containers, Backups, Security Hardening & Documentation Finalized (Live external cloud deployment `P16-T09` documented as pending target infrastructure credentials).  
**Last Completed Task:** `P16-T13` (Final Documentation & Verification Gate)  
**Outstanding External Dependency (`P16-T09`):** Target cloud host provisioning & production Razorpay / Storage / SMTP / SMS credentials (`DEPLOYMENT.md`).

## Important File Locations
- Database & Seed: `prisma/schema.prisma`, `prisma/migrations/*`, `prisma/seed.ts`
- Services: `src/modules/{auth,rbac,customers,sellers,catalog,warehouses,cart,orders,payments,finance,delivery,support,notifications,analytics,audit}`
- Containers & Scripts: `Dockerfile`, `docker-compose.yml`, `next.config.ts`, `scripts/{pg-local.mjs,run-e2e.mjs,backup-db.mjs}`
- Verification Suites: `tests/unit/*`, `tests/integration/*` (12 DB integration + 3 unit files), `tests/e2e/*` (5 Playwright Chromium specs)

## Verification & Cutover Commands
```bash
npm run lint
npx tsc --noEmit
npm run test:all
npm run build
npm run test:e2e
```
Production Deployment Cutover (`DEPLOYMENT.md`):
```bash
npx prisma migrate deploy
SEED_DEMO_USERS=false npx prisma db seed
docker compose build --no-cache
docker compose up -d
```
