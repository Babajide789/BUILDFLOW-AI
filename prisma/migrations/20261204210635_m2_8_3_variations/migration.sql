-- CreateEnum
CREATE TYPE "VariationType" AS ENUM ('ADDITION', 'OMISSION');

-- CreateEnum
CREATE TYPE "VariationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VariationHistoryAction" AS ENUM ('CREATED', 'UPDATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ContractBaselineSource" AS ENUM ('COST_PLAN', 'MANUAL');

-- CreateTable
CREATE TABLE "ContractBaseline" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "originalContractValue" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "source" "ContractBaselineSource" NOT NULL,
    "sourceCostPlanId" TEXT,
    "reference" TEXT,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractBaseline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Variation" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "variationNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "reason" TEXT,
    "instructionReference" TEXT,
    "type" "VariationType" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "status" "VariationStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Variation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VariationHistory" (
    "id" TEXT NOT NULL,
    "variationId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "VariationHistoryAction" NOT NULL,
    "fromStatus" "VariationStatus",
    "toStatus" "VariationStatus",
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VariationHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContractBaseline_projectId_key" ON "ContractBaseline"("projectId");

-- CreateIndex
CREATE INDEX "ContractBaseline_confirmedById_idx" ON "ContractBaseline"("confirmedById");

-- CreateIndex
CREATE INDEX "ContractBaseline_sourceCostPlanId_idx" ON "ContractBaseline"("sourceCostPlanId");

-- CreateIndex
CREATE INDEX "Variation_projectId_idx" ON "Variation"("projectId");

-- CreateIndex
CREATE INDEX "Variation_projectId_status_idx" ON "Variation"("projectId", "status");

-- CreateIndex
CREATE INDEX "Variation_createdById_idx" ON "Variation"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "Variation_projectId_variationNumber_key" ON "Variation"("projectId", "variationNumber");

-- CreateIndex
CREATE INDEX "VariationHistory_variationId_idx" ON "VariationHistory"("variationId");

-- CreateIndex
CREATE INDEX "VariationHistory_actorId_idx" ON "VariationHistory"("actorId");

-- CreateIndex
CREATE INDEX "VariationHistory_createdAt_idx" ON "VariationHistory"("createdAt");

-- AddForeignKey
ALTER TABLE "ContractBaseline" ADD CONSTRAINT "ContractBaseline_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractBaseline" ADD CONSTRAINT "ContractBaseline_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variation" ADD CONSTRAINT "Variation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variation" ADD CONSTRAINT "Variation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariationHistory" ADD CONSTRAINT "VariationHistory_variationId_fkey" FOREIGN KEY ("variationId") REFERENCES "Variation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariationHistory" ADD CONSTRAINT "VariationHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
