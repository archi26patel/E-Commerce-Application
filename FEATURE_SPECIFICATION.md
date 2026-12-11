# QUICKORA — Complete Feature Specification

**Document ID:** SPEC-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 0 / P0-T01  

---

## 1. Module Catalog (All 27 Modules)

1. **Authentication Module (`auth`)**: Registration, login, logout, session issuance/revocation, mobile OTP verification, forgot/reset password, rate limiting, login attempt tracking.
2. **User Module (`users`)**: Core user accounts, profiles, avatars, account status (`ACTIVE`, `SUSPENDED`, `PENDING_VERIFICATION`), multi-role linkage.
3. **Role & Permission Module (`rbac`)**: Role definitions, granular permissions, role-permission matrix, user-role assignment, centralized `authorize(user, permission)` guard.
4. **Customer Module (`customers`)**: Customer profiles, saved delivery addresses (Home/Work/Other + lat/lng + pin code + default address), wishlist, review history, customer metrics.
5. **Seller Module (`sellers`)**: Seller onboarding, business profile (legal name, trade name, GSTIN, PAN, FSSAI where applicable), KYC document upload/status, bank account verification (masked display), seller approval/suspension, seller-warehouse linking.
6. **Product Module (`products`)**: Product master, multi-variant SKUs, MRP/selling price, HSN code, GST rate, pack unit/weight, nutrition/description/attributes, images, seller ownership, admin approval workflow.
7. **Category Module (`categories`)**: Multi-level category tree, slugs, icons/banners, default GST/HSN/commission metadata, featured sort order.
8. **Brand Module (`brands`)**: Brand profiles, logos, verification status, slug, brand product counts.
9. **Inventory Module (`inventory`)**: Per-warehouse-per-variant-per-seller inventory quantities (`total`, `available`, `reserved`, `damaged`, `expired`), FEFO stock batches with expiry dates, inward/outward/transfer/adjustment workflows, immutable `inventory_movements`, low-stock & expiry alerts.
10. **Warehouse Module (`warehouses`)**: Dark store profiles, geo-coordinates (lat/lng), serviceable radius/pin codes, operating hours, storage aisles/bins (`warehouse_locations`), warehouse staff assignments.
11. **Location Module (`location`)**: Address geocoding adapter, Haversine distance calculation, serviceable warehouse lookup, dynamic delivery ETA computation, pin code validation.
12. **Cart Module (`cart`)**: Persistent cart & cart items, guest cart token -> user merge, live stock & price sync, multi-warehouse grouping preview.
13. **Coupon Module (`coupons`)**: Promo code engine (percent/flat/free-delivery), eligibility rules (min order, max cap, category/seller/first-order, usage limits), atomic redemption tracking (`coupon_usage`).
14. **Checkout Module (`checkout`)**: Full address & serviceability re-validation, server-side pricing, coupon application, GST calculation (CGST/SGST vs IGST), delivery fee calculation, idempotency token issuance, payment initiation.
15. **Order Module (`orders`)**: Parent-child order creation, transactional inventory reservation, centralized 21-state transition guard, status history timeline, cancellation, returns, replacements.
16. **Payment Module (`payments`)**: Razorpay order creation, server-side signature verification, webhook signature verification + deduplication, COD handling, payment reconciliation & transaction ledger.
17. **Refund Module (`refunds`)**: Full/partial refund request workflow, approval rules, Razorpay refund execution, COD bank/wallet credit ledger tracking, inventory restock coordination.
18. **Delivery Module (`delivery`)**: Partner KYC & vehicle registration, online/offline availability, automated/manual assignment to `READY_FOR_PICKUP` orders, pickup confirmation, live GPS coordinate ingestion, customer delivery OTP verification, earnings & incentive payouts.
19. **Commission Module (`commissions`)**: Hierarchical commission rules (Seller-specific > Category-specific > Platform global default), percentage/fixed fees, per-order-item commission calculation on delivery completion.
20. **Settlement Module (`settlements`)**: Seller earnings aggregation across delivered/non-returned orders, commission/TDS/refund deductions, settlement batch generation, payout tracking (`UTR`/bank ref), immutable double-entry `financial_ledger`.
21. **Invoice Module (`invoices`)**: GST-compliant invoice generation per child/seller order, sequential FY invoice numbering (`QK/26-27/000001`), line-item HSN, taxable value, CGST/SGST/IGST, downloadable invoice HTML/PDF.
22. **Notification Module (`notifications`)**: Real-time in-app alerts, email/SMS/push channel dispatchers, reusable templates, notification bell unread counter, user preferences.
23. **Support Module (`support`)**: Customer support tickets linked to orders, agent assignment, priority/SLA tracking, live customer-agent messages, internal notes, escalation matrix, linked cancellation/refund actions.
24. **Review Module (`reviews`)**: Verified purchase check, 1–5 star rating, title/comment, image attachments (optional), aggregate product rating recalculation, moderation.
25. **Analytics Module (`analytics`)**: Real-time database aggregations for GMV, net revenue, order funnel, AOV, fill rate, delivery SLA times, seller performance, stock turnover, expiry loss, support SLA metrics, and CSV export.
26. **Audit Module (`audit`)**: Immutable `audit_logs` capturing actor, role, IP, action, entity type/ID, before/after diff JSON, timestamp for all admin, financial, RBAC, KYC, and security events.
27. **System Configuration Module (`settings`)**: Dynamic platform parameters (delivery fee rules, free-delivery threshold, surge/night fees, default GST rules, COD cap, OTP expiry, maintenance banners, homepage CMS banners).

