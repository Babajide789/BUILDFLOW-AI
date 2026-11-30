import { Prisma } from "@/generated/prisma/client"
import { COST_PLAN_RATES } from "@/lib/types/cost-plan"

export interface CostPlanCalculationInput {
  quantity: Prisma.Decimal
  rate: Prisma.Decimal
}

export interface CostPlanCalculation {
  measuredSubtotal: Prisma.Decimal
  preliminariesAmount: Prisma.Decimal
  contingencyAmount: Prisma.Decimal
  subtotal02: Prisma.Decimal
  vatAmount: Prisma.Decimal
  finalContractSum: Prisma.Decimal
}

function money(value: Prisma.Decimal) {
  return value.toDecimalPlaces(2)
}

export function calculateCostPlan(
  items: CostPlanCalculationInput[],
): CostPlanCalculation {
  const measuredSubtotal = money(
    items.reduce(
      (sum, item) =>
        sum.plus(item.quantity.mul(item.rate).toDecimalPlaces(2)),
      new Prisma.Decimal(0),
    ),
  )

  const preliminariesAmount = money(
    measuredSubtotal.mul(COST_PLAN_RATES.preliminaries),
  )

  const contingencyAmount = money(
    measuredSubtotal.mul(COST_PLAN_RATES.contingency),
  )

  const subtotal02 = money(
    measuredSubtotal
      .plus(preliminariesAmount)
      .plus(contingencyAmount),
  )

  const vatAmount = money(
    subtotal02.mul(COST_PLAN_RATES.vat),
  )

  const finalContractSum = money(
    subtotal02.plus(vatAmount),
  )

  return {
    measuredSubtotal,
    preliminariesAmount,
    contingencyAmount,
    subtotal02,
    vatAmount,
    finalContractSum,
  }
}
