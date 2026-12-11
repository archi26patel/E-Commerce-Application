# QUICKORA — End-to-End User Journeys

**Document ID:** JOURNEY-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 0 / P0-T02  

---

## 1. Customer Journey (Discovery to Post-Delivery)

```mermaid
flowchart LR
    A[Visit Homepage] --> B[Select Location / Pin Code]
    B --> C[Check Serviceable Dark Stores]
    C --> D[Browse / Search Available SKUs]
    D --> E[Add to Cart / Stepper]
    E --> F{Logged In & OTP Verified?}
    F -- No --> G[Login / Register + Mobile OTP]
    G --> H[Merge Guest Cart]
    F -- Yes --> H
    H --> I[Select Delivery Address & Coupon]
    I --> J[Review Split / Delivery Fee / GST]
    J --> K{Payment Method}
    K -- Razorpay --> L[Create Payment Order & Pay]
    L --> M[Server Signature & Webhook Verify]
    K -- COD --> N[Validate COD Eligibility]
    M --> O[Transactional Order & Reserve Stock]
    N --> O
    O --> P[Real-Time Tracking Timeline]
    P --> Q[Receive Delivery OTP & Handover]
    Q --> R[Download Tax Invoice / Rate / Return]
```

### Step-by-Step Happy & Exception Paths
1. **Landing & Hyperlocal Selection:** Customer opens `/`. If no location cookie/preference exists, Location Modal prompts for auto-GPS or pin code/area search. System resolves nearest active dark stores within `serviceable_radius_km` and sets active delivery ETA (e.g., `12 mins`).
2. **Browse & Search:** Categories, deals, and search results query only SKUs where `available_quantity > 0` in the customer's serviceable warehouses and `seller.status = ACTIVE` and `product.approval_status = APPROVED`.
3. **Zero-Friction Cart:** Clicking `+ ADD` adds 1 unit via `/api/cart/items`, returning live stock ceiling. Quantity stepper increments/decrements inline.
4. **Authentication & OTP:** At checkout (or anytime via header), unauthenticated user signs up or logs in, verifies 6-digit mobile OTP (rate-limited), and guest cart merges cleanly with saved DB cart.
5. **Address, Coupon & Checkout:** Customer chooses or adds a delivery address. Backend re-validates coordinates against serviceable dark stores, applies eligible coupon code, computes item subtotal, delivery fee, handling fee, and GST (`CGST+SGST` or `IGST`), and shows multi-warehouse split notice if items ship from >1 dark store.
6. **Payment & Confirmation:**
   - **Online (Razorpay):** Backend creates Razorpay order -> Checkout opens Razorpay -> Server verifies HMAC signature -> Order transitions `PENDING_PAYMENT` -> `PLACED` -> `CONFIRMED` atomically with inventory reservation. If signature fails or payment drops, order moves to `PAYMENT_FAILED`, stock is never deducted (or reservation released), and customer sees retry option.
   - **COD:** Server validates COD threshold & address eligibility -> creates order directly in `PLACED`.
7. **Live Tracking & Delivery:** Customer views WebSocket-updated milestones (`CONFIRMED` -> `PICKING` -> `PACKED` -> `ASSIGNED_TO_DELIVERY` -> `OUT_FOR_DELIVERY`), rider live pin, and their secret 4/6-digit Delivery OTP.
8. **Post-Delivery:** Once rider verifies Delivery OTP, status becomes `DELIVERED`. Tax Invoice PDF/HTML becomes downloadable, customer can submit verified ratings/reviews, or raise a Return / Replacement / Support Ticket within eligible window.

---

## 2. Seller Journey (Onboarding to Payouts)

1. **Registration & Business Profile (`/seller/register`, `/seller/onboarding`):** Merchant creates seller account -> enters Legal Entity Name, Trade Name, Business Type, GSTIN, PAN, pickup address, and bank account details (IFSC, Account Number).
2. **KYC Submission (`/seller/kyc`):** Uploads GST certificate, PAN card, cancelled cheque, and address proof via signed storage endpoint. Status becomes `KYC_SUBMITTED`.
3. **Admin Approval:** Super Admin reviews documents (`/admin/sellers/[id]/kyc`) and approves (`ACTIVE`) or rejects with detailed remarks (`KYC_REJECTED` -> seller edits & resubmits).
4. **Catalog & Warehouse Mapping (`/seller/products`, `/seller/warehouses`):** Seller adds products (variants, HSN, GST %, MRP, selling price, images) -> enters `PENDING_APPROVAL` -> Admin approves -> Seller maps SKU to authorized Dark Stores and schedules stock inward.
5. **Order Fulfillment (`/seller/orders`):** When customer orders seller's items, seller receives child order notification, reviews order details, and monitors dark store picking/packing progress (or approves direct-fulfillment confirmations where configured).
6. **Commissions & Settlements (`/seller/commissions`, `/seller/settlements`):** Upon `DELIVERED` (past return window or per settlement policy), system calculates commission & net payable. Seller inspects per-order deductions, downloadable GST/sales reports, and payout UTR numbers.

