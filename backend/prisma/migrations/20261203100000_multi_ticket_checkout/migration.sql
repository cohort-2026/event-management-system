CREATE TABLE "booking_items" (
    "id" TEXT NOT NULL,
    "booking_id" TEXT NOT NULL,
    "ticket_type_id" TEXT,
    "ticket_type_name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "booking_items_booking_id_ticket_type_id_key"
ON "booking_items"("booking_id", "ticket_type_id");

CREATE INDEX "booking_items_ticket_type_id_idx"
ON "booking_items"("ticket_type_id");

ALTER TABLE "booking_items"
ADD CONSTRAINT "booking_items_booking_id_fkey"
FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "booking_items"
ADD CONSTRAINT "booking_items_ticket_type_id_fkey"
FOREIGN KEY ("ticket_type_id") REFERENCES "event_ticket_types"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "tickets"
ADD COLUMN "booking_item_id" TEXT;

CREATE INDEX "tickets_booking_item_id_idx"
ON "tickets"("booking_item_id");

ALTER TABLE "tickets"
ADD CONSTRAINT "tickets_booking_item_id_fkey"
FOREIGN KEY ("booking_item_id") REFERENCES "booking_items"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
