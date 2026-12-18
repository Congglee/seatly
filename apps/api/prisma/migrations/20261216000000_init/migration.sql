-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RestaurantStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('OWNER', 'EMPLOYEE', 'KITCHEN');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "DiningTableStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "MenuItemStatus" AS ENUM ('ACTIVE', 'SOLD_OUT', 'HIDDEN');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "SessionCloseReason" AS ENUM ('PAYMENT_CONFIRMED', 'ABANDONED_UNPAID', 'VOIDED');

-- CreateEnum
CREATE TYPE "OrderItemStatus" AS ENUM ('PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ServiceRequestType" AS ENUM ('CALL_STAFF', 'REQUEST_BILL');

-- CreateEnum
CREATE TYPE "ServiceRequestStatus" AS ENUM ('PENDING', 'ACKNOWLEDGED', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'VIETQR');

-- CreateEnum
CREATE TYPE "ReconciliationStatus" AS ENUM ('EXACT', 'UNDERPAID', 'OVERPAID');

-- CreateEnum
CREATE TYPE "AuditEntityType" AS ENUM ('RESTAURANT_SETTINGS', 'RESTAURANT_PAYMENT_ACCOUNT', 'MEMBERSHIP', 'DINING_TABLE', 'MENU_CATEGORY', 'MENU_ITEM', 'MENU_OPTION');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'STATUS_CHANGE', 'ROTATE_QR');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(254) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "display_name" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "replaced_by_token_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(120) NOT NULL,
    "address" VARCHAR(240),
    "phone" VARCHAR(20),
    "status" "RestaurantStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_settings" (
    "restaurant_id" UUID NOT NULL,
    "kitchen_capacity" INTEGER NOT NULL DEFAULT 2,
    "kitchen_buffer_minutes" INTEGER NOT NULL DEFAULT 5,
    "crowded_item_threshold" INTEGER NOT NULL DEFAULT 20,
    "crowded_wait_minutes" INTEGER NOT NULL DEFAULT 15,
    "session_warning_minutes" INTEGER NOT NULL DEFAULT 90,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_settings_pkey" PRIMARY KEY ("restaurant_id")
);

-- CreateTable
CREATE TABLE "restaurant_limits" (
    "restaurant_id" UUID NOT NULL,
    "max_tables" INTEGER NOT NULL DEFAULT 30,
    "max_menu_items" INTEGER NOT NULL DEFAULT 60,
    "max_staff" INTEGER NOT NULL DEFAULT 8,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_limits_pkey" PRIMARY KEY ("restaurant_id")
);

