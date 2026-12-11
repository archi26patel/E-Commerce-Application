# QUICKORA — Database Architecture & Schema Specification

**Document ID:** DB-QUICKORA-001  
**Version:** 2.0.0  
**Status:** Phase 16 Implemented & Verified in PostgreSQL 17.12 (Prisma 6.19.3)  
**DBMS:** PostgreSQL 17.12 | **ORM:** Prisma  

---

## 1. Schema Conventions & Integrity Strategy

- **Primary Keys:** UUID v4 (`uuid` / `@default(uuid())`) on every table.
- **Audit Timestamps:** `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and `updated_at TIMESTAMPTZ NOT NULL` on mutable tables; `created_by` / `updated_by` UUIDs where operationally auditable.
- **Soft Deletes vs Immutability:** Catalog/Users/Warehouses use `deleted_at` or `status` flags to preserve order history FKs. Financial ledgers, inventory movements, status histories, and audit logs are strictly **append-only**.
- **Check Constraints:** Enforced at PostgreSQL DDL level (via Prisma SQL migrations) for inventory non-negativity (`>= 0`), positive prices/quantities, and valid geospatial ranges.
- **Migration Strategy:** Strictly `prisma migrate dev` (dev) and `prisma migrate deploy` (staging/prod). Never modify production schemas manually.

---

## 2. Complete Table Catalog by Domain

### Domain A: Authentication, Users & RBAC
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `users` | Core identity | `id (PK)`, `email (UNIQUE NULLABLE)`, `phone (UNIQUE)`, `password_hash`, `is_phone_verified`, `is_email_verified`, `status (ACTIVE/SUSPENDED/PENDING)`, `created_at`, `updated_at` |
| `user_profiles` | Personal profile | `id (PK)`, `user_id (FK->users, UNIQUE)`, `full_name`, `avatar_url`, `dob`, `gender`, `updated_at` |
| `user_addresses` | Customer saved addresses | `id (PK)`, `user_id (FK->users)`, `label (HOME/WORK/OTHER)`, `recipient_name`, `phone`, `line1`, `line2`, `landmark`, `city`, `state`, `state_code`, `pincode`, `latitude DECIMAL(10,7)`, `longitude DECIMAL(10,7)`, `is_default`, `created_at` |
| `roles` | Role catalog | `id (PK)`, `code (UNIQUE: SUPER_ADMIN, ADMIN, SELLER, WAREHOUSE_MANAGER, WAREHOUSE_STAFF, DELIVERY_PARTNER, CUSTOMER_SUPPORT, CUSTOMER)`, `name`, `description`, `is_system` |
| `permissions` | Granular capabilities | `id (PK)`, `code (UNIQUE: product.create, etc.)`, `module`, `description` |
| `role_permissions` | Role->Permission M:N | `role_id (FK->roles)`, `permission_id (FK->permissions)`, `PRIMARY KEY (role_id, permission_id)` |
| `user_roles` | User->Role M:N | `id (PK)`, `user_id (FK->users)`, `role_id (FK->roles)`, `assigned_by`, `UNIQUE (user_id, role_id)` |
| `sessions` | Revocable HTTP-only sessions | `id (PK)`, `user_id (FK->users)`, `token_hash (UNIQUE)`, `active_role_code`, `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `created_at` |
| `otp_verifications` | Phone/Action OTP tokens | `id (PK)`, `user_id (FK NULLABLE)`, `phone`, `purpose (LOGIN/REGISTER/RESET_PASSWORD/DELIVERY)`, `otp_hash`, `attempts`, `max_attempts`, `expires_at`, `verified_at`, `created_at` |
| `login_attempts` | Rate-limit & security log | `id (PK)`, `identifier`, `ip_address`, `success`, `failure_reason`, `created_at` |

