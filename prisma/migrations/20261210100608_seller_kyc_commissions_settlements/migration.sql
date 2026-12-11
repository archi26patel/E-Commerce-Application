-- CreateEnum
CREATE TYPE "KycDocumentType" AS ENUM ('GST_CERT', 'PAN', 'CANCELLED_CHEQUE', 'ADDRESS_PROOF');

-- CreateEnum
CREATE TYPE "CommissionRuleType" AS ENUM ('PERCENTAGE', 'FIXED', 'HYBRID');

-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('DRAFT', 'PROCESSING', 'PAID', 'FAILED');

-- CreateTable
CREATE TABLE "seller_business_profiles" (
    "id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "legal_name" VARCHAR(200) NOT NULL,
    "trade_name" VARCHAR(150) NOT NULL,
    "business_type" VARCHAR(80) NOT NULL,
    "gstin" VARCHAR(20),
    "pan_masked" VARCHAR(20),
    "pan_encrypted" VARCHAR(500),
    "fssai_number" VARCHAR(30),
    "pickup_address" VARCHAR(400) NOT NULL,
    "state_code" VARCHAR(10) NOT NULL,
    "pincode" VARCHAR(10) NOT NULL,
    "support_email" VARCHAR(255),
    "support_phone" VARCHAR(20),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "seller_business_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_kyc_documents" (
    "id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "doc_type" "KycDocumentType" NOT NULL,
    "file_key" VARCHAR(500) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "status" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" VARCHAR(400),
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seller_kyc_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_bank_accounts" (
    "id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "account_holder_name" VARCHAR(150) NOT NULL,
    "account_number_masked" VARCHAR(40) NOT NULL,
    "account_number_encrypted" VARCHAR(500) NOT NULL,
    "ifsc_code" VARCHAR(20) NOT NULL,
    "bank_name" VARCHAR(120) NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_primary" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "seller_bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_commission_rules" (
    "id" UUID NOT NULL,
    "seller_id" UUID,
    "category_id" UUID,
    "rule_type" "CommissionRuleType" NOT NULL DEFAULT 'PERCENTAGE',
    "percentage_rate" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "fixed_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seller_commission_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_status_history" (
    "id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "from_status" "SellerStatus",
    "to_status" "SellerStatus" NOT NULL,
    "reason" VARCHAR(400),
    "changed_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seller_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_approval_history" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "from_status" "ApprovalStatus",
    "to_status" "ApprovalStatus" NOT NULL,
    "remarks" VARCHAR(400),
    "reviewed_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_approval_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_commissions" (
    "id" UUID NOT NULL,
    "fulfillment_order_id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "settlement_id" UUID,
    "gross_amount" DECIMAL(12,2) NOT NULL,
    "commission_rate" DECIMAL(5,2) NOT NULL,
    "commission_amount" DECIMAL(12,2) NOT NULL,
    "gst_on_commission" DECIMAL(12,2) NOT NULL,
    "net_seller_payable" DECIMAL(12,2) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACCRUED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seller_commissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_settlements" (
    "id" UUID NOT NULL,
    "settlement_number" VARCHAR(48) NOT NULL,
    "seller_id" UUID NOT NULL,
    "period_start" TIMESTAMPTZ(6) NOT NULL,
    "period_end" TIMESTAMPTZ(6) NOT NULL,
    "gross_total" DECIMAL(12,2) NOT NULL,
    "commission_total" DECIMAL(12,2) NOT NULL,
    "deductions_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "net_payout" DECIMAL(12,2) NOT NULL,
    "status" "SettlementStatus" NOT NULL DEFAULT 'DRAFT',
    "approved_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "seller_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_payouts" (
    "id" UUID NOT NULL,
    "settlement_id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "utr_number" VARCHAR(64),
    "bank_account_masked" VARCHAR(40) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
    "paid_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seller_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "seller_business_profiles_seller_id_key" ON "seller_business_profiles"("seller_id");

-- CreateIndex
CREATE UNIQUE INDEX "seller_kyc_documents_seller_id_doc_type_key" ON "seller_kyc_documents"("seller_id", "doc_type");

-- CreateIndex
CREATE INDEX "seller_bank_accounts_seller_id_is_primary_idx" ON "seller_bank_accounts"("seller_id", "is_primary");

-- CreateIndex
CREATE INDEX "seller_commission_rules_seller_id_category_id_is_active_idx" ON "seller_commission_rules"("seller_id", "category_id", "is_active");

-- CreateIndex
CREATE INDEX "seller_status_history_seller_id_created_at_idx" ON "seller_status_history"("seller_id", "created_at");

-- CreateIndex
CREATE INDEX "product_approval_history_product_id_created_at_idx" ON "product_approval_history"("product_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "seller_commissions_fulfillment_order_id_key" ON "seller_commissions"("fulfillment_order_id");

-- CreateIndex
CREATE INDEX "seller_commissions_seller_id_status_idx" ON "seller_commissions"("seller_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "seller_settlements_settlement_number_key" ON "seller_settlements"("settlement_number");

-- CreateIndex
CREATE INDEX "seller_settlements_seller_id_status_idx" ON "seller_settlements"("seller_id", "status");

-- CreateIndex
CREATE INDEX "seller_payouts_seller_id_paid_at_idx" ON "seller_payouts"("seller_id", "paid_at");

-- AddForeignKey
ALTER TABLE "seller_business_profiles" ADD CONSTRAINT "seller_business_profiles_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_kyc_documents" ADD CONSTRAINT "seller_kyc_documents_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_bank_accounts" ADD CONSTRAINT "seller_bank_accounts_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_commission_rules" ADD CONSTRAINT "seller_commission_rules_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_commission_rules" ADD CONSTRAINT "seller_commission_rules_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_status_history" ADD CONSTRAINT "seller_status_history_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_approval_history" ADD CONSTRAINT "product_approval_history_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_commissions" ADD CONSTRAINT "seller_commissions_fulfillment_order_id_fkey" FOREIGN KEY ("fulfillment_order_id") REFERENCES "fulfillment_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_commissions" ADD CONSTRAINT "seller_commissions_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_commissions" ADD CONSTRAINT "seller_commissions_settlement_id_fkey" FOREIGN KEY ("settlement_id") REFERENCES "seller_settlements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_settlements" ADD CONSTRAINT "seller_settlements_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_payouts" ADD CONSTRAINT "seller_payouts_settlement_id_fkey" FOREIGN KEY ("settlement_id") REFERENCES "seller_settlements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_payouts" ADD CONSTRAINT "seller_payouts_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
