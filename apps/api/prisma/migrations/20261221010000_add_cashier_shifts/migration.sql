-- Add cashier shifts with one shared open shift per restaurant and closing snapshots.

CREATE TYPE "CashierShiftStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TABLE "cashier_shifts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "restaurant_id" UUID NOT NULL,
  "status" "CashierShiftStatus" NOT NULL DEFAULT 'OPEN',
  "opening_cash_vnd" INTEGER NOT NULL,
  "cash_revenue_vnd" INTEGER NOT NULL DEFAULT 0,
  "transfer_revenue_vnd" INTEGER NOT NULL DEFAULT 0,
  "total_revenue_vnd" INTEGER NOT NULL DEFAULT 0,
  "expected_cash_vnd" INTEGER NOT NULL,
  "counted_cash_vnd" INTEGER,
  "cash_difference_vnd" INTEGER,
  "difference_reason" VARCHAR(200),
  "payment_count" INTEGER NOT NULL DEFAULT 0,
  "opened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "opened_by_membership_id" UUID NOT NULL,
  "closed_at" TIMESTAMPTZ(3),
  "closed_by_membership_id" UUID,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "cashier_shifts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cashier_shifts_opening_cash_nonnegative" CHECK ("opening_cash_vnd" >= 0),
  CONSTRAINT "cashier_shifts_counted_cash_nonnegative" CHECK (
    "counted_cash_vnd" IS NULL OR "counted_cash_vnd" >= 0
  ),
  CONSTRAINT "cashier_shifts_totals_nonnegative" CHECK (
    "cash_revenue_vnd" >= 0
    AND "transfer_revenue_vnd" >= 0
    AND "total_revenue_vnd" >= 0
    AND "expected_cash_vnd" >= 0
    AND "payment_count" >= 0
  ),
  CONSTRAINT "cashier_shifts_totals_match" CHECK (
    "total_revenue_vnd" = "cash_revenue_vnd" + "transfer_revenue_vnd"
    AND "expected_cash_vnd" = "opening_cash_vnd" + "cash_revenue_vnd"
  ),
  CONSTRAINT "cashier_shifts_state_check" CHECK (
    (
      "status" = 'OPEN'
      AND "closed_at" IS NULL
      AND "closed_by_membership_id" IS NULL
      AND "counted_cash_vnd" IS NULL
      AND "cash_difference_vnd" IS NULL
      AND "difference_reason" IS NULL
    )
    OR (
      "status" = 'CLOSED'
      AND "closed_at" IS NOT NULL
      AND "closed_by_membership_id" IS NOT NULL
      AND "counted_cash_vnd" IS NOT NULL
      AND "cash_difference_vnd" IS NOT NULL
      AND "cash_difference_vnd" = "counted_cash_vnd" - "expected_cash_vnd"
      AND (
        ("cash_difference_vnd" = 0 AND "difference_reason" IS NULL)
        OR (
          "cash_difference_vnd" <> 0
          AND "difference_reason" IS NOT NULL
          AND btrim("difference_reason") <> ''
        )
      )
    )
  )
);

CREATE UNIQUE INDEX "cashier_shifts_one_open_per_restaurant"
  ON "cashier_shifts"("restaurant_id") WHERE "status" = 'OPEN';
CREATE INDEX "cashier_shifts_tenant_opened_at"
  ON "cashier_shifts"("restaurant_id", "opened_at" DESC, "id" DESC);
CREATE INDEX "cashier_shifts_tenant_status_opened_at"
  ON "cashier_shifts"("restaurant_id", "status", "opened_at" DESC, "id" DESC);

ALTER TABLE "cashier_shifts" ADD CONSTRAINT "cashier_shifts_restaurant_id_fkey"
  FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "cashier_shifts" ADD CONSTRAINT "cashier_shifts_opened_by_membership_id_fkey"
  FOREIGN KEY ("opened_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "cashier_shifts" ADD CONSTRAINT "cashier_shifts_closed_by_membership_id_fkey"
  FOREIGN KEY ("closed_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