### Domain B: Sellers
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `sellers` | Vendor master | `id (PK)`, `user_id (FK->users, UNIQUE)`, `seller_code (UNIQUE)`, `status (ONBOARDING/KYC_SUBMITTED/ACTIVE/REJECTED/SUSPENDED)`, `kyc_status (PENDING/SUBMITTED/APPROVED/REJECTED)`, `rating_avg`, `approved_by`, `approved_at`, `created_at`, `updated_at` |
| `seller_business_profiles` | Legal & tax profile | `id (PK)`, `seller_id (FK->sellers, UNIQUE)`, `legal_name`, `trade_name`, `business_type`, `gstin (UNIQUE NULLABLE)`, `pan_masked`, `pan_encrypted`, `fssai_number`, `pickup_address`, `state_code`, `pincode`, `support_email`, `support_phone` |
| `seller_kyc_documents` | Protected KYC files | `id (PK)`, `seller_id (FK->sellers)`, `doc_type (GST_CERT/PAN/CANCELLED_CHEQUE/ADDRESS_PROOF)`, `file_key`, `status (PENDING/APPROVED/REJECTED)`, `rejection_reason`, `reviewed_by`, `reviewed_at`, `created_at` |
| `seller_bank_accounts` | Payout destination | `id (PK)`, `seller_id (FK->sellers)`, `account_holder_name`, `account_number_masked`, `account_number_encrypted`, `ifsc_code`, `bank_name`, `is_verified`, `is_primary` |
| `seller_warehouses` | Seller<->Dark Store link | `id (PK)`, `seller_id (FK->sellers)`, `warehouse_id (FK->warehouses)`, `status (ACTIVE/INACTIVE)`, `UNIQUE (seller_id, warehouse_id)` |
| `seller_commission_rules` | Commission overrides | `id (PK)`, `seller_id (FK NULLABLE)`, `category_id (FK NULLABLE)`, `rule_type (PERCENTAGE/FIXED/HYBRID)`, `percentage_rate`, `fixed_fee`, `effective_from`, `effective_to`, `is_active` |
| `seller_status_history` | Seller lifecycle log | `id (PK)`, `seller_id (FK->sellers)`, `from_status`, `to_status`, `reason`, `changed_by`, `created_at` |

### Domain C: Products, Categories & Brands
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `categories` | Hierarchical category tree | `id (PK)`, `parent_id (FK->categories NULLABLE)`, `name`, `slug (UNIQUE)`, `image_url`, `default_hsn`, `default_gst_rate`, `default_commission_pct`, `sort_order`, `is_active` |
| `brands` | Brand directory | `id (PK)`, `name`, `slug (UNIQUE)`, `logo_url`, `is_verified`, `is_active` |
| `products` | Product master | `id (PK)`, `seller_id (FK->sellers)`, `category_id (FK->categories)`, `brand_id (FK->brands NULLABLE)`, `name`, `slug (UNIQUE)`, `short_description`, `description`, `hsn_code`, `gst_rate DECIMAL(5,2)`, `is_perishable`, `is_veg`, `approval_status (DRAFT/PENDING_APPROVAL/APPROVED/REJECTED)`, `is_active`, `rating_avg`, `review_count`, `created_at`, `updated_at` |
| `product_variants` | Purchasable SKUs | `id (PK)`, `product_id (FK->products)`, `sku (UNIQUE)`, `barcode`, `title (e.g. 500 ml)`, `unit_value`, `unit_measure (g/kg/ml/l/pcs)`, `mrp DECIMAL(12,2) CHECK(mrp>=0)`, `selling_price DECIMAL(12,2) CHECK(selling_price>=0 AND selling_price<=mrp)`, `max_order_qty`, `is_default`, `is_active` |
| `product_images` | Gallery | `id (PK)`, `product_id (FK->products)`, `variant_id (FK NULLABLE)`, `url`, `alt_text`, `sort_order`, `is_primary` |
| `product_attributes` | Key-value specs | `id (PK)`, `product_id (FK->products)`, `attr_key`, `attr_value` |
| `product_reviews` | Customer ratings | `id (PK)`, `product_id (FK->products)`, `user_id (FK->users)`, `order_id (FK->orders)`, `rating SMALLINT CHECK(1..5)`, `title`, `comment`, `is_verified_purchase`, `status (PUBLISHED/HIDDEN)`, `UNIQUE (user_id, product_id, order_id)` |
| `product_approval_history` | Moderation log | `id (PK)`, `product_id (FK->products)`, `from_status`, `to_status`, `remarks`, `reviewed_by`, `created_at` |

