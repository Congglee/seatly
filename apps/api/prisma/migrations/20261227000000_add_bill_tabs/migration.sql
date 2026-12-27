-- Add bill tabs under table sessions, move billing ownership to tabs, and backfill
-- existing session-scoped data into one default tab per session.

CREATE TABLE "bill_tabs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "label" VARCHAR(50) NOT NULL,
    "payment_reference" VARCHAR(20) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'OPEN',
    "opened_by_type" VARCHAR(20) NOT NULL,
    "opened_by_membership_id" UUID,
    "opened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMPTZ(3),
    "close_reason" "SessionCloseReason",
    "close_source" "SessionCloseSource",
    "closed_by_membership_id" UUID,
    "close_note" VARCHAR(200),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_tabs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bill_tabs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "bill_tabs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "bill_tabs_opened_by_membership_id_fkey" FOREIGN KEY ("opened_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "bill_tabs_closed_by_membership_id_fkey" FOREIGN KEY ("closed_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "bill_tabs_payment_reference_key" ON "bill_tabs"("payment_reference");
CREATE UNIQUE INDEX "bill_tabs_session_number_key" ON "bill_tabs"("session_id", "number");
CREATE UNIQUE INDEX "bill_tabs_session_id_key" ON "bill_tabs"("session_id", "id");
CREATE UNIQUE INDEX "bill_tabs_tenant_id_key" ON "bill_tabs"("restaurant_id", "id");
CREATE INDEX "bill_tabs_tenant_status" ON "bill_tabs"("restaurant_id", "status");
CREATE INDEX "bill_tabs_session_status" ON "bill_tabs"("session_id", "status");
CREATE INDEX "bill_tabs_tenant_closed_at" ON "bill_tabs"("restaurant_id", "closed_at");

ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_number_positive" CHECK ("number" > 0);
ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_label_check" CHECK (char_length(btrim("label")) BETWEEN 1 AND 50);
ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_payment_reference_length" CHECK (char_length("payment_reference") BETWEEN 6 AND 20);
ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_payment_reference_format" CHECK ("payment_reference" ~ '^SL[0-9A-F]{12}$');
ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_opened_actor_check" CHECK (
    ("opened_by_type" = 'GUEST' AND "opened_by_membership_id" IS NULL)
    OR ("opened_by_type" IN ('OWNER', 'EMPLOYEE') AND "opened_by_membership_id" IS NOT NULL)
);
ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_closed_state_check" CHECK (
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
ALTER TABLE "bill_tabs" ADD CONSTRAINT "bill_tabs_voided_note_check" CHECK (
    "close_reason" IS DISTINCT FROM 'VOIDED'
    OR ("close_note" IS NOT NULL AND btrim("close_note") <> '')
);

CREATE TABLE "order_item_tab_moves" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "restaurant_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "from_tab_id" UUID NOT NULL,
    "to_tab_id" UUID NOT NULL,
    "moved_by_membership_id" UUID NOT NULL,
    "moved_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_item_tab_moves_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_item_tab_moves_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "order_item_tab_moves_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "order_item_tab_moves_from_tab_id_fkey" FOREIGN KEY ("from_tab_id") REFERENCES "bill_tabs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "order_item_tab_moves_to_tab_id_fkey" FOREIGN KEY ("to_tab_id") REFERENCES "bill_tabs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "order_item_tab_moves_moved_by_membership_id_fkey" FOREIGN KEY ("moved_by_membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "order_item_tab_moves_distinct_tabs" CHECK ("from_tab_id" <> "to_tab_id")
);

CREATE INDEX "order_item_tab_moves_item_time" ON "order_item_tab_moves"("order_item_id", "moved_at");
CREATE INDEX "order_item_tab_moves_tenant_time" ON "order_item_tab_moves"("restaurant_id", "moved_at");

ALTER TABLE "order_items" ADD COLUMN "tab_id" UUID;
ALTER TABLE "service_requests" ADD COLUMN "tab_id" UUID;
ALTER TABLE "payments" ADD COLUMN "tab_id" UUID;
ALTER TABLE "payment_qrs" ADD COLUMN "tab_id" UUID;

-- One default tab per existing session. Preserve a custom session display name
-- as the tab label, while the session label becomes the table name.
INSERT INTO "bill_tabs" (
    "restaurant_id",
    "session_id",
    "number",
    "label",
    "payment_reference",
    "status",
    "opened_by_type",
    "opened_by_membership_id",
    "opened_at",
    "closed_at",
    "close_reason",
    "close_source",
    "closed_by_membership_id",
    "close_note",
    "updated_at"
)
SELECT
    s."restaurant_id",
    s."id",
    1,
    CASE
        WHEN btrim(coalesce(s."guest_display_name", '')) <> ''
            AND lower(btrim(s."guest_display_name")) <> lower(btrim(dt."name"))
            THEN left(btrim(s."guest_display_name"), 50)
        ELSE 'Nhóm 1'
    END,
    s."payment_reference",
    s."status",
    s."opened_by_type",
    s."opened_by_membership_id",
    s."opened_at",
    s."closed_at",
    s."close_reason",
    s."close_source",
    s."closed_by_membership_id",
    s."close_note",
    s."updated_at"
