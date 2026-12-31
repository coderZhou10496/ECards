-- AlterTable
ALTER TABLE "assets" ADD COLUMN     "orderId" TEXT;

-- CreateTable
CREATE TABLE "material_collections" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "tokenExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "submittedAt" TIMESTAMPTZ(3),
    "confirmedAt" TIMESTAMPTZ(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "data" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "material_collections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "material_collections_orderId_key" ON "material_collections"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "material_collections_token_key" ON "material_collections"("token");

-- CreateIndex
CREATE INDEX "material_collections_tokenExpiresAt_idx" ON "material_collections"("tokenExpiresAt");

-- CreateIndex
CREATE INDEX "assets_orderId_kind_sortOrder_idx" ON "assets"("orderId", "kind", "sortOrder");

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_collections" ADD CONSTRAINT "material_collections_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