### Domain D: Warehouses & Inventory
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `warehouses` | Dark store hubs | `id (PK)`, `code (UNIQUE)`, `name`, `address_line`, `city`, `state`, `state_code`, `pincode`, `latitude DECIMAL(10,7)`, `longitude DECIMAL(10,7)`, `serviceable_radius_km DECIMAL(6,2)`, `operating_open_time`, `operating_close_time`, `status (ACTIVE/INACTIVE/MAINTENANCE)`, `created_at` |
| `warehouse_locations` | Aisles/Racks/Bins | `id (PK)`, `warehouse_id (FK->warehouses)`, `bin_code`, `zone (AMBIENT/CHILLED/FROZEN)`, `aisle`, `rack`, `shelf`, `UNIQUE (warehouse_id, bin_code)` |
| `warehouse_staff` | Dark store personnel | `id (PK)`, `warehouse_id (FK->warehouses)`, `user_id (FK->users)`, `staff_role (MANAGER/PICKER/PACKER)`, `is_active`, `UNIQUE (warehouse_id, user_id)` |
| `warehouse_inventory` | Real-time stock buckets | `id (PK)`, `warehouse_id (FK->warehouses)`, `variant_id (FK->product_variants)`, `seller_id (FK->sellers)`, `bin_id (FK NULLABLE)`, `total_quantity INT CHECK>=0`, `available_quantity INT CHECK>=0`, `reserved_quantity INT CHECK>=0`, `damaged_quantity INT CHECK>=0`, `expired_quantity INT CHECK>=0`, `reorder_level INT DEFAULT 10`, `version INT DEFAULT 0`, `UNIQUE (warehouse_id, variant_id, seller_id)` |
| `stock_batches` | Batch & expiry tracking | `id (PK)`, `inventory_id (FK->warehouse_inventory)`, `batch_number`, `mfg_date`, `expiry_date`, `initial_qty`, `remaining_qty CHECK>=0`, `status (ACTIVE/EXPIRED/DEPLETED)` |
| `inventory_movements` | Immutable stock ledger | `id (PK)`, `inventory_id (FK->warehouse_inventory)`, `batch_id (FK NULLABLE)`, `movement_type (INWARD/OUTWARD/RESERVE/RELEASE/DEDUCT/TRANSFER_OUT/TRANSFER_IN/DAMAGED/EXPIRED/ADJUSTMENT)`, `quantity_delta INT`, `bucket_affected`, `reference_type`, `reference_id`, `reason`, `performed_by`, `created_at` |
| `inventory_reservations` | Order lock records | `id (PK)`, `inventory_id (FK->warehouse_inventory)`, `order_id (FK->orders)`, `fulfillment_order_id (FK NULLABLE)`, `quantity INT CHECK>0`, `status (RESERVED/RELEASED/DEDUCTED/EXPIRED)`, `expires_at`, `created_at` |
| `stock_transfers` | Inter-warehouse transfers | `id (PK)`, `transfer_number (UNIQUE)`, `from_warehouse_id`, `to_warehouse_id`, `status (DRAFT/DISPATCHED/RECEIVED/CANCELLED)`, `requested_by`, `dispatched_at`, `received_at` |
| `stock_transfer_items` | Transfer lines | `id (PK)`, `transfer_id (FK->stock_transfers)`, `variant_id`, `batch_id NULLABLE`, `quantity INT CHECK>0`, `received_quantity INT` |
| `stock_adjustments` | Audited variance write-offs | `id (PK)`, `inventory_id`, `adjustment_type (CYCLE_COUNT/DAMAGE/EXPIRY)`, `quantity_delta`, `reason`, `approved_by`, `created_by`, `created_at` |

### Domain E: Shopping (Cart, Wishlist, Coupons)
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `carts` | Persistent cart | `id (PK)`, `user_id (FK NULLABLE UNIQUE)`, `guest_token (UNIQUE NULLABLE)`, `coupon_code`, `updated_at` |
| `cart_items` | Cart line items | `id (PK)`, `cart_id (FK->carts)`, `variant_id (FK->product_variants)`, `warehouse_id (FK->warehouses)`, `quantity INT CHECK>0`, `UNIQUE (cart_id, variant_id, warehouse_id)` |
| `wishlists` | User wishlist | `id (PK)`, `user_id (FK->users, UNIQUE)`, `created_at` |
| `wishlist_items` | Saved variants | `id (PK)`, `wishlist_id (FK->wishlists)`, `variant_id (FK->product_variants)`, `UNIQUE (wishlist_id, variant_id)` |
| `coupons` | Promo rules | `id (PK)`, `code (UNIQUE)`, `title`, `discount_type (PERCENTAGE/FLAT/FREE_DELIVERY)`, `discount_value`, `max_discount_amount`, `min_order_amount`, `usage_limit_total`, `usage_limit_per_user`, `used_count`, `category_id NULLABLE`, `seller_id NULLABLE`, `starts_at`, `ends_at`, `is_active` |
| `coupon_usage` | Redemption audit | `id (PK)`, `coupon_id (FK->coupons)`, `user_id (FK->users)`, `order_id (FK->orders)`, `discount_applied`, `used_at` |
| `promotional_campaigns` | CMS Deals/Banners | `id (PK)`, `title`, `subtitle`, `banner_image_url`, `target_url`, `placement (HERO/MID/CATEGORY)`, `starts_at`, `ends_at`, `sort_order`, `is_active` |

