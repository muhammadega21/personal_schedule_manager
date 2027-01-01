CREATE TYPE "UserRole" AS ENUM ('admin', 'user');
CREATE TYPE "UserStatus" AS ENUM ('active', 'inactive');

ALTER TABLE "users"
  ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'user',
  ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'active';

UPDATE "users"
SET "role" = 'admin'
WHERE "id" = (
  SELECT "id"
  FROM "users"
  ORDER BY "created_at" ASC
  LIMIT 1
);
