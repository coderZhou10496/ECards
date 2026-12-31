-- AlterTable
ALTER TABLE "material_collections" ADD COLUMN     "formKey" VARCHAR(24) NOT NULL DEFAULT 'LOVE';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "formKey" VARCHAR(24),
ADD COLUMN     "templateCode" VARCHAR(48);