-- CreateTable
CREATE TABLE "restaurant_payment_accounts" (
    "restaurant_id" UUID NOT NULL,
    "bank_bin" VARCHAR(6) NOT NULL,
    "account_number" VARCHAR(19) NOT NULL,
    "account_holder_name" VARCHAR(120) NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_payment_accounts_pkey" PRIMARY KEY ("restaurant_id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "restaurant_id" UUID NOT NULL,
    "role" "StaffRole" NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dining_tables" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "capacity" INTEGER,
    "qr_token" VARCHAR(64) NOT NULL,
    "status" "DiningTableStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dining_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "price_vnd" INTEGER NOT NULL,
    "prep_minutes" INTEGER NOT NULL,
    "status" "MenuItemStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_options" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "menu_item_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "table_id" UUID NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'OPEN',
    "guest_display_name" VARCHAR(50),
    "payment_reference" VARCHAR(20) NOT NULL,
    "opened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "opened_by_type" VARCHAR(20) NOT NULL,
    "opened_by_membership_id" UUID,
    "closed_at" TIMESTAMPTZ(3),
    "close_reason" "SessionCloseReason",
    "closed_by_membership_id" UUID,
    "close_note" VARCHAR(200),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_table_moves" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "from_table_id" UUID NOT NULL,
    "to_table_id" UUID NOT NULL,
    "moved_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moved_by_membership_id" UUID NOT NULL,

    CONSTRAINT "session_table_moves_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "created_by_membership_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "menu_item_id" UUID NOT NULL,
    "name_snapshot" VARCHAR(120) NOT NULL,
    "unit_price_vnd" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "note" VARCHAR(200),
    "option_set_key" VARCHAR(64) NOT NULL,
    "status" "OrderItemStatus" NOT NULL DEFAULT 'PENDING',
    "prep_minutes" INTEGER NOT NULL,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "is_rushed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item_options" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_item_id" UUID NOT NULL,
    "option_id" UUID NOT NULL,
    "option_name_snapshot" VARCHAR(80) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_item_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item_status_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "from_status" "OrderItemStatus",
    "to_status" "OrderItemStatus" NOT NULL,
    "actor_type" VARCHAR(20) NOT NULL,
    "actor_membership_id" UUID,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" VARCHAR(200),

    CONSTRAINT "order_item_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "type" "ServiceRequestType" NOT NULL,
    "status" "ServiceRequestStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_at" TIMESTAMPTZ(3),
    "acknowledged_by_membership_id" UUID,
    "closed_at" TIMESTAMPTZ(3),
    "closed_by_membership_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount_due_vnd" INTEGER NOT NULL,
    "amount_received_vnd" INTEGER NOT NULL,
    "reconciliation" "ReconciliationStatus" NOT NULL,
    "reconciliation_note" VARCHAR(200),
    "confirmed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_by_membership_id" UUID NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_qrs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "amount_vnd" INTEGER NOT NULL,
    "payload" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invalidated_at" TIMESTAMPTZ(3),

    CONSTRAINT "payment_qrs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "actor_membership_id" UUID NOT NULL,
    "actor_role" "StaffRole" NOT NULL,
    "entity_type" "AuditEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_replaced_by_token_id_key" ON "refresh_tokens"("replaced_by_token_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_expiry" ON "refresh_tokens"("user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_user_id_key" ON "memberships"("user_id");

-- CreateIndex
CREATE INDEX "memberships_tenant_role" ON "memberships"("restaurant_id", "role", "status");

-- CreateIndex
CREATE INDEX "memberships_tenant_status" ON "memberships"("restaurant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "dining_tables_qr_token_key" ON "dining_tables"("qr_token");

-- CreateIndex
CREATE INDEX "dining_tables_tenant_status" ON "dining_tables"("restaurant_id", "status");

-- CreateIndex
CREATE INDEX "menu_categories_tenant" ON "menu_categories"("restaurant_id");

-- CreateIndex
CREATE INDEX "menu_items_tenant_status" ON "menu_items"("restaurant_id", "status");

-- CreateIndex
CREATE INDEX "menu_items_tenant_category" ON "menu_items"("restaurant_id", "category_id");

-- CreateIndex
CREATE INDEX "menu_options_item_active" ON "menu_options"("menu_item_id", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_payment_reference_key" ON "sessions"("payment_reference");

-- CreateIndex
CREATE INDEX "sessions_tenant_status" ON "sessions"("restaurant_id", "status");

-- CreateIndex
CREATE INDEX "sessions_table_status" ON "sessions"("table_id", "status");

-- CreateIndex
CREATE INDEX "sessions_tenant_closed_at" ON "sessions"("restaurant_id", "closed_at");

-- CreateIndex
CREATE INDEX "session_table_moves_session_time" ON "session_table_moves"("session_id", "moved_at");

-- CreateIndex
CREATE INDEX "order_batches_session_time" ON "order_batches"("session_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "order_batches_session_idempotency_key" ON "order_batches"("session_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "order_items_session_status" ON "order_items"("session_id", "status");

-- CreateIndex
CREATE INDEX "order_items_batch" ON "order_items"("batch_id");

-- CreateIndex
CREATE INDEX "order_items_menu_item" ON "order_items"("menu_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_item_options_item_option_key" ON "order_item_options"("order_item_id", "option_id");

-- CreateIndex
CREATE INDEX "order_item_status_history_item_time" ON "order_item_status_history"("order_item_id", "occurred_at");

-- CreateIndex
CREATE INDEX "order_item_status_history_tenant_time" ON "order_item_status_history"("restaurant_id", "occurred_at");

-- CreateIndex
CREATE INDEX "service_requests_open_queue" ON "service_requests"("restaurant_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "service_requests_session_type_status" ON "service_requests"("session_id", "type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payments_session_id_key" ON "payments"("session_id");

-- CreateIndex
CREATE INDEX "payments_revenue_by_day" ON "payments"("restaurant_id", "confirmed_at");

-- CreateIndex
CREATE INDEX "payments_tenant_reconciliation" ON "payments"("restaurant_id", "reconciliation");

-- CreateIndex
CREATE UNIQUE INDEX "payment_qrs_session_version_key" ON "payment_qrs"("session_id", "version");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_time" ON "audit_logs"("restaurant_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_time" ON "audit_logs"("entity_type", "entity_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replaced_by_token_id_fkey" FOREIGN KEY ("replaced_by_token_id") REFERENCES "refresh_tokens"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "restaurant_settings" ADD CONSTRAINT "restaurant_settings_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "restaurant_limits" ADD CONSTRAINT "restaurant_limits_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "restaurant_payment_accounts" ADD CONSTRAINT "restaurant_payment_accounts_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "menu_categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_options" ADD CONSTRAINT "menu_options_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_options" ADD CONSTRAINT "menu_options_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "dining_tables"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_opened_by_membership_id_fkey" FOREIGN KEY ("opened_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_closed_by_membership_id_fkey" FOREIGN KEY ("closed_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "session_table_moves" ADD CONSTRAINT "session_table_moves_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "session_table_moves" ADD CONSTRAINT "session_table_moves_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "session_table_moves" ADD CONSTRAINT "session_table_moves_from_table_id_fkey" FOREIGN KEY ("from_table_id") REFERENCES "dining_tables"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "session_table_moves" ADD CONSTRAINT "session_table_moves_to_table_id_fkey" FOREIGN KEY ("to_table_id") REFERENCES "dining_tables"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "session_table_moves" ADD CONSTRAINT "session_table_moves_moved_by_membership_id_fkey" FOREIGN KEY ("moved_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_batches" ADD CONSTRAINT "order_batches_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_batches" ADD CONSTRAINT "order_batches_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_batches" ADD CONSTRAINT "order_batches_created_by_membership_id_fkey" FOREIGN KEY ("created_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "order_batches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_options" ADD CONSTRAINT "order_item_options_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_options" ADD CONSTRAINT "order_item_options_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "menu_options"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_status_history" ADD CONSTRAINT "order_item_status_history_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_status_history" ADD CONSTRAINT "order_item_status_history_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_status_history" ADD CONSTRAINT "order_item_status_history_actor_membership_id_fkey" FOREIGN KEY ("actor_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_acknowledged_by_membership_id_fkey" FOREIGN KEY ("acknowledged_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_closed_by_membership_id_fkey" FOREIGN KEY ("closed_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_confirmed_by_membership_id_fkey" FOREIGN KEY ("confirmed_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payment_qrs" ADD CONSTRAINT "payment_qrs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payment_qrs" ADD CONSTRAINT "payment_qrs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_membership_id_fkey" FOREIGN KEY ("actor_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- Custom constraints and partial indexes not represented in Prisma schema

-- Check constraints
ALTER TABLE "users" ADD CONSTRAINT "users_email_normalized" CHECK ("email" = lower(btrim("email")));

ALTER TABLE "restaurant_settings" ADD CONSTRAINT "restaurant_settings_session_warning_range" CHECK ("session_warning_minutes" BETWEEN 1 AND 1440);
ALTER TABLE "restaurant_settings" ADD CONSTRAINT "restaurant_settings_ranges" CHECK (
  "kitchen_capacity" >= 1
  AND "kitchen_buffer_minutes" >= 0
  AND "crowded_item_threshold" >= 1
  AND "crowded_wait_minutes" >= 1
);

ALTER TABLE "restaurant_limits" ADD CONSTRAINT "restaurant_limits_positive" CHECK (
  "max_tables" > 0
  AND "max_menu_items" > 0
  AND "max_staff" > 0
);

ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_capacity_positive" CHECK ("capacity" IS NULL OR "capacity" > 0);

ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_values" CHECK ("price_vnd" >= 0 AND "prep_minutes" > 0);
ALTER TABLE "menu_options" ADD CONSTRAINT "menu_options_sort_order" CHECK ("sort_order" >= 0);

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_payment_reference_length" CHECK (char_length("payment_reference") BETWEEN 6 AND 20);
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_payment_reference_format" CHECK ("payment_reference" ~ '^SL[0-9A-F]{12}$');
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_opened_actor_check" CHECK (
  ("opened_by_type" = 'GUEST' AND "opened_by_membership_id" IS NULL)
  OR ("opened_by_type" IN ('OWNER', 'EMPLOYEE') AND "opened_by_membership_id" IS NOT NULL)
);
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_closed_state_check" CHECK (
  ("status" = 'OPEN' AND "closed_at" IS NULL AND "close_reason" IS NULL AND "closed_by_membership_id" IS NULL)
  OR (
    "status" = 'CLOSED'
    AND "closed_at" IS NOT NULL
    AND "close_reason" IS NOT NULL
    AND "closed_by_membership_id" IS NOT NULL
  )
);
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_voided_note_check" CHECK (
  "close_reason" IS DISTINCT FROM 'VOIDED'
  OR ("close_note" IS NOT NULL AND btrim("close_note") <> '')
);

ALTER TABLE "session_table_moves" ADD CONSTRAINT "session_table_moves_distinct_tables" CHECK ("from_table_id" <> "to_table_id");

ALTER TABLE "order_items" ADD CONSTRAINT "order_items_values" CHECK (
  "quantity" > 0
  AND "unit_price_vnd" >= 0
  AND "prep_minutes" > 0
);

ALTER TABLE "order_item_options" ADD CONSTRAINT "order_item_options_sort_order" CHECK ("sort_order" >= 0);

ALTER TABLE "order_item_status_history" ADD CONSTRAINT "order_item_status_history_changed" CHECK (
  "from_status" IS NULL OR "from_status" <> "to_status"
);
ALTER TABLE "order_item_status_history" ADD CONSTRAINT "order_item_status_history_actor_check" CHECK (
  ("actor_type" = 'GUEST' AND "actor_membership_id" IS NULL)
  OR ("actor_type" IN ('OWNER', 'EMPLOYEE', 'KITCHEN') AND "actor_membership_id" IS NOT NULL)
);
ALTER TABLE "order_item_status_history" ADD CONSTRAINT "order_item_status_history_reason_check" CHECK (
  NOT (
    "to_status" IN ('REJECTED', 'CANCELLED')
    AND "actor_type" <> 'GUEST'
    AND ("note" IS NULL OR btrim("note") = '')
  )
);

ALTER TABLE "payments" ADD CONSTRAINT "payments_amounts" CHECK (
  "amount_due_vnd" >= 0 AND "amount_received_vnd" >= 0
);
ALTER TABLE "payments" ADD CONSTRAINT "payments_reconciliation_check" CHECK (
  ("reconciliation" = 'EXACT' AND "amount_received_vnd" = "amount_due_vnd")
  OR ("reconciliation" = 'UNDERPAID' AND "amount_received_vnd" < "amount_due_vnd")
  OR ("reconciliation" = 'OVERPAID' AND "amount_received_vnd" > "amount_due_vnd")
);
ALTER TABLE "payments" ADD CONSTRAINT "payments_reconciliation_note_check" CHECK (
  ("reconciliation" = 'EXACT' AND "reconciliation_note" IS NULL)
  OR (
    "reconciliation" IN ('UNDERPAID', 'OVERPAID')
    AND "reconciliation_note" IS NOT NULL
    AND btrim("reconciliation_note") <> ''
  )
);

ALTER TABLE "payment_qrs" ADD CONSTRAINT "payment_qrs_version_positive" CHECK (
  "version" >= 1 AND "amount_vnd" > 0
);

ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replacement_check" CHECK (
  "replaced_by_token_id" IS NULL
  OR ("revoked_at" IS NOT NULL AND "replaced_by_token_id" <> "id")
);

-- Partial unique indexes
CREATE UNIQUE INDEX "sessions_one_open_per_table" ON "sessions" ("table_id") WHERE "status" = 'OPEN';

CREATE UNIQUE INDEX "service_requests_one_open_per_type" ON "service_requests" ("session_id", "type")
WHERE "status" IN ('PENDING', 'ACKNOWLEDGED');

CREATE UNIQUE INDEX "payment_qrs_one_active" ON "payment_qrs" ("session_id") WHERE "invalidated_at" IS NULL;

CREATE UNIQUE INDEX "memberships_one_active_owner" ON "memberships" ("restaurant_id")
WHERE "role" = 'OWNER' AND "status" = 'ACTIVE';

CREATE UNIQUE INDEX "dining_tables_active_name" ON "dining_tables" ("restaurant_id", lower(btrim("name")))
WHERE "status" = 'ACTIVE';

-- Partial operational index
CREATE INDEX "order_items_kitchen_queue" ON "order_items" ("restaurant_id", "due_at", "created_at")
WHERE "status" IN ('PENDING', 'ACCEPTED', 'PREPARING');
