-- Track per-adaptation image generation cost and count for analytics + audit.
-- AlterTable
ALTER TABLE "Adaptation" ADD COLUMN     "generatedImageCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "imageGenerationCostUsd" DECIMAL(10,4);
