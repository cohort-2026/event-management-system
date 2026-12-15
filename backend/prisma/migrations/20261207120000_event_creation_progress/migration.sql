CREATE TABLE "event_creation_progress" (
    "user_id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "event_creation_progress_pkey" PRIMARY KEY ("user_id")
);

ALTER TABLE "event_creation_progress"
    ADD CONSTRAINT "event_creation_progress_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
