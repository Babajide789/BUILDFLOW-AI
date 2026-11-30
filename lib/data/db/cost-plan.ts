import { Prisma } from "@/generated/prisma/client"

import { prisma } from "@/lib/db/prisma"
import { calculateCostPlan } from "@/lib/cost-plan/calculator"
import type {
  CostPlan,
  CostPlanItem,
  CostPlanSection,
} from "@/lib/types/cost-plan"

function mapItem(
  item: Prisma.CostPlanItemGetPayload<Record<string, never>>,
): CostPlanItem {
  return {
    id: item.id,
    sourceBoqItemId: item.sourceBoqItemId,
    sectionId: item.costPlanSectionId,
    itemCode: item.itemCode,
    description: item.description,
    unit: item.unit.toLowerCase() as CostPlanItem["unit"],
    quantity: item.quantity.toNumber(),
    rate: item.rate.toNumber(),
    amount: item.amount.toNumber(),
    status: item.status.toLowerCase() as CostPlanItem["status"],
    sortOrder: item.sortOrder,
  }
}

function mapCostPlan(
  plan: Prisma.CostPlanGetPayload<{
    include: { sections: { include: { items: true } } }
  }>,
): CostPlan {
  return {
    id: plan.id,
    projectId: plan.projectId,
    sourceBoqId: plan.sourceBoqId,
    sourceBoqName: plan.sourceBoqName,
    preliminariesRate: plan.preliminariesRate.toNumber(),
    contingencyRate: plan.contingencyRate.toNumber(),
    vatRate: plan.vatRate.toNumber(),
    measuredSubtotal: plan.measuredSubtotal.toNumber(),
    preliminariesAmount: plan.preliminariesAmount.toNumber(),
    contingencyAmount: plan.contingencyAmount.toNumber(),
    subtotal02: plan.subtotal02.toNumber(),
    vatAmount: plan.vatAmount.toNumber(),
    finalContractSum: plan.finalContractSum.toNumber(),
    sections: plan.sections.map(
      (section): CostPlanSection => ({
        id: section.id,
        name: section.name,
        description: section.description ?? "",
        sortOrder: section.sortOrder,
        items: section.items.map(mapItem),
      }),
    ),
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
  }
}

const costPlanInclude = {
  sections: {
    orderBy: { sortOrder: "asc" as const },
    include: {
      items: {
        orderBy: { sortOrder: "asc" as const },
      },
    },
  },
}

function mapCurrentBoqItem(
  item: {
    id: string
    itemCode: string
    description: string
    unit: string
    quantity: Prisma.Decimal
    rate: Prisma.Decimal
    status: string
    sortOrder: number
  },
  sectionId: string,
): CostPlanItem {
  return {
    id: item.id,
    sourceBoqItemId: item.id,
    sectionId,
    itemCode: item.itemCode,
    description: item.description,
    unit: item.unit.toLowerCase() as CostPlanItem["unit"],
    quantity: item.quantity.toNumber(),
    rate: item.rate.toNumber(),
    amount: item.quantity.mul(item.rate).toDecimalPlaces(2).toNumber(),
    status: item.status.toLowerCase() as CostPlanItem["status"],
    sortOrder: item.sortOrder,
  }
}

export async function getOrganizationProjectCostPlan(
  projectId: string,
  organizationId: string,
) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      organizationId,
    },
    select: {
      costPlan: {
        include: costPlanInclude,
      },
      boq: {
        include: {
          sections: {
            orderBy: { sortOrder: "asc" },
            include: {
              items: {
                orderBy: { sortOrder: "asc" },
              },
            },
          },
        },
      },
    },
  })

  if (!project?.costPlan) {
    return null
  }

  /*
   * The Cost Plan is confirmed once for the project, but its measured
   * works remain linked to the current BOQ.
   *
   * This means changes to BOQ quantity, rate, added items, removed items,
   * or cancelled items are reflected automatically when the Cost Plan
   * is read.
   */
  if (!project.boq) {
    return mapCostPlan(project.costPlan)
  }

  const eligibleSections = project.boq.sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.status !== "CANCELLED"),
    }))
    .filter((section) => section.items.length > 0)

  const eligibleItems = eligibleSections.flatMap((section) => section.items)

  const calculation =
    eligibleItems.length > 0
      ? calculateCostPlan(
          eligibleItems.map((item) => ({
            quantity: item.quantity,
            rate: item.rate,
          })),
        )
      : null

  return {
    id: project.costPlan.id,
    projectId: project.costPlan.projectId,
    sourceBoqId: project.boq.id,
    sourceBoqName: project.boq.name,
    preliminariesRate: project.costPlan.preliminariesRate.toNumber(),
    contingencyRate: project.costPlan.contingencyRate.toNumber(),
    vatRate: project.costPlan.vatRate.toNumber(),
    measuredSubtotal: calculation?.measuredSubtotal.toNumber() ?? 0,
    preliminariesAmount: calculation?.preliminariesAmount.toNumber() ?? 0,
    contingencyAmount: calculation?.contingencyAmount.toNumber() ?? 0,
    subtotal02: calculation?.subtotal02.toNumber() ?? 0,
    vatAmount: calculation?.vatAmount.toNumber() ?? 0,
    finalContractSum: calculation?.finalContractSum.toNumber() ?? 0,
    sections: eligibleSections.map(
      (section): CostPlanSection => ({
        id: section.id,
        name: section.name,
        description: section.description ?? "",
        sortOrder: section.sortOrder,
        items: section.items.map((item) =>
          mapCurrentBoqItem(item, section.id),
        ),
      }),
    ),
    createdAt: project.costPlan.createdAt.toISOString(),
    updatedAt: project.costPlan.updatedAt.toISOString(),
  }
}