---

## 3. Warehouse / Dark Store Journey

1. **Setup & Storage Mapping (`/warehouse/locations`):** Warehouse Manager defines aisles, racks, and shelf bins (e.g., `COLD-A1-02`, `DRY-B3-05`).
2. **Stock Inward (`/warehouse/inventory/inward`):** Staff receives seller/vendor shipment, records batch number, manufacturing/expiry date, and quantity. System increments `total_quantity` and `available_quantity` inside a DB transaction and appends an `INWARD` ledger record.
3. **Stock Health & Adjustments (`/warehouse/inventory/expiry`, `/warehouse/inventory/damaged`, `/warehouse/inventory/transfers`):** Staff logs damaged units (`available -> damaged`), expired batches (`available -> expired`), cycle-count variances, or inter-warehouse transfers (`TRANSFER_OUT` -> in-transit -> `TRANSFER_IN`). Low-stock alerts fire when `available <= reorder_level`.
4. **Order Picking (`/warehouse/orders/incoming`, `/warehouse/picking`):** Confirmed child orders appear in real time. Staff claims order (`PROCESSING` -> `PICKING`), views bin-sorted pick list, verifies each SKU/barcode & batch, and marks all items picked.
5. **Packing & Dispatch (`/warehouse/packing`, `/warehouse/ready-for-pickup`):** Staff verifies package count/seal -> transitions order `PICKING` -> `PACKED` -> `READY_FOR_PICKUP`, emitting an event to the Delivery Assignment Engine. When rider arrives, staff confirms handover (`PICKED_UP`).

---

## 4. Delivery Partner Journey

1. **Onboarding & KYC (`/delivery/register`, `/delivery/kyc`):** Rider registers with mobile OTP, enters vehicle type/number, bank/UPI payout info, and uploads DL, RC, Aadhaar/PAN. Admin approves partner.
2. **Shift & Availability (`/delivery/dashboard`):** Approved rider toggles `ONLINE`. Client sends periodic GPS coordinates to `/api/delivery/location`.
3. **Assignment Acceptance (`/delivery/assignments`):** When an order becomes `READY_FOR_PICKUP`, Assignment Engine selects nearest idle online rider and sends assignment offer. Rider accepts (or declines -> engine reassigns next candidate).
4. **Pickup (`/delivery/assignments/[id]/pickup`):** Rider navigates to Dark Store via map coordinates, shows assignment code to warehouse staff, confirms pickup (`ASSIGNED_TO_DELIVERY` -> `PICKED_UP` -> `OUT_FOR_DELIVERY`).
5. **Customer Delivery & OTP (`/delivery/assignments/[id]/deliver`):** Rider navigates to customer pin, collects cash if COD, asks customer for Delivery OTP, enters OTP into app. Server validates OTP hash -> marks `DELIVERED`, credits delivery fee + distance/surge incentives to rider earnings ledger.

---

## 5. Super Admin Journey

1. **Platform Governance (`/admin/dashboard`):** Monitors live GMV, active orders, SLA breaches, low-stock flags, and approval queues.
2. **Onboarding Approvals (`/admin/sellers/kyc`, `/admin/products/approval`, `/admin/delivery-partners`):** Audits seller KYC docs, product catalog accuracy/HSN/pricing, and rider documents with mandatory audit log entries.
3. **Network & Financial Setup (`/admin/warehouses`, `/admin/commissions`, `/admin/gst`, `/admin/coupons`):** Creates dark stores with service radii, sets category/seller commission tiers, configures GST slabs and invoice prefixes, manages coupons & homepage CMS banners.
4. **Settlements, Refunds & RBAC (`/admin/settlements`, `/admin/refunds`, `/admin/roles`, `/admin/audit-logs`):** Approves high-value refunds, generates/disburses seller settlement payouts, manages granular permissions per role, and inspects immutable audit trails.

---

## 6. Customer Support Journey

1. **Ticket Triage (`/support/tickets`):** Agent views open/unassigned queue sorted by SLA urgency (missing item, late order, damaged product, payment debited not confirmed, cancellation).
2. **360° Inspection (`/support/tickets/[id]`):** Agent opens ticket and views linked customer profile, parent/child orders, warehouse picker timestamps, rider telemetry, and Razorpay payment status side-by-side.
3. **Communication & Action:** Sends live message to customer, logs internal coordination notes, initiates eligible cancellation or refund request (within support role authority or escalates to Admin via `/support/escalations`).
4. **Resolution & Metrics (`/support/reports`):** Marks ticket `RESOLVED`, triggering customer CSAT prompt; manager monitors first-response and resolution times.