### Domain F: Orders & Fulfillment
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `orders` | Customer Parent Order | `id (PK)`, `order_number (UNIQUE)`, `user_id (FK->users)`, `idempotency_key (UNIQUE)`, `status (OrderStatus enum)`, `payment_method (RAZORPAY/COD)`, `payment_status (PENDING/PAID/FAILED/REFUNDED/PARTIAL_REFUND)`, `subtotal_amount`, `discount_amount`, `delivery_fee`, `handling_fee`, `tax_amount`, `total_amount`, `coupon_code`, `notes`, `placed_at`, `created_at`, `updated_at` |
| `fulfillment_orders` | Warehouse/Seller Child Order | `id (PK)`, `child_order_number (UNIQUE)`, `parent_order_id (FK->orders)`, `warehouse_id (FK->warehouses)`, `seller_id (FK->sellers)`, `status (OrderStatus enum)`, `subtotal_amount`, `discount_amount`, `tax_amount`, `delivery_fee_share`, `total_amount`, `delivery_otp_hash`, `picker_id NULLABLE`, `packer_id NULLABLE`, `estimated_delivery_at`, `delivered_at`, `created_at`, `updated_at` |
| `order_items` | Frozen line item snapshot | `id (PK)`, `parent_order_id (FK->orders)`, `fulfillment_order_id (FK->fulfillment_orders)`, `product_id`, `variant_id`, `seller_id`, `sku`, `product_name`, `variant_title`, `hsn_code`, `quantity INT CHECK>0`, `unit_mrp`, `unit_price`, `discount_share`, `taxable_amount`, `gst_rate`, `cgst_amount`, `sgst_amount`, `igst_amount`, `line_total` |
| `order_addresses` | Immutable snapshot | `id (PK)`, `order_id (FK->orders, UNIQUE)`, `recipient_name`, `phone`, `line1`, `line2`, `landmark`, `city`, `state`, `state_code`, `pincode`, `latitude`, `longitude` |
| `order_status_history` | Transition timeline | `id (PK)`, `parent_order_id (FK->orders)`, `fulfillment_order_id (FK NULLABLE)`, `from_status`, `to_status`, `actor_id`, `actor_role`, `notes`, `created_at` |
| `order_cancellations` | Cancellation tracking | `id (PK)`, `parent_order_id`, `fulfillment_order_id NULLABLE`, `requested_by`, `reason`, `status (REQUESTED/APPROVED/REJECTED)`, `reviewed_by`, `created_at` |
| `return_requests` | Return workflow | `id (PK)`, `fulfillment_order_id`, `order_item_id`, `user_id`, `quantity`, `reason`, `evidence_urls JSONB`, `status (REQUESTED/APPROVED/PICKED_UP/QC_PASSED/QC_FAILED/REJECTED)`, `restock_condition (SELLABLE/DAMAGED)`, `created_at` |
| `replacement_requests` | Replacement workflow | `id (PK)`, `fulfillment_order_id`, `order_item_id`, `user_id`, `reason`, `replacement_order_id NULLABLE`, `status`, `created_at` |

