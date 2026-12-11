-- CreateEnum
CREATE TYPE "PostOrderRequestStatus" AS ENUM ('REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED', 'QC_PASSED', 'QC_FAILED', 'COMPLETED', 'REJECTED');

-- AlterTable
ALTER TABLE "fulfillment_orders" ADD COLUMN     "delivery_otp_encrypted" VARCHAR(500);

-- CreateTable
CREATE TABLE "coupon_usage" (
    "id" UUID NOT NULL,
    "coupon_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "discount_applied" DECIMAL(12,2) NOT NULL,
    "used_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coupon_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_cancellations" (
    "id" UUID NOT NULL,
    "parent_order_id" UUID NOT NULL,
    "fulfillment_order_id" UUID,
    "requested_by" UUID NOT NULL,
    "reason" VARCHAR(400) NOT NULL,
    "status" "PostOrderRequestStatus" NOT NULL DEFAULT 'APPROVED',
    "refund_initiated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_requests" (
    "id" UUID NOT NULL,
    "parent_order_id" UUID NOT NULL,
    "fulfillment_order_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "description" VARCHAR(600),
    "status" "PostOrderRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "refund_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "qc_notes" VARCHAR(400),
    "reviewed_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "return_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replacement_requests" (
    "id" UUID NOT NULL,
    "parent_order_id" UUID NOT NULL,
    "fulfillment_order_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reason" VARCHAR(400) NOT NULL,
    "status" "PostOrderRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "replacement_order_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "replacement_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coupon_usage_coupon_id_user_id_idx" ON "coupon_usage"("coupon_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_usage_coupon_id_order_id_key" ON "coupon_usage"("coupon_id", "order_id");

-- CreateIndex
CREATE INDEX "order_cancellations_parent_order_id_idx" ON "order_cancellations"("parent_order_id");

-- CreateIndex
CREATE INDEX "return_requests_user_id_status_idx" ON "return_requests"("user_id", "status");

-- CreateIndex
CREATE INDEX "replacement_requests_user_id_status_idx" ON "replacement_requests"("user_id", "status");

-- AddForeignKey
ALTER TABLE "coupon_usage" ADD CONSTRAINT "coupon_usage_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_cancellations" ADD CONSTRAINT "order_cancellations_parent_order_id_fkey" FOREIGN KEY ("parent_order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_cancellations" ADD CONSTRAINT "order_cancellations_fulfillment_order_id_fkey" FOREIGN KEY ("fulfillment_order_id") REFERENCES "fulfillment_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_parent_order_id_fkey" FOREIGN KEY ("parent_order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_fulfillment_order_id_fkey" FOREIGN KEY ("fulfillment_order_id") REFERENCES "fulfillment_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_requests" ADD CONSTRAINT "replacement_requests_parent_order_id_fkey" FOREIGN KEY ("parent_order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_requests" ADD CONSTRAINT "replacement_requests_fulfillment_order_id_fkey" FOREIGN KEY ("fulfillment_order_id") REFERENCES "fulfillment_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
