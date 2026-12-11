# QUICKORA — Core Business Workflows & State Machines

**Document ID:** WORKFLOW-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 0 / P0-T02  

---

## 1. Centralized 21-State Order Lifecycle

All order state mutations MUST flow through `OrderLifecycleService.transition(orderId, targetStatus, actor, metadata)`. Direct database status overwrites from controllers or frontend requests are strictly prohibited.

### 1.1 State Definitions
| Status | Scope | Description |
|---|---|---|
| `CART` | Pre-order | Active shopping cart (stored in `carts`/`cart_items`; only promoted during checkout) |
| `PENDING_PAYMENT` | Parent/Child | Checkout initiated for online payment; awaiting Razorpay verification |
| `PAYMENT_FAILED` | Parent/Child | Razorpay payment failed, cancelled, or timed out before capture |
| `PLACED` | Parent/Child | Payment authorized/captured or COD validated; awaiting automated/seller confirmation |
| `CONFIRMED` | Parent/Child | Order verified and inventory firmly reserved for fulfillment |
| `PROCESSING` | Child (Warehouse) | Sent to warehouse/seller operational queue |
| `PICKING` | Child (Warehouse) | Warehouse picker assigned and collecting SKUs from bins |
| `PACKED` | Child (Warehouse) | All items scanned/verified and sealed in dispatch bag |
| `READY_FOR_PICKUP` | Child (Warehouse) | Staged in dispatch bay; Delivery Assignment Engine triggered |
| `ASSIGNED_TO_DELIVERY` | Child (Delivery) | Delivery partner accepted assignment and en route to warehouse |
| `PICKED_UP` | Child (Delivery) | Rider collected parcel from warehouse staff |
| `OUT_FOR_DELIVERY` | Child (Delivery) | Rider actively traveling to customer address (live GPS active) |
| `DELIVERED` | Child / Parent | Customer Delivery OTP verified server-side; triggers commission & invoice finalization |
| `CANCELLATION_REQUESTED` | Parent/Child | Customer requested cancellation post-picking/packing requiring approval |
| `CANCELLED` | Parent/Child | Order terminated; reserved inventory released back to `available_quantity`; refund triggered if prepaid |
| `RETURN_REQUESTED` | Child/Item | Customer submitted eligible return post-delivery |
| `RETURNED` | Child/Item | Returned goods inspected/received back into warehouse (available or damaged bucket) |
| `REFUND_PENDING` | Order/Payment | Refund initiated with Razorpay or COD credit queue; awaiting confirmation |
| `REFUNDED` | Order/Payment | Refund settled; financial ledger & seller clawback adjusted |
| `REPLACEMENT_REQUESTED` | Child/Item | Customer requested item swap for damaged/wrong item |
| `REPLACED` | Child/Item | Replacement fulfillment order completed |

### 1.2 Valid State Transition Matrix

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: Checkout (Online)
    [*] --> PLACED: Checkout (COD)
    PENDING_PAYMENT --> PLACED: Payment Verified
    PENDING_PAYMENT --> PAYMENT_FAILED: Payment Failed / Expired
    PAYMENT_FAILED --> PENDING_PAYMENT: Retry Payment
    PAYMENT_FAILED --> CANCELLED: Timeout / User Abandons

    PLACED --> CONFIRMED: Auto/Seller Confirm + Reserve
    PLACED --> CANCELLED: Customer / Admin Cancel

    CONFIRMED --> PROCESSING: Dispatch to Dark Store
    CONFIRMED --> CANCELLED: Cancel + Release Reserve

    PROCESSING --> PICKING: Picker Claimed
    PROCESSING --> CANCELLATION_REQUESTED: Late Cancel Request
    PROCESSING --> CANCELLED: Admin/Warehouse Cancel

    PICKING --> PACKED: All Items Picked
    PICKING --> CANCELLATION_REQUESTED: Late Cancel Request

    PACKED --> READY_FOR_PICKUP: Staged for Rider
    PACKED --> CANCELLATION_REQUESTED: Late Cancel Request

    CANCELLATION_REQUESTED --> CANCELLED: Approved
    CANCELLATION_REQUESTED --> PROCESSING: Rejected (Continue)

    READY_FOR_PICKUP --> ASSIGNED_TO_DELIVERY: Rider Accepted
    ASSIGNED_TO_DELIVERY --> PICKED_UP: Warehouse Handover
    ASSIGNED_TO_DELIVERY --> READY_FOR_PICKUP: Rider Reassigned / Dropped

    PICKED_UP --> OUT_FOR_DELIVERY: Rider Starts Trip
    OUT_FOR_DELIVERY --> DELIVERED: Delivery OTP Verified

    DELIVERED --> RETURN_REQUESTED: Customer Return Request
    DELIVERED --> REPLACEMENT_REQUESTED: Customer Replacement Request

    RETURN_REQUESTED --> RETURNED: Pickup & QC Complete
    RETURN_REQUESTED --> DELIVERED: Return Rejected

    RETURNED --> REFUND_PENDING: Initiate Refund
    CANCELLED --> REFUND_PENDING: Prepaid Refund Triggered
    REFUND_PENDING --> REFUNDED: Gateway / Ledger Confirmed

    REPLACEMENT_REQUESTED --> REPLACED: Replacement Child Order Delivered
    REPLACEMENT_REQUESTED --> DELIVERED: Replacement Rejected
