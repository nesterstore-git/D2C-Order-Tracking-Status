ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'USER';

UPDATE "User"
SET "role" = 'ADMIN'
WHERE "email" IN (
  'kunwarjeet.grover@nesterstore.com',
  'abhinav@nesterstore.com',
  'devesh.singh@nesterstore.com'
);

CREATE TABLE "AccessInvite" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccessInvite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccessInvite_email_key" ON "AccessInvite"("email");
CREATE INDEX "AccessInvite_createdBy_idx" ON "AccessInvite"("createdBy");
ALTER TABLE "AccessInvite" ADD CONSTRAINT "AccessInvite_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