---

## 2. Interface-by-Interface Feature Matrix

### 2.1 Customer / Buyer Website
| Feature Group | Capabilities |
|---|---|
| **Discovery & Location** | Auto-detect or manual location selector (city, area, pin code, lat/lng); visible delivery ETA banner; serviceable dark-store product filtering; mega-category navigation; promotional hero & deal carousels. |
| **Search & Merchandising** | Debounced instant search suggestions (products, categories, brands); full search results; filters (category, brand, price range, discount, availability, dietary/veg tags); sorting (relevance, price low-high, price high-low, discount, rating). |
| **Product Experience** | Clean product cards (image, brand, title, pack size/variant selector, MRP, selling price, `% OFF`, stock badge, quick `+ ADD` / `- qty +` stepper without page reload, wishlist heart); detailed PDP with gallery, variants, nutrition/specs, seller/warehouse ETA, verified reviews. |
| **Cart & Checkout** | Slide-over cart drawer + dedicated `/cart` page; quantity controls; out-of-stock/price-change alerts; coupon browser & code input; saved address selector + inline add address; multi-warehouse split notice; payment method selector (Razorpay UPI/Card/NetBanking/Wallet or COD); one-click Place Order. |
| **Orders & Post-Purchase** | Live order tracking timeline + delivery partner details + delivery OTP display; order history with reorder; eligible self-serve cancel; return/replacement request with reason & photo; GST tax invoice download; ratings & reviews; support ticket creation & live chat. |

### 2.2 Seller Dashboard
| Feature Group | Capabilities |
|---|---|
| **Onboarding & KYC** | Multi-step seller registration -> Business details (Legal name, Trade name, GSTIN, PAN, pickup address) -> Bank account details -> KYC document upload (GST cert, PAN card, cancelled cheque, address proof) -> live KYC review status tracker & resubmission if rejected. |
| **Catalog & Pricing** | Create/edit products & variants, upload multiple images, set MRP/selling price/GST slab/HSN, track Admin approval status (`PENDING`, `APPROVED`, `REJECTED`), configure seller-funded offers/discounts. |
| **Inventory & Warehouses** | Link products to authorized dark stores/warehouses, monitor stock levels across warehouses, request stock inward/replenishment, view low-stock alerts. |
| **Fulfillment & Orders** | Real-time seller child-order queue, accept/confirm or flag rejection (with inventory reason), track warehouse picking/packing/dispatch status, inspect cancellation & return requests. |
| **Finance & Reports** | Gross sales vs commission vs GST vs net earnings KPIs; per-order commission breakdown; settlement cycles & payout UTR history; downloadable CSV sales & GST tax reports. |