export async function createCostPlanFromBoq(
  projectId: string,
  organizationId: string,
) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({
      where: {
        id: projectId,
        organizationId,
      },
      select: {
        id: true,
        boq: {
          include: {
            sections: {
              orderBy: { sortOrder: "asc" },
              include: {
                items: {
                  orderBy: { sortOrder: "asc" },
                },
              },
            },
          },
        },
        costPlan: {
          select: { id: true },
        },
      },
    })

    if (!project) {
      throw new Error("Project not found.")
    }

    if (project.costPlan) {
      throw new Error("A Cost Plan already exists for this project.")
    }

    if (!project.boq) {
      throw new Error("Create the project BOQ before creating a Cost Plan.")
    }

    const eligibleSections = project.boq.sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => item.status !== "CANCELLED"),
      }))
      .filter((section) => section.items.length > 0)

    const eligibleItems = eligibleSections.flatMap(
      (section) => section.items,
    )

    if (eligibleItems.length === 0) {
      throw new Error(
        "The BOQ has no measured work available for a Cost Plan.",
      )
    }

    const calculation = calculateCostPlan(
      eligibleItems.map((item) => ({
        quantity: item.quantity,
        rate: item.rate,
      })),
    )

    if (!calculation.measuredSubtotal.gt(0)) {
      throw new Error(
        "The BOQ measured value must be greater than zero.",
      )
    }

    const plan = await tx.costPlan.create({
      data: {
        projectId: project.id,
        sourceBoqId: project.boq.id,
        sourceBoqName: project.boq.name,
        preliminariesRate: new Prisma.Decimal("0.05"),
        contingencyRate: new Prisma.Decimal("0.05"),
        vatRate: new Prisma.Decimal("0.075"),
        measuredSubtotal: calculation.measuredSubtotal,
        preliminariesAmount: calculation.preliminariesAmount,
        contingencyAmount: calculation.contingencyAmount,
        subtotal02: calculation.subtotal02,
        vatAmount: calculation.vatAmount,
        finalContractSum: calculation.finalContractSum,
        sections: {
          create: eligibleSections.map((section) => ({
            name: section.name,
            description: section.description,
            sortOrder: section.sortOrder,
            items: {
              create: section.items.map((item) => ({
                sourceBoqItemId: item.id,
                itemCode: item.itemCode,
                description: item.description,
                unit: item.unit,
                quantity: item.quantity,
                rate: item.rate,
                amount: item.quantity
                  .mul(item.rate)
                  .toDecimalPlaces(2),
                status: item.status,
                sortOrder: item.sortOrder,
              })),
            },
          })),
        },
      },
      include: costPlanInclude,
    })

    return mapCostPlan(plan)
  })
}

export async function getOrganizationProjectCostPlanPreview(
  projectId: string,
  organizationId: string,
) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      organizationId,
    },
    select: {
      boq: {
        include: {
          sections: {
            orderBy: { sortOrder: "asc" },
            include: {
              items: {
                orderBy: { sortOrder: "asc" },
              },
            },
          },
        },
      },
    },
  })

  if (!project?.boq) {
    return null
  }

  const sections = project.boq.sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.status !== "CANCELLED"),
    }))
    .filter((section) => section.items.length > 0)

  const items = sections.flatMap((section) => section.items)

  if (items.length === 0) {
    return {
      sourceBoqId: project.boq.id,
      sourceBoqName: project.boq.name,
      sections: [],
      calculation: null,
    }
  }

  const calculation = calculateCostPlan(
    items.map((item) => ({
      quantity: item.quantity,
      rate: item.rate,
    })),
  )

  return {
    sourceBoqId: project.boq.id,
    sourceBoqName: project.boq.name,
    sections: sections.map((section) => ({
      id: section.id,
      name: section.name,
      description: section.description ?? "",
      sortOrder: section.sortOrder,
      items: section.items.map((item) => ({
        id: item.id,
        itemCode: item.itemCode,
        description: item.description,
        unit: item.unit.toLowerCase(),
        quantity: item.quantity.toNumber(),
        rate: item.rate.toNumber(),
        amount: item.quantity
          .mul(item.rate)
          .toDecimalPlaces(2)
          .toNumber(),
        status: item.status.toLowerCase(),
      })),
    })),
    calculation: {
      measuredSubtotal: calculation.measuredSubtotal.toNumber(),
      preliminariesAmount: calculation.preliminariesAmount.toNumber(),
      contingencyAmount: calculation.contingencyAmount.toNumber(),
      subtotal02: calculation.subtotal02.toNumber(),
      vatAmount: calculation.vatAmount.toNumber(),
      finalContractSum: calculation.finalContractSum.toNumber(),
    },
  }
}