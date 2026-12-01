CREATE TYPE "VendorPaymentStatus" AS ENUM ('UNPAID', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'OVERDUE');
CREATE TYPE "VendorPaymentType" AS ENUM ('SIMULATED');

ALTER TYPE "VendorInvoiceStatus" ADD VALUE 'OVERDUE';

CREATE TABLE "vendor_payments" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "vendor_id" TEXT NOT NULL,
    "payment_reference" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "status" "VendorPaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "payment_type" "VendorPaymentType" NOT NULL DEFAULT 'SIMULATED',
    "transaction_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendor_payments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "vendor_payments_invoice_id_key" ON "vendor_payments"("invoice_id");
CREATE UNIQUE INDEX "vendor_payments_payment_reference_key" ON "vendor_payments"("payment_reference");
CREATE INDEX "vendor_payments_vendor_id_status_created_at_idx" ON "vendor_payments"("vendor_id", "status", "created_at");

ALTER TABLE "vendor_payments"
ADD CONSTRAINT "vendor_payments_invoice_id_fkey"
FOREIGN KEY ("invoice_id") REFERENCES "vendor_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "vendor_payments"
ADD CONSTRAINT "vendor_payments_vendor_id_fkey"
FOREIGN KEY ("vendor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
