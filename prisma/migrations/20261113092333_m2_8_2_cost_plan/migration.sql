-- CreateTable
CREATE TABLE "CostPlan" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sourceBoqId" TEXT NOT NULL,
    "sourceBoqName" TEXT NOT NULL,
    "preliminariesRate" DECIMAL(5,4) NOT NULL,
    "contingencyRate" DECIMAL(5,4) NOT NULL,
    "vatRate" DECIMAL(5,4) NOT NULL,
    "measuredSubtotal" DECIMAL(18,2) NOT NULL,
    "preliminariesAmount" DECIMAL(18,2) NOT NULL,
    "contingencyAmount" DECIMAL(18,2) NOT NULL,
    "subtotal02" DECIMAL(18,2) NOT NULL,
    "vatAmount" DECIMAL(18,2) NOT NULL,
    "finalContractSum" DECIMAL(18,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CostPlanSection" (
    "id" TEXT NOT NULL,
    "costPlanId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostPlanSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CostPlanItem" (
    "id" TEXT NOT NULL,
    "costPlanSectionId" TEXT NOT NULL,
    "sourceBoqItemId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "unit" "BoqUnit" NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "rate" DECIMAL(18,2) NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "status" "BoqItemStatus" NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostPlanItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CostPlan_projectId_key" ON "CostPlan"("projectId");

-- CreateIndex
CREATE INDEX "CostPlan_projectId_idx" ON "CostPlan"("projectId");

-- CreateIndex
CREATE INDEX "CostPlan_sourceBoqId_idx" ON "CostPlan"("sourceBoqId");

-- CreateIndex
CREATE INDEX "CostPlanSection_costPlanId_idx" ON "CostPlanSection"("costPlanId");

-- CreateIndex
CREATE INDEX "CostPlanSection_costPlanId_sortOrder_idx" ON "CostPlanSection"("costPlanId", "sortOrder");

-- CreateIndex
CREATE INDEX "CostPlanItem_costPlanSectionId_idx" ON "CostPlanItem"("costPlanSectionId");

-- CreateIndex
CREATE INDEX "CostPlanItem_costPlanSectionId_sortOrder_idx" ON "CostPlanItem"("costPlanSectionId", "sortOrder");

-- CreateIndex
CREATE INDEX "CostPlanItem_sourceBoqItemId_idx" ON "CostPlanItem"("sourceBoqItemId");

-- AddForeignKey
ALTER TABLE "CostPlan" ADD CONSTRAINT "CostPlan_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostPlanSection" ADD CONSTRAINT "CostPlanSection_costPlanId_fkey" FOREIGN KEY ("costPlanId") REFERENCES "CostPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostPlanItem" ADD CONSTRAINT "CostPlanItem_costPlanSectionId_fkey" FOREIGN KEY ("costPlanSectionId") REFERENCES "CostPlanSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
