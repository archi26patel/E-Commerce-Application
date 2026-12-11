# QUICKORA — Deployment, Monitoring, Backup & Recovery Strategy

**Document ID:** DEPLOY-QUICKORA-001  
**Version:** 2.0.0 (Phase 16 Production Architecture)  
**Status:** Deployment Artifacts & Runbooks Prepared (Live cloud deployment awaits external environment credentials)  

---

## 1. Production Architecture & Container Artifacts

- **Next.js Standalone Build (`next.config.ts`):** Built with `output: 'standalone'`, `poweredByHeader: false`, and strict HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- **Docker Container (`Dockerfile` & `.dockerignore`):** Multi-stage Node 22 Alpine image compiling Prisma Client + Next.js bundle, running under unprivileged user `nextjs:nodejs` on port `3000` with `/api/health` Docker `HEALTHCHECK`.
- **Orchestration (`docker-compose.yml`):** Starts PostgreSQL 17 Alpine (`quickora_pgdata` volume) + QUICKORA Next.js server with health dependency gating.

---

## 2. Mandatory Environment Variables (`ENVIRONMENT_SETUP.md` / `.env.example`)

| Variable | Sensitivity | Requirement |
|---|---|---|
| `DATABASE_URL` | Secret | Managed PostgreSQL 16/17 SSL URL (`?sslmode=require`) |
| `SESSION_SECRET` | Secret | Random >= 32-char string (`openssl rand -hex 32`) |
| `ENCRYPTION_KEY` | Secret | Random >= 32-char AES-256 key (`openssl rand -hex 32`) |
| `OTP_PEPPER` | Secret | Random >= 16-char secret (`openssl rand -hex 24`) |
| `OTP_DEV_ECHO` | Config | Must be `"false"` in production |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Secret | Live Razorpay Merchant credentials (`rzp_live_*`) |
| `RAZORPAY_WEBHOOK_SECRET` | Secret | Webhook signing secret verified in `/api/payments/webhook` |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public | Public Checkout Key ID matching `RAZORPAY_KEY_ID` |
| `APP_URL` | Config | Canonical HTTPS domain (e.g. `https://shop.quickora.in`) |

---

## 3. Production Migration & Cutover Runbook

1. Set production environment variables (ensure `NODE_ENV=production`, `OTP_DEV_ECHO=false`).
2. Execute pending migrations against production PostgreSQL:
   ```bash
   npx prisma migrate deploy
   ```
3. Seed only system RBAC roles, permissions, and baseline GST/settings (**disable demo users**):
   ```bash
   SEED_DEMO_USERS=false npx prisma db seed
   ```
4. Build and launch standalone container:
   ```bash
   docker compose build --no-cache
   docker compose up -d
   ```
5. Probe `/api/health`: confirm `200 OK` with `"database": "connected"` and live integration readiness statuses.

---

## 4. SSL, Reverse Proxy & Security Hardening

Terminate TLS 1.3 at Cloudflare / AWS ALB / Nginx in front of port `3000`:

```nginx
server {
    listen 443 ssl http2;
    server_name shop.quickora.in;

    ssl_certificate /etc/letsencrypt/live/shop.quickora.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/shop.quickora.in/privkey.pem;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_buffering off; # Required for SSE /api/realtime/stream
    }
}
```

---

## 5. Monitoring, Observability & Alerting

- **Liveness/Readiness Probe:** Poll `GET /api/health` every 30s (`database: "connected"` HTTP 200).
- **Structured Logging:** Application logs JSON timestamps, severity, event keys, and masked metadata via `src/lib/logger.ts` — route stdout to CloudWatch / Datadog / Grafana Loki.
- **Audit & Webhook Monitoring:** Alert on any increase in `payment_webhook_events` un-processed events, `slaBreached` support tickets, or `auth` 429 rate-limit spikes.

---

## 6. Backup & Disaster Recovery Strategy

- **Target Objectives:** `RPO <= 5 minutes` (continuous WAL archiving via managed PostgreSQL + hourly/daily snapshots); `RTO <= 30 minutes`.
- **Automated Logical Snapshot:**
  ```bash
  DATABASE_URL="postgresql://..." node scripts/backup-db.mjs
  ```
- **Disaster Recovery Procedure:**
  1. Provision clean PostgreSQL 17 target database.
  2. Restore latest verified `.dump` snapshot:
     ```bash
     pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" backups/quickora-backup-YYYY.dump
     ```
  3. Apply any newer SQL migrations with `npx prisma migrate deploy`.
  4. Verify `/api/health` returns `200 OK` and verify recent order & financial ledger counts.
  5. Reconcile any mid-flight Razorpay webhooks using Razorpay Payment Dashboard replay.