FROM "sessions" s
INNER JOIN "dining_tables" dt ON dt."id" = s."table_id";

UPDATE "sessions" s
SET "guest_display_name" = dt."name"
FROM "dining_tables" dt
WHERE dt."id" = s."table_id";

UPDATE "order_items" oi
SET "tab_id" = bt."id"
FROM "bill_tabs" bt
WHERE bt."session_id" = oi."session_id" AND bt."number" = 1;

UPDATE "payments" p
SET "tab_id" = bt."id"
FROM "bill_tabs" bt
WHERE bt."session_id" = p."session_id" AND bt."number" = 1;

UPDATE "payment_qrs" q
SET "tab_id" = bt."id"
FROM "bill_tabs" bt
WHERE bt."session_id" = q."session_id" AND bt."number" = 1;

UPDATE "service_requests" sr
SET "tab_id" = bt."id"
FROM "bill_tabs" bt
WHERE bt."session_id" = sr."session_id" AND bt."number" = 1 AND sr."type" = 'REQUEST_BILL';

ALTER TABLE "order_items" ALTER COLUMN "tab_id" SET NOT NULL;
ALTER TABLE "payments" ALTER COLUMN "tab_id" SET NOT NULL;
ALTER TABLE "payment_qrs" ALTER COLUMN "tab_id" SET NOT NULL;

ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tab_id_fkey" FOREIGN KEY ("tab_id") REFERENCES "bill_tabs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_session_tab_fkey" FOREIGN KEY ("session_id", "tab_id") REFERENCES "bill_tabs"("session_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "order_items_tab_status" ON "order_items"("tab_id", "status");

ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_tab_id_fkey" FOREIGN KEY ("tab_id") REFERENCES "bill_tabs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_session_tab_fkey" FOREIGN KEY ("session_id", "tab_id") REFERENCES "bill_tabs"("session_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_tab_scope_check" CHECK (
    ("type" = 'CALL_STAFF' AND "tab_id" IS NULL)
    OR ("type" = 'REQUEST_BILL' AND "tab_id" IS NOT NULL)
);
CREATE INDEX "service_requests_tab_type_status" ON "service_requests"("tab_id", "type", "status");
DROP INDEX "service_requests_one_open_per_type";
CREATE UNIQUE INDEX "service_requests_one_open_call_staff_per_session" ON "service_requests"("session_id")
WHERE "type" = 'CALL_STAFF' AND "status" IN ('PENDING', 'ACKNOWLEDGED');
CREATE UNIQUE INDEX "service_requests_one_open_request_bill_per_tab" ON "service_requests"("tab_id")
WHERE "type" = 'REQUEST_BILL' AND "status" IN ('PENDING', 'ACKNOWLEDGED');

DROP INDEX "payments_session_id_key";
ALTER TABLE "payments" ADD CONSTRAINT "payments_tab_id_fkey" FOREIGN KEY ("tab_id") REFERENCES "bill_tabs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "payments" ADD CONSTRAINT "payments_session_tab_fkey" FOREIGN KEY ("session_id", "tab_id") REFERENCES "bill_tabs"("session_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "payments_tab_id_key" ON "payments"("tab_id");

DROP INDEX "payment_qrs_session_version_key";
DROP INDEX "payment_qrs_one_active";
ALTER TABLE "payment_qrs" ADD CONSTRAINT "payment_qrs_tab_id_fkey" FOREIGN KEY ("tab_id") REFERENCES "bill_tabs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "payment_qrs" ADD CONSTRAINT "payment_qrs_session_tab_fkey" FOREIGN KEY ("session_id", "tab_id") REFERENCES "bill_tabs"("session_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "payment_qrs_tab_version_key" ON "payment_qrs"("tab_id", "version");
CREATE INDEX "payment_qrs_tab_active" ON "payment_qrs"("tab_id", "invalidated_at");
CREATE UNIQUE INDEX "payment_qrs_one_active" ON "payment_qrs"("tab_id") WHERE "invalidated_at" IS NULL;

ALTER TABLE "sessions" DROP CONSTRAINT "sessions_payment_reference_length";
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_payment_reference_format";
DROP INDEX "sessions_payment_reference_key";
ALTER TABLE "sessions" DROP COLUMN "payment_reference";
