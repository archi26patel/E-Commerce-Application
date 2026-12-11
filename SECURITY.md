# QUICKORA — Enterprise Security Architecture & Controls

**Document ID:** SEC-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 0 / P0-T04  

---

## 1. Mandatory 20 Security Controls Mapping

| # | Security Control | Implementation Specification |
|---|---|---|
| 1 | **Secure Password Hashing** | `Argon2id` (preferred) / `bcrypt` (cost >= 12) via `src/lib/crypto/password.ts`. Never store plaintext or reversible hashes. |
| 2 | **HTTP-Only Secure Cookies** | Session token cookie `quickora_session` configured with `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `secure: process.env.NODE_ENV === 'production'`. |
| 3 | **Session Expiration & Revocation** | Sliding/fixed TTL stored in `sessions.expires_at`; explicit `revoked_at` set on logout, password reset, password change, and user suspension. |
| 4 | **Server-Side Authorization** | `requireSession()` + `requirePermission()` invoked in every protected API route and Server Action, plus ownership validation (`IDOR` prevention). |
| 5 | **Granular RBAC** | 8 system roles mapped via `role_permissions` & `user_roles`; super-admin permission edits recorded in `audit_logs`. |
| 6 | **Strict Input Validation** | Zod schemas validate body, query params, and path UUIDs before service execution; reject unknown fields where applicable. |
| 7 | **SQL Injection Prevention** | Prisma parameterized queries everywhere; any `$queryRaw` uses tagged template parameterization only (never `$queryRawUnsafe` with string concatenation). |
| 8 | **XSS Protection** | React automatic escaping, zero `dangerouslySetInnerHTML` on user input, strict Content-Security-Policy (CSP) headers in `next.config` / middleware. |
| 9 | **CSRF Protection** | `SameSite=Lax` cookies + Origin/Referer header verification on state-changing routes + JSON Content-Type enforcement. |
| 10 | **Rate Limiting** | Sliding-window rate limiter on `/api/auth/login`, `/api/auth/register`, `/api/auth/verify-otp`, `/api/auth/forgot-password`, and `/api/checkout`. |
| 11 | **OTP Abuse Protection** | OTPs hashed (`SHA-256` + server salt) in DB, 5-minute TTL, max 5 failed attempts (locks OTP), 60-second resend cooldown, max 5 OTP sends per 15 mins per phone/IP. |
| 12 | **Secure File Uploads** | Server-generated upload signatures/keys; KYC docs stored in private bucket/directory requiring authenticated admin/owner signed access — never publicly guessable URLs. |
| 13 | **File Type & Size Validation** | Validate MIME magic bytes & extension allowlist (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) and strict max sizes (2MB images, 5MB KYC PDFs). |
| 14 | **Environment Variable Protection** | Validated at startup via Zod `src/lib/env.ts`; secrets never prefixed with `NEXT_PUBLIC_`; `.env` gitignored. |
| 15 | **Audit Logging** | `AuditService.log()` records `actor_id`, `role`, `action`, `resource_type`, `resource_id`, `before_json`, `after_json`, `ip_address`, `user_agent`. |
| 16 | **Payment Webhook Verification** | HMAC-SHA256 verification of `X-Razorpay-Signature` against raw request body using `crypto.timingSafeEqual`. |
| 17 | **Idempotent Financial Operations** | Required `Idempotency-Key` header on checkout, payment verification, and refund endpoints; `payment_webhook_events` unique `(gateway, event_id)` deduplication. |
| 18 | **Database Access Control** | Least-privilege DB role for app runtime; isolated migration user for DDL; SSL/TLS in production. |
| 19 | **Sensitive Data Masking** | Bank accounts masked (`XXXXXX1234`), PAN masked (`ABCDE****F`), Aadhaar masked (`XXXX-XXXX-1234`), secrets & `password_hash` omitted in Prisma `select` projections and logs. |
| 20 | **Secure Error Responses** | Production responses return sanitized error codes/messages (`{ success: false, error: { code, message } }`) without stack traces, SQL errors, or internal file paths. |