```

---

## 2. Multi-Warehouse & Multi-Seller Order Splitting Workflow

When a customer's cart contains SKUs fulfilled across multiple warehouses (or distinct seller consignments requiring separate tax invoices):
1. **Grouping Key:** `(warehouse_id, seller_id)` defines an atomic **Child Order (`FulfillmentOrder`)** under one **Parent Order (`Order`)**.
2. **Transactional Creation:**
   - Lock `warehouse_inventory` rows in deterministic UUID sort order (`SELECT ... FOR UPDATE`) to eliminate deadlocks.
   - Verify `available_quantity >= requested_qty` for every item.
   - Create 1 Parent Order (aggregate subtotal, discount, delivery fee, GST, total payable, payment reference).
   - Create `N` Child Orders (each referencing `parent_order_id`, single `warehouse_id`, single `seller_id`, pro-rated coupon discount, item GST, and independent fulfillment status + unique Delivery OTP).
   - Move `available_quantity -= qty`, `reserved_quantity += qty`, and insert `inventory_movements (RESERVE)` + `inventory_reservations`.
3. **Parent Status Aggregation Rule:**
   - Parent order reflects combined progress (e.g., `PARTIALLY_DELIVERED` metadata or `DELIVERED` once all non-cancelled child orders reach `DELIVERED`; `CANCELLED` if all child orders cancel).
4. **Independent Tax Invoices:** Each Child Order generates a Seller-specific GST Tax Invoice (since each seller has a distinct GSTIN and warehouse dispatch state).

---

## 3. Payment, Webhook & Reconciliation Workflow

```mermaid
sequenceDiagram
    participant C as Customer UI
    participant API as Backend API
    participant DB as PostgreSQL
    participant RZP as Razorpay API

    C->>API: POST /api/checkout (Idempotency-Key)
    API->>DB: Validate Cart, Address, Coupon, Totals
    API->>RZP: Create Razorpay Order (amount in paise)
    RZP-->>API: razorpay_order_id
    API->>DB: Save Order (PENDING_PAYMENT) + PaymentTransaction (INITIATED)
    API-->>C: Return orderId + razorpay_order_id + keyId

    C->>RZP: Customer completes UPI / Card / NetBanking
    RZP-->>C: razorpay_payment_id + razorpay_signature
    C->>API: POST /api/payments/verify
    API->>API: Verify HMAC-SHA256(rzp_order_id|rzp_payment_id, secret)
    API->>DB: Transaction: Mark Payment CAPTURED, Order PLACED->CONFIRMED, Reserve Stock
    API-->>C: Verified Confirmation

    RZP->>API: POST /api/payments/webhook (payment.captured / payment.failed / refund.processed)
    API->>API: Verify X-Razorpay-Signature
    API->>DB: Check event_id in payment_webhook_events (Deduplicate)
    API->>DB: Idempotently reconcile Payment, Order, or Refund state
    API-->>RZP: 200 OK
