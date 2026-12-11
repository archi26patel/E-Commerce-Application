# QUICKORA — Enterprise Multi-Vendor Quick Commerce Platform

**QUICKORA** is an enterprise-grade, multi-vendor, multi-warehouse Quick Commerce marketplace built for India (INR `₹`, Indian GST, Razorpay) featuring six interconnected operational interfaces:
1. **Customer / Buyer Website** (`/`)
2. **Seller Dashboard** (`/seller`)
3. **Super Admin Dashboard** (`/admin`)
4. **Delivery Partner Dashboard** (`/delivery`)
5. **Warehouse / Dark Store Dashboard** (`/warehouse`)
6. **Customer Support Dashboard** (`/support`)

## Project Documentation Index
- [PROJECT_MASTER_PLAN.md](./PROJECT_MASTER_PLAN.md)
- [TASK_TRACKER.md](./TASK_TRACKER.md)
- [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md)
- [REQUIREMENTS.md](./REQUIREMENTS.md) & [FEATURE_SPECIFICATION.md](./FEATURE_SPECIFICATION.md)
- [USER_JOURNEYS.md](./USER_JOURNEYS.md) & [BUSINESS_WORKFLOWS.md](./BUSINESS_WORKFLOWS.md)
- [SITEMAP.md](./SITEMAP.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md) & [SECURITY.md](./SECURITY.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) & [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [TECH_STACK.md](./TECH_STACK.md)
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) & [WIREFRAME_SPECIFICATION.md](./WIREFRAME_SPECIFICATION.md)
- [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) & [DEPLOYMENT.md](./DEPLOYMENT.md)
- [INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md) & [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)
- [NEXT_SESSION_INSTRUCTIONS.md](./NEXT_SESSION_INSTRUCTIONS.md)

## Repository Folder Structure
```text
quickora/
├── docs/                  # Supplementary domain documentation
├── prisma/                # Prisma schema, migrations, and seed scripts
├── public/                # Static images, icons, and banners
├── scripts/               # Local PostgreSQL bootstrap, E2E runner & DB backup scripts
├── src/
│   ├── app/               # Next.js App Router (public, customer, seller, admin, warehouse, delivery, support, api)
│   ├── components/        # Reusable UI primitives (ui, shared, forms, layouts, storefront, seller, admin, warehouse, delivery, support, analytics)
│   ├── modules/           # Domain modules (auth, rbac, customers, sellers, catalog, warehouses, cart, orders, payments, finance, delivery, support, notifications, analytics, audit)
│   ├── services/          # External integration adapters (Razorpay)
│   ├── lib/               # Core infrastructure (prisma, env, crypto, logger, errors, realtime bus, api-client, api-response)
│   ├── hooks/             # Custom React hooks (useRealtimeChannel)
│   ├── stores/            # Zustand client stores (cart, location)
│   ├── schemas/           # Shared Zod validation schemas
│   ├── types/             # Shared TypeScript interfaces
│   ├── constants/         # Roles, order statuses, brand & currency constants
│   └── utils/             # Shared formatting & calculation helpers (INR, GST, distance, pagination)
├── tests/                 # 15 Vitest unit/integration suites + 5 Playwright Chromium E2E specs
├── Dockerfile             # Multi-stage standalone Node 22 production container
└── docker-compose.yml     # PostgreSQL 17 + QUICKORA standalone web composition
```

## Quick Start (Local Development & QA)
```bash
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Run verification gates:
```bash
npm run lint
npx tsc --noEmit
npm run test:all
npm run build
npm run test:e2e
```

Seeded Dev Accounts (Password for all: `Quickora@123`):
- Customer: `customer@quickora.in` (`9000000008`)
- Seller: `seller@quickora.in` (`9000000003`)
- Super Admin: `superadmin@quickora.in` (`9000000001`)
- Dark Store Manager: `wh.manager@quickora.in` (`9000000004`)
- Delivery Partner: `rider@quickora.in` (`9000000006`)
- Customer Support: `support@quickora.in` (`9000000007`)
