ALTER TABLE "tickets"
  ADD COLUMN "checked_in_by_id" TEXT;

CREATE INDEX "tickets_checked_in_by_id_idx" ON "tickets"("checked_in_by_id");

ALTER TABLE "tickets"
  ADD CONSTRAINT "tickets_checked_in_by_id_fkey"
  FOREIGN KEY ("checked_in_by_id") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