### Domain G: Payments, GST, Commissions & Settlements
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `payment_transactions` | Gateway/COD ledger | `id (PK)`, `order_id (FK->orders)`, `gateway (RAZORPAY/COD)`, `gateway_order_id (UNIQUE NULLABLE)`, `gateway_payment_id (UNIQUE NULLABLE)`, `method_detail (UPI/CARD/NETBANKING/WALLET/CASH)`, `amount DECIMAL(12,2)`, `currency (INR)`, `status (INITIATED/AUTHORIZED/CAPTURED/FAILED/REFUNDED)`, `signature_verified`, `raw_metadata JSONB`, `created_at`, `updated_at` |
| `payment_webhook_events` | Webhook deduplication | `id (PK)`, `gateway`, `event_id`, `event_type`, `signature`, `payload JSONB`, `processed`, `processed_at`, `created_at`, `UNIQUE (gateway, event_id)` |
| `refunds` | Refund registry | `id (PK)`, `order_id (FK->orders)`, `payment_transaction_id (FK NULLABLE)`, `idempotency_key (UNIQUE)`, `gateway_refund_id (UNIQUE NULLABLE)`, `amount DECIMAL(12,2)`, `reason`, `status (PENDING/APPROVED/PROCESSED/FAILED)`, `initiated_by`, `approved_by`, `processed_at`, `created_at` |
| `tax_configurations` | GST rules | `id (PK)`, `name`, `hsn_code`, `gst_rate`, `cgst_rate`, `sgst_rate`, `igst_rate`, `is_tax_inclusive`, `is_active` |
| `invoices` | GST Tax Invoices | `id (PK)`, `invoice_number (UNIQUE)`, `fulfillment_order_id (FK->fulfillment_orders, UNIQUE)`, `seller_id`, `seller_gstin`, `customer_name`, `billing_state_code`, `shipping_state_code`, `is_interstate`, `taxable_total`, `cgst_total`, `sgst_total`, `igst_total`, `grand_total`, `issued_at` |
| `invoice_items` | Invoice HSN lines | `id (PK)`, `invoice_id (FK->invoices)`, `description`, `hsn_code`, `quantity`, `unit_price`, `taxable_amount`, `gst_rate`, `cgst`, `sgst`, `igst`, `total` |
| `seller_commissions` | Per-order commission | `id (PK)`, `fulfillment_order_id (FK->fulfillment_orders, UNIQUE)`, `seller_id (FK->sellers)`, `gross_amount`, `commission_rate`, `commission_amount`, `gst_on_commission`, `net_seller_payable`, `settlement_id (FK NULLABLE)`, `status (ACCRUED/SETTLED/CLAWED_BACK)`, `created_at` |
| `seller_settlements` | Payout batches | `id (PK)`, `settlement_number (UNIQUE)`, `seller_id (FK->sellers)`, `period_start`, `period_end`, `gross_total`, `commission_total`, `deductions_total`, `net_payout`, `status (DRAFT/PROCESSING/PAID/FAILED)`, `approved_by`, `created_at` |
| `seller_payouts` | Bank transfer records | `id (PK)`, `settlement_id (FK->seller_settlements)`, `seller_id`, `amount`, `utr_number`, `bank_account_masked`, `status (INITIATED/SUCCESS/FAILED)`, `paid_at` |
| `financial_ledger` | Double-entry immutable log | `id (PK)`, `entry_group_id`, `account_code`, `entity_type (PLATFORM/SELLER/CUSTOMER/TAX)`, `entity_id`, `entry_type (DEBIT/CREDIT)`, `amount DECIMAL(12,2)`, `reference_type`, `reference_id`, `description`, `created_at` |

### Domain H: Delivery Partners
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `delivery_partners` | Rider master | `id (PK)`, `user_id (FK->users, UNIQUE)`, `partner_code (UNIQUE)`, `vehicle_type (BIKE/SCOOTER/EV/CYCLE)`, `vehicle_number`, `kyc_status (PENDING/SUBMITTED/APPROVED/REJECTED)`, `is_online`, `is_busy`, `current_lat`, `current_lng`, `last_location_at`, `rating_avg`, `assigned_warehouse_id NULLABLE` |
| `delivery_partner_documents` | Rider KYC docs | `id (PK)`, `delivery_partner_id`, `doc_type (DL/RC/AADHAAR/PAN)`, `file_key`, `status`, `rejection_reason`, `reviewed_by` |
| `delivery_assignments` | Rider task dispatch | `id (PK)`, `fulfillment_order_id (FK->fulfillment_orders)`, `delivery_partner_id (FK->delivery_partners)`, `status (OFFERED/ACCEPTED/REJECTED/EXPIRED/PICKED_UP/OUT_FOR_DELIVERY/DELIVERED/FAILED)`, `offered_at`, `accepted_at`, `picked_up_at`, `delivered_at`, `cod_amount_collected` (Partial unique index on active states) |
| `delivery_status_history` | Assignment event log | `id (PK)`, `assignment_id (FK->delivery_assignments)`, `status`, `latitude`, `longitude`, `notes`, `created_at` |
| `delivery_locations` | GPS breadcrumb trail | `id (PK)`, `delivery_partner_id`, `assignment_id NULLABLE`, `latitude`, `longitude`, `recorded_at` |
| `delivery_earnings` | Rider per-trip pay | `id (PK)`, `delivery_partner_id`, `assignment_id (UNIQUE)`, `base_fee`, `distance_fee`, `surge_fee`, `incentive_bonus`, `total_earning`, `payout_status (PENDING/PAID)`, `created_at` |
| `delivery_incentives` | Milestone bonus schemes | `id (PK)`, `title`, `target_deliveries`, `bonus_amount`, `valid_from`, `valid_to`, `is_active` |

