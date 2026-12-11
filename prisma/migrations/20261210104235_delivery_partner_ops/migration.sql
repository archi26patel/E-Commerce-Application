-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('BICYCLE', 'TWO_WHEELER', 'EV_SCOOTER', 'VAN');

-- CreateEnum
CREATE TYPE "DeliveryDocType" AS ENUM ('DRIVING_LICENSE', 'VEHICLE_RC', 'AADHAAR', 'PAN');

-- CreateEnum
CREATE TYPE "DeliveryAssignmentStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'REJECTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "delivery_partners" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "partner_code" VARCHAR(32) NOT NULL,
    "vehicle_type" "VehicleType" NOT NULL DEFAULT 'TWO_WHEELER',
    "vehicle_number" VARCHAR(30),
    "license_number" VARCHAR(40),
    "kyc_status" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "current_lat" DECIMAL(10,7),
    "current_lng" DECIMAL(10,7),
    "last_location_at" TIMESTAMPTZ(6),
    "assigned_warehouse_id" UUID,
    "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 4.8,
    "completed_deliveries" INTEGER NOT NULL DEFAULT 0,
    "total_earnings" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "upi_id" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "delivery_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_partner_documents" (
    "id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "doc_type" "DeliveryDocType" NOT NULL,
    "file_key" VARCHAR(500) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "status" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" VARCHAR(400),
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_partner_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_assignments" (
    "id" UUID NOT NULL,
    "fulfillment_order_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "status" "DeliveryAssignmentStatus" NOT NULL DEFAULT 'OFFERED',
    "pickup_distance_km" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "delivery_distance_km" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "payout_amount" DECIMAL(10,2) NOT NULL DEFAULT 35,
    "incentive_bonus" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "rejection_reason" VARCHAR(300),
    "otp_attempts" INTEGER NOT NULL DEFAULT 0,
    "offered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMPTZ(6),
    "picked_up_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "delivery_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_status_history" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "from_status" "DeliveryAssignmentStatus",
    "to_status" "DeliveryAssignmentStatus" NOT NULL,
    "notes" VARCHAR(400),
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_locations" (
    "id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "assignment_id" UUID,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_earnings" (
    "id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "base_fee" DECIMAL(10,2) NOT NULL DEFAULT 25,
    "distance_fee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "surge_bonus" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tip_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'CREDITED',
    "earned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_earnings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_incentives" (
    "id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "milestone_target" INTEGER NOT NULL,
    "achieved_count" INTEGER NOT NULL DEFAULT 0,
    "bonus_amount" DECIMAL(10,2) NOT NULL,
    "is_unlocked" BOOLEAN NOT NULL DEFAULT false,
    "period_label" VARCHAR(60) NOT NULL,
    "unlocked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_incentives_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "delivery_partners_user_id_key" ON "delivery_partners"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_partners_partner_code_key" ON "delivery_partners"("partner_code");

-- CreateIndex
CREATE INDEX "delivery_partners_is_online_is_available_kyc_status_idx" ON "delivery_partners"("is_online", "is_available", "kyc_status");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_partner_documents_partner_id_doc_type_key" ON "delivery_partner_documents"("partner_id", "doc_type");

-- CreateIndex
CREATE INDEX "delivery_assignments_partner_id_status_created_at_idx" ON "delivery_assignments"("partner_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "delivery_assignments_fulfillment_order_id_status_idx" ON "delivery_assignments"("fulfillment_order_id", "status");

-- CreateIndex
CREATE INDEX "delivery_status_history_assignment_id_created_at_idx" ON "delivery_status_history"("assignment_id", "created_at");

-- CreateIndex
CREATE INDEX "delivery_locations_partner_id_recorded_at_idx" ON "delivery_locations"("partner_id", "recorded_at");

-- CreateIndex
CREATE INDEX "delivery_locations_assignment_id_recorded_at_idx" ON "delivery_locations"("assignment_id", "recorded_at");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_earnings_assignment_id_key" ON "delivery_earnings"("assignment_id");

-- CreateIndex
CREATE INDEX "delivery_earnings_partner_id_earned_at_idx" ON "delivery_earnings"("partner_id", "earned_at");

-- CreateIndex
CREATE INDEX "delivery_incentives_partner_id_is_unlocked_idx" ON "delivery_incentives"("partner_id", "is_unlocked");

-- AddForeignKey
ALTER TABLE "delivery_partners" ADD CONSTRAINT "delivery_partners_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_partners" ADD CONSTRAINT "delivery_partners_assigned_warehouse_id_fkey" FOREIGN KEY ("assigned_warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_partner_documents" ADD CONSTRAINT "delivery_partner_documents_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "delivery_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_assignments" ADD CONSTRAINT "delivery_assignments_fulfillment_order_id_fkey" FOREIGN KEY ("fulfillment_order_id") REFERENCES "fulfillment_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_assignments" ADD CONSTRAINT "delivery_assignments_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "delivery_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_status_history" ADD CONSTRAINT "delivery_status_history_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "delivery_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_locations" ADD CONSTRAINT "delivery_locations_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "delivery_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_locations" ADD CONSTRAINT "delivery_locations_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "delivery_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_earnings" ADD CONSTRAINT "delivery_earnings_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "delivery_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_earnings" ADD CONSTRAINT "delivery_earnings_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "delivery_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_incentives" ADD CONSTRAINT "delivery_incentives_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "delivery_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Partial Unique Index preventing concurrent active delivery assignment for the same consignment
CREATE UNIQUE INDEX "uq_active_delivery_assignment"
  ON "delivery_assignments" ("fulfillment_order_id")
  WHERE "status" IN ('OFFERED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY');

ALTER TABLE "delivery_earnings"
  ADD CONSTRAINT "chk_delivery_earning_nonneg" CHECK ("total_amount" >= 0);

ALTER TABLE "delivery_incentives"
  ADD CONSTRAINT "chk_delivery_incentive_positive" CHECK ("milestone_target" > 0 AND "bonus_amount" >= 0);
