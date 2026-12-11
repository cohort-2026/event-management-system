ALTER TABLE "vendor_staff_members" ADD COLUMN "checked_in_at" TIMESTAMP(3);

CREATE INDEX "vendor_staff_members_entry_pass_id_idx" ON "vendor_staff_members"("entry_pass_id");