```

### Critical Financial Rules
- **Amounts in Paise / Numeric(12,2):** All monetary values stored as `DECIMAL(12,2)` (INR) in PostgreSQL and converted deterministically to integer paise (`Math.round(amount * 100)`) when calling Razorpay.
- **No Trust in Client Callback Alone:** If customer closes browser right after paying before `/verify` fires, the asynchronous Razorpay webhook reconciles `payment.captured` and promotes the order (or auto-refunds if stock expired during timeout).
- **Duplicate Protection:** Both `Idempotency-Key` on checkout/payment endpoints and unique `webhook_event_id` on `payment_webhook_events` guarantee zero double orders or double refunds.

---

## 4. Inventory Reservation & Concurrency Workflow

1. **Online Payment Reservation Strategy (TTL Reservation):**
   - At `PENDING_PAYMENT`, create short-lived `inventory_reservations` (`EXPIRES_AT = now + 10 mins`) and move `available -> reserved`.
   - Scheduled/lazy expiry sweeper releases expired `PENDING_PAYMENT` reservations (`reserved -> available`, movement `RELEASE`) and transitions stale order to `PAYMENT_FAILED` / `CANCELLED`.
2. **Pick & Deduct Strategy:**
   - Upon warehouse `PICKED_UP` handover (or `CONFIRMED` -> `PICKED_UP`), `reserved_quantity -= qty` and `total_quantity -= qty` with movement `DEDUCT`, decrementing FEFO `stock_batches` (`remaining_quantity -= qty`).
3. **Cancellation Restock:**
   - Before `PICKED_UP`: `reserved_quantity -= qty`, `available_quantity += qty` (movement `RELEASE`).
   - Post-return QC (`RETURNED`): if sellable -> `available_quantity += qty`, `total_quantity += qty` (`INWARD_RETURN`); if damaged -> `damaged_quantity += qty`, `total_quantity += qty` (`DAMAGED`).
4. **Concurrency Safety:** Always acquire row locks (`FOR UPDATE`) ordered by `warehouse_inventory.id ASC` inside `READ COMMITTED` / `REPEATABLE READ` Prisma interactive transactions, backed by SQL `CHECK (available_quantity >= 0 AND reserved_quantity >= 0 AND total_quantity >= 0)`.

---

## 5. GST, Commission & Seller Settlement Workflow

1. **GST Calculation Service:**
   - Determine `seller_state_code` (from warehouse/seller GSTIN state prefix) and `customer_shipping_state_code`.
   - Extract taxable base from GST-inclusive selling price (Indian retail B2C standard) or tax-exclusive rule per `tax_configurations`:
     $$\text{Taxable Value} = \frac{\text{Selling Price} \times 100}{100 + \text{GST\%}}$$
     $$\text{Tax Amount} = \text{Selling Price} - \text{Taxable Value}$$
   - If `seller_state == customer_state`: `CGST = Tax / 2`, `SGST = Tax / 2`, `IGST = 0`.
   - If `seller_state != customer_state`: `CGST = 0`, `SGST = 0`, `IGST = Tax`.
2. **Seller Commission & Settlement Calculation (on `DELIVERED`):**
   - Resolve commission rule precedence: `Seller + Category override` -> `Seller override` -> `Category override` -> `Global platform default`.
   - Compute `commission_amount` (% of item gross or taxable value + optional fixed fee) + `gst_on_commission` (18% SAC 998599) + `tcs_amount` (if configured, e.g., 0.5%/1% GST TCS where applicable).
   - Net Seller Payable = `Item Total - Commission - GST on Commission - Seller Coupon Share - Refunds/Penalties`.
   - Write immutable entries to `seller_commissions` and `financial_ledger`.
   - Admin Settlement Batch (`seller_settlements`) groups eligible unsettled ledger entries past return hold window and records payout disbursement (`seller_payouts`) with bank UTR.

---

## 6. Delivery Partner Assignment & OTP Verification Workflow

1. Order reaches `READY_FOR_PICKUP` -> Delivery Assignment Engine queries `delivery_partners` where `is_online = true`, `kyc_status = APPROVED`, `active_order_count < max_concurrent_orders` (1 by default), sorted by Haversine distance to warehouse.
2. Creates `delivery_assignments (status = OFFERED, expires_at = +45s)`. Partial unique index prevents >1 `ACCEPTED`/`ACTIVE` assignment per child order.
3. If partner accepts -> `ASSIGNED_TO_DELIVERY`; if rejected/expired -> marks `REJECTED`/`EXPIRED` and offers to next candidate (or alerts Warehouse/Admin manual dispatch queue if no riders available).
4. Rider confirms pickup at warehouse -> `PICKED_UP` -> `OUT_FOR_DELIVERY`.
5. At customer door, rider requests 4-digit Delivery OTP shown in customer's tracking screen (generated at dispatch, stored as SHA-256 hash). Server validates OTP with max 5 attempts; on match -> `DELIVERED`, records timestamp & geo-location, credits `delivery_earnings`.
