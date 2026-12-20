-- Add SePay reconciliation, per-QR transfer codes, and explicit confirmation/close sources.

CREATE TYPE "PaymentConfirmationSource" AS ENUM ('MANUAL', 'SEPAY');
CREATE TYPE "SessionCloseSource" AS ENUM ('MANUAL', 'SEPAY');
CREATE TYPE "SepayTransactionStatus" AS ENUM ('WAITING_SERVICE', 'REVIEW', 'APPLIED', 'DISMISSED');

ALTER TABLE "sessions" ADD COLUMN "close_source" "SessionCloseSource";
UPDATE "sessions" SET "close_source" = 'MANUAL' WHERE "status" = 'CLOSED';

ALTER TABLE "sessions" DROP CONSTRAINT "sessions_closed_state_check";
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_closed_state_check" CHECK (
  (
    "status" = 'OPEN'
    AND "closed_at" IS NULL
    AND "close_reason" IS NULL
    AND "close_source" IS NULL
    AND "closed_by_membership_id" IS NULL
  )
  OR (
    "status" = 'CLOSED'
    AND "closed_at" IS NOT NULL
    AND "close_reason" IS NOT NULL
    AND (
      ("close_source" = 'MANUAL' AND "closed_by_membership_id" IS NOT NULL)
      OR (
        "close_source" = 'SEPAY'
        AND "closed_by_membership_id" IS NULL
        AND "close_reason" = 'PAYMENT_CONFIRMED'
      )
    )
  )
);

ALTER TABLE "payment_qrs"
  ADD COLUMN "transfer_code" VARCHAR(14),
  ADD COLUMN "bill_fingerprint" VARCHAR(64);

ALTER TABLE "payment_qrs" ADD CONSTRAINT "payment_qrs_transfer_identity_check" CHECK (
  ("transfer_code" IS NULL AND "bill_fingerprint" IS NULL)
  OR (
    "transfer_code" IS NOT NULL
    AND "bill_fingerprint" IS NOT NULL
    AND "transfer_code" ~ '^SQ[0-9A-F]{12}$'
    AND "bill_fingerprint" ~ '^[0-9a-f]{64}$'
  )
);

CREATE UNIQUE INDEX "payment_qrs_transfer_code_key" ON "payment_qrs"("transfer_code");
CREATE UNIQUE INDEX "payment_qrs_tenant_id_key" ON "payment_qrs"("restaurant_id", "id");

CREATE TABLE "sepay_transactions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "restaurant_id" UUID NOT NULL,
  "provider_transaction_id" BIGINT NOT NULL,
  "amount_vnd" BIGINT NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL,
  "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "gateway" TEXT NOT NULL,
  "account_last4" VARCHAR(4) NOT NULL,
  "account_matched" BOOLEAN NOT NULL DEFAULT false,
  "transfer_code" VARCHAR(14),
  "payment_qr_id" UUID,
  "status" "SepayTransactionStatus" NOT NULL DEFAULT 'REVIEW',
  "reason_code" TEXT,
  "waiting_started_at" TIMESTAMPTZ(3),
  "resolved_at" TIMESTAMPTZ(3),
  "resolved_by_membership_id" UUID,
  "resolution_note" VARCHAR(200),

  CONSTRAINT "sepay_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sepay_transactions_amount_positive" CHECK ("amount_vnd" > 0),
  CONSTRAINT "sepay_transactions_transfer_code_format" CHECK (
    "transfer_code" IS NULL OR "transfer_code" ~ '^SQ[0-9A-F]{12}$'
  ),
  CONSTRAINT "sepay_transactions_state_check" CHECK (
    (
      "status" = 'WAITING_SERVICE'
      AND "payment_qr_id" IS NOT NULL
      AND "waiting_started_at" IS NOT NULL
      AND "resolved_at" IS NULL
      AND "resolved_by_membership_id" IS NULL
      AND "resolution_note" IS NULL
    )
    OR (
      "status" = 'REVIEW'
      AND "resolved_at" IS NULL
      AND "resolved_by_membership_id" IS NULL
      AND "resolution_note" IS NULL
    )
    OR (
      "status" = 'APPLIED'
      AND "payment_qr_id" IS NOT NULL
      AND "resolved_at" IS NOT NULL
      AND (
        ("resolved_by_membership_id" IS NULL AND "resolution_note" IS NULL)
        OR (
          "resolved_by_membership_id" IS NOT NULL
          AND "resolution_note" IS NOT NULL
          AND btrim("resolution_note") <> ''
        )
      )
    )
    OR (
      "status" = 'DISMISSED'
      AND "resolved_at" IS NOT NULL
      AND "resolved_by_membership_id" IS NOT NULL
      AND "resolution_note" IS NOT NULL
      AND btrim("resolution_note") <> ''
    )
  )
);

CREATE UNIQUE INDEX "sepay_transactions_provider_transaction_id_key"
  ON "sepay_transactions"("provider_transaction_id");
CREATE UNIQUE INDEX "sepay_transactions_tenant_id_key"
  ON "sepay_transactions"("restaurant_id", "id");
CREATE INDEX "sepay_transactions_tenant_qr"
  ON "sepay_transactions"("restaurant_id", "payment_qr_id");
CREATE INDEX "sepay_transactions_tenant_status_received"
  ON "sepay_transactions"("restaurant_id", "status", "received_at");
CREATE INDEX "sepay_transactions_tenant_received"
  ON "sepay_transactions"("restaurant_id", "received_at");
CREATE INDEX "sepay_transactions_review_queue"
  ON "sepay_transactions"("restaurant_id", "received_at" DESC, "id" DESC)
  WHERE "status" = 'REVIEW';

ALTER TABLE "sepay_transactions" ADD CONSTRAINT "sepay_transactions_restaurant_id_fkey"
  FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "sepay_transactions" ADD CONSTRAINT "sepay_transactions_payment_qr_tenant_fkey"
  FOREIGN KEY ("restaurant_id", "payment_qr_id") REFERENCES "payment_qrs"("restaurant_id", "id")
  ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "sepay_transactions" ADD CONSTRAINT "sepay_transactions_resolved_by_membership_id_fkey"
  FOREIGN KEY ("resolved_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "payments"
  ADD COLUMN "confirmation_source" "PaymentConfirmationSource" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "sepay_transaction_id" UUID;
ALTER TABLE "payments" ALTER COLUMN "confirmed_by_membership_id" DROP NOT NULL;

ALTER TABLE "payments" ADD CONSTRAINT "payments_confirmation_source_check" CHECK (
  (
    "confirmation_source" = 'MANUAL'
    AND "confirmed_by_membership_id" IS NOT NULL
    AND ("method" <> 'CASH' OR "sepay_transaction_id" IS NULL)
  )
  OR (
    "confirmation_source" = 'SEPAY'
    AND "confirmed_by_membership_id" IS NULL
    AND "sepay_transaction_id" IS NOT NULL
    AND "method" = 'VIETQR'
    AND "reconciliation" = 'EXACT'
    AND "amount_due_vnd" > 0
    AND "amount_received_vnd" = "amount_due_vnd"
  )
);

CREATE UNIQUE INDEX "payments_sepay_transaction_id_key" ON "payments"("sepay_transaction_id");
ALTER TABLE "payments" ADD CONSTRAINT "payments_sepay_transaction_tenant_fkey"
  FOREIGN KEY ("restaurant_id", "sepay_transaction_id") REFERENCES "sepay_transactions"("restaurant_id", "id")
  ON DELETE RESTRICT ON UPDATE RESTRICT;