### Domain I: Support & Notifications
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `support_tickets` | Customer/Seller/Rider tickets | `id (PK)`, `ticket_number (UNIQUE)`, `requester_id (FK->users)`, `order_id (FK NULLABLE)`, `category (ORDER/PAYMENT/REFUND/DELIVERY/QUALITY/SELLER)`, `priority (LOW/MEDIUM/HIGH/URGENT)`, `status (OPEN/IN_PROGRESS/WAITING_CUSTOMER/ESCALATED/RESOLVED/CLOSED)`, `subject`, `assigned_to NULLABLE`, `sla_due_at`, `resolved_at`, `created_at` |
| `support_ticket_messages` | Public & Internal chat | `id (PK)`, `ticket_id (FK->support_tickets)`, `sender_id (FK->users)`, `message`, `is_internal_note`, `attachments JSONB`, `created_at` |
| `support_ticket_assignments` | Agent handoff history | `id (PK)`, `ticket_id`, `assigned_to`, `assigned_by`, `created_at` |
| `support_ticket_escalations` | Escalation audit | `id (PK)`, `ticket_id`, `escalated_by`, `escalated_to_role`, `reason`, `status`, `created_at` |
| `notifications` | User alert feed | `id (PK)`, `user_id (FK->users)`, `type`, `channel (IN_APP/EMAIL/SMS/PUSH)`, `title`, `body`, `action_url`, `is_read`, `read_at`, `created_at` |
| `notification_preferences` | Channel opt-in | `id (PK)`, `user_id (FK UNIQUE)`, `order_sms`, `order_email`, `promo_push`, `promo_email` |
| `notification_templates` | Reusable templates | `id (PK)`, `code (UNIQUE)`, `channel`, `subject_tpl`, `body_tpl`, `is_active` |

### Domain J: System & Audit
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `audit_logs` | Immutable governance log | `id (PK)`, `actor_id NULLABLE`, `actor_role`, `action`, `resource_type`, `resource_id`, `before_state JSONB`, `after_state JSONB`, `ip_address`, `user_agent`, `created_at` |
| `system_settings` | Platform config | `key (PK)`, `value JSONB`, `category`, `description`, `updated_by`, `updated_at` |
| `application_configurations` | Feature flags & keys status | `id (PK)`, `key (UNIQUE)`, `value_masked`, `is_secret`, `environment`, `updated_at` |

---

## 3. Critical Index Strategy
1. `warehouse_inventory (warehouse_id, available_quantity) WHERE available_quantity > 0` — Hyperlocal catalog lookup speed.
2. `warehouses (status, latitude, longitude)` — Serviceable dark store proximity search.
3. `products (approval_status, is_active, category_id)` + GIN trigram index on `products.name` for instant search suggestions.
4. `orders (user_id, created_at DESC)` & `fulfillment_orders (warehouse_id, status, created_at)`.
5. `delivery_assignments (fulfillment_order_id) WHERE status IN ('OFFERED','ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY')` — Enforces single active delivery per order.
6. `audit_logs (resource_type, resource_id, created_at DESC)` & `notifications (user_id, is_read, created_at DESC)`.

---

## 4. Applied Prisma Migrations (Verified)
- `20261210092204_init_foundation`
- `20261210094325_auth_and_rbac`
- `20261210095147_storefront_catalog_inventory_cart`
- `20261210100608_seller_kyc_commissions_settlements`
- `20261210103308_warehouse_inventory_ops`
- `20261210104235_delivery_partner_ops`
- `20261210105327_order_lifecycle_post_ops`
- `20261210110156_payments_gst_invoices_ledger`
- `20261210112402_support_tickets_and_notifications`
