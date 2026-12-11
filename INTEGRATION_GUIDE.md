# QUICKORA — External Integration Guide

**Document ID:** INT-QUICKORA-001  
**Version:** 2.0.0  
**Status:** Phase 16 Synchronized (Adapters Implemented & Diagnostic-Aware)  

---

## 1. Integration Adapters & Credential Status

| Service | Implemented Adapter | Development / Fallback Behavior | Production Credentials Needed |
|---|---|---|---|
| **Razorpay** | `src/services/integrations/razorpay.adapter.ts` | Official `razorpay` SDK + timing-safe HMAC-SHA256 verification. When keys are unset, `create-order` enters explicit Sandbox test order generation & UI displays configuration diagnostics cleanly without faking live gateway capture. | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` |
| **Cloudinary / S3** | `src/app/api/sellers/me/products/images/route.ts` / `kyc` / `src/lib/env.ts` | Local secure upload key storage when cloud credentials are unset (`STORAGE_PROVIDER=local`). | `STORAGE_PROVIDER`, `CLOUDINARY_*` or `AWS_*` |
| **Google Maps** | `src/utils/geo.ts` + UI Google Maps external navigation links | Built-in Haversine distance & Indian pincode coordinate math; Google Maps turn-by-turn URLs in Delivery Partner trip view. | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_SERVER_KEY` |
| **SMS / OTP** | `src/modules/auth/otp.service.ts` + `src/lib/logger.ts` | Hashes OTP (`SHA-256`) in PostgreSQL `otp_verifications`; dispatches via console structured logger and returns `devOtpPreview` strictly when `OTP_DEV_ECHO=true` and `NODE_ENV !== 'production'`. | `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID` |
| **Real-Time (SSE)** | `src/lib/realtime/bus.ts` + `src/app/api/realtime/stream/route.ts` | Built-in ACL-enforced SSE pub/sub stream across `order:`, `warehouse:`, `delivery:`, `support:`, `user:`, and `admin:feed`. | Optional `NEXT_PUBLIC_REALTIME_URL` for multi-node Redis/WS scaling |