### 2.3 Super Admin Dashboard
| Feature Group | Capabilities |
|---|---|
| **Executive Overview** | Platform GMV, net commission revenue, active orders, average delivery time, dark store health, pending KYC/product approvals, low-stock & SLA breach alerts. |
| **Marketplace Governance** | Customer management (view, suspend/activate); Seller management & KYC document verification (approve/reject with reason, suspend); Product catalog moderation & approval; Category & Brand CRUD; Coupon & campaign CRUD; Homepage CMS banner management. |
| **Operations & Logistics** | Warehouse / Dark Store CRUD (geo-coordinates, radius, operating hours, staff assignment); global inventory oversight & movement ledger; Order management & manual intervention/reassignment; Delivery partner KYC & live assignment board. |
| **Financial & Tax Control** | Payment transaction ledger & reconciliation; Refund approval & Razorpay trigger; Commission rule builder (global/category/seller); Seller settlement batch creation & payout release; GST slab & HSN configuration; Invoice registry. |
| **Security & System** | Role & permission matrix editor; Admin user assignment; Support ticket escalation monitor; Notification template & broadcast manager; Immutable audit log explorer; System settings. |

### 2.4 Delivery Partner Dashboard
| Feature Group | Capabilities |
|---|---|
| **Onboarding & Shift** | Partner registration -> KYC upload (DL, Vehicle RC, Aadhaar/PAN, bank details) -> Approval status -> Online/Offline availability toggle & heartbeat GPS sync. |
| **Assignment Workflow** | Incoming assignment alert with timer, pickup warehouse address, drop area, estimated distance & payout; Accept / Reject (with reason). |
| **Live Fulfillment** | Turn-by-turn map link / route view to warehouse -> Confirm Order Pickup (scan/handover code) -> Customer navigation -> Arrive & enter Customer Delivery OTP -> Mark `DELIVERED` (plus COD cash collection confirmation if COD). |
| **Earnings & Performance** | Daily/weekly earnings breakdown (base fee + distance pay + surge + incentives + tips), payout history, customer ratings, delivery history, rider support tickets. |

### 2.5 Warehouse / Dark Store Dashboard
| Feature Group | Capabilities |
|---|---|
| **Dark Store Setup** | Warehouse profile, operating status/hours, storage zones/aisles/bins (`A1-R2-B3`), warehouse staff roster & role view. |
| **Inventory Control** | Stock overview (`total`, `available`, `reserved`, `damaged`, `expired`); Stock Inward (GRN against seller/batch/expiry); Stock Outward; Inter-warehouse Stock Transfer (request, dispatch, receive); Cycle count Adjustments (with mandatory reason & audit log); Damage & Expiry write-offs; Low-stock & expiring-soon dashboards. |
| **Order Fulfillment** | Incoming order queue -> Claim/Assign picker -> Interactive Pick List grouped by bin location with SKU/barcode check -> Pack Station confirmation (package count/weight) -> `READY_FOR_PICKUP` trigger for delivery engine & rider handover confirmation. |

### 2.6 Customer Support Dashboard
| Feature Group | Capabilities |
|---|---|
| **Ticket Workspace** | Unified inbox with status (`OPEN`, `IN_PROGRESS`, `WAITING_CUSTOMER`, `ESCALATED`, `RESOLVED`, `CLOSED`), priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), SLA timers, auto/manual assignment. |
| **360° Context Panel** | Instant view of customer profile, full order details, child orders, payment/Razorpay status, delivery partner status, and warehouse progress alongside the chat thread. |
| **Resolution Actions** | Customer chat replies + internal-only staff notes; handle cancellation requests, trigger/escalate refund requests, log formal complaints, escalate to `ADMIN` / `WAREHOUSE_MANAGER`, track CSAT & agent resolution metrics. |
