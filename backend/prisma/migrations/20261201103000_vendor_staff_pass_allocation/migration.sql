CREATE TABLE "vendor_staff_pass_allocation_rules" (
  "stand_type" TEXT NOT NULL,
  "min_stand_area_sqm" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "max_stand_area_sqm" DECIMAL(10,2),
  "max_staff_passes" INTEGER NOT NULL,
  CONSTRAINT "vendor_staff_pass_allocation_rules_pkey" PRIMARY KEY ("stand_type", "min_stand_area_sqm"),
  CONSTRAINT "vendor_staff_pass_allocation_rules_area_check"
    CHECK ("min_stand_area_sqm" >= 0 AND ("max_stand_area_sqm" IS NULL OR "max_stand_area_sqm" > "min_stand_area_sqm")),
  CONSTRAINT "vendor_staff_pass_allocation_rules_passes_check" CHECK ("max_staff_passes" >= 0)
);

INSERT INTO "vendor_staff_pass_allocation_rules" ("stand_type", "min_stand_area_sqm", "max_stand_area_sqm", "max_staff_passes")
VALUES
  ('Standard', 0, NULL, 2),
  ('Double', 0, NULL, 4),
  ('*', 0, 9.01, 2),
  ('*', 9.01, NULL, 4);

ALTER TABLE "vendor_applications"
ADD COLUMN "allocated_staff_passes" INTEGER NOT NULL DEFAULT 2;

ALTER TABLE "vendor_applications"
ADD CONSTRAINT "vendor_applications_allocated_staff_passes_check" CHECK ("allocated_staff_passes" >= 0);

UPDATE "vendor_applications" AS application
SET "allocated_staff_passes" = GREATEST(
  CASE WHEN LOWER(application."requested_stand_type") = 'double' THEN 4 ELSE 2 END,
  (SELECT COUNT(*)::INTEGER FROM "vendor_staff_members" AS staff WHERE staff."application_id" = application."id")
);
