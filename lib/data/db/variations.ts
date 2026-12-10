
import { Prisma } from "@/generated/prisma/client"
import type {
  ContractBaselineSource,
  VariationType,
} from "@/generated/prisma/client"

import { prisma } from "@/lib/db/prisma"
import { getOrganizationProjectCostPlan } from "@/lib/data/db/cost-plan"
import {
  canEditVariation,
  getNextVariationStatus,
  type VariationWorkflowAction,
} from "@/lib/data/variation-workflow"
import type { OrganizationRole } from "@/lib/types/authorization"

export interface ConfirmContractBaselineInput {
  projectId: string
  organizationId: string
  confirmedById: string
  source: ContractBaselineSource
  manualValue?: Prisma.Decimal | number | string
  reference?: string | null
}

export interface CreateVariationInput {
  projectId: string
  organizationId: string
  createdById: string
  title: string
  description?: string | null
  reason?: string | null
  instructionReference?: string | null
  type: VariationType
  amount: Prisma.Decimal | number | string
}

export interface UpdateVariationInput {
  title?: string
  description?: string | null
  reason?: string | null
  instructionReference?: string | null
  type?: VariationType
  amount?: Prisma.Decimal | number | string
}

function toPositiveMoney(value: Prisma.Decimal | number | string) {
  let amount: Prisma.Decimal

  try {
    amount = new Prisma.Decimal(value)
  } catch {
    throw new Error("Enter a valid variation amount.")
  }

  if (!amount.isFinite() || amount.lte(0)) {
    throw new Error("The variation amount must be greater than zero.")
  }

  if (amount.decimalPlaces() > 2) {
    throw new Error("Variation amounts cannot have more than two decimal places.")
  }

  return amount
}

function toNonEmptyString(value: string, label: string) {
  const result = value.trim()

  if (!result) {
    throw new Error(`${label} is required.`)
  }

  return result
}

export async function getProjectVariationSummary(
  projectId: string,
  organizationId: string,
) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      organizationId,
    },
    select: {
      id: true,
      contractBaseline: true,
      variations: {
        orderBy: {
          createdAt: "desc",
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
            },
          },
          history: {
            orderBy: {
              createdAt: "desc",
            },
            include: {
              actor: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  })

  if (!project) {
    return null
  }

  const baseline = project.contractBaseline
  const approvedAdditions = project.variations
    .filter((item) => item.status === "APPROVED" && item.type === "ADDITION")
    .reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0))

  const approvedOmissions = project.variations
    .filter((item) => item.status === "APPROVED" && item.type === "OMISSION")
    .reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0))

  const originalContractValue =
    baseline?.originalContractValue ?? new Prisma.Decimal(0)

  const revisedContractValue = originalContractValue
    .plus(approvedAdditions)
    .minus(approvedOmissions)

  return {
    baseline: baseline
      ? {
          ...baseline,
          originalContractValue: baseline.originalContractValue.toNumber(),
        }
      : null,
    variations: project.variations.map((item) => ({
      ...item,
      amount: item.amount.toNumber(),
      history: item.history,
    })),
    totals: {
      originalContractValue: originalContractValue.toNumber(),
      approvedAdditions: approvedAdditions.toNumber(),
      approvedOmissions: approvedOmissions.toNumber(),
      revisedContractValue: revisedContractValue.toNumber(),
      variationCount: project.variations.length,
      approvedCount: project.variations.filter(
        (item) => item.status === "APPROVED",
      ).length,
      pendingCount: project.variations.filter(
        (item) => item.status === "SUBMITTED",
      ).length,
    },
  }
}

export async function confirmContractBaseline(
  input: ConfirmContractBaselineInput,
) {
  let originalContractValue: Prisma.Decimal
  let sourceCostPlanId: string | null = null

  if (input.source === "COST_PLAN") {
    const costPlan = await getOrganizationProjectCostPlan(
      input.projectId,
      input.organizationId,
    )

    if (!costPlan) {
      throw new Error(
        "A Cost Plan must exist before confirming the baseline from it.",
      )
    }

    originalContractValue = new Prisma.Decimal(costPlan.finalContractSum)
    sourceCostPlanId = costPlan.id
  } else {
    if (input.manualValue === undefined) {
      throw new Error("Enter the original contract value.")
    }

    originalContractValue = toPositiveMoney(input.manualValue)
  }

  if (!originalContractValue.isFinite() || originalContractValue.lte(0)) {
    throw new Error("The original contract value must be greater than zero.")
  }

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({
      where: {
        id: input.projectId,
        organizationId: input.organizationId,
      },
      select: {
        id: true,
        contractBaseline: {
          select: { id: true },
        },
      },
    })

    if (!project) {
      throw new Error("Project not found.")
    }

    if (project.contractBaseline) {
      throw new Error(
        "The original contract baseline has already been confirmed and cannot be replaced.",
      )
    }

    return tx.contractBaseline.create({
      data: {
        projectId: project.id,
        originalContractValue,
        currency: "NGN",
        source: input.source,
        sourceCostPlanId,
        reference: input.reference?.trim() || null,
        confirmedById: input.confirmedById,
      },
    })
  })
}

export async function createVariation(input: CreateVariationInput) {
  const title = toNonEmptyString(input.title, "Variation title")
  const amount = toPositiveMoney(input.amount)

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({
      where: {
        id: input.projectId,
        organizationId: input.organizationId,
      },
      select: {
        id: true,
        contractBaseline: {
          select: { id: true },
        },
        _count: {
          select: { variations: true },
        },
      },
    })

    if (!project) {
      throw new Error("Project not found.")
    }

    if (!project.contractBaseline) {
      throw new Error(
        "Confirm the original contract baseline before creating variations.",
      )
    }

    const variationNumber = `VO-${String(
      project._count.variations + 1,
    ).padStart(3, "0")}`

    const variation = await tx.variation.create({
      data: {
        projectId: project.id,
        variationNumber,
        title,
        description: input.description?.trim() || null,
        reason: input.reason?.trim() || null,
        instructionReference: input.instructionReference?.trim() || null,
        type: input.type,
        amount,
        createdById: input.createdById,
      },
    })

    await tx.variationHistory.create({
      data: {
        variationId: variation.id,
        actorId: input.createdById,
        action: "CREATED",
        toStatus: "DRAFT",
        note: "Variation created.",
      },
    })

    return variation
  })
}

export async function updateVariation(
  variationId: string,
  projectId: string,
  input: UpdateVariationInput,
  actorId: string,
) {
  const existing = await prisma.variation.findFirst({
    where: {
      id: variationId,
      projectId,
    },
  })

  if (!existing) {
    return null
  }

  if (!canEditVariation(existing.status)) {
    throw new Error("Only draft or rejected variations can be edited.")
  }

  const data: Prisma.VariationUpdateInput = {}

  if (input.title !== undefined) {
    data.title = toNonEmptyString(input.title, "Variation title")
  }

  if (input.description !== undefined) {
    data.description = input.description?.trim() || null
  }

  if (input.reason !== undefined) {
    data.reason = input.reason?.trim() || null
  }

  if (input.instructionReference !== undefined) {
    data.instructionReference =
      input.instructionReference?.trim() || null
  }

  if (input.type !== undefined) {
    data.type = input.type
  }

  if (input.amount !== undefined) {
    data.amount = toPositiveMoney(input.amount)
  }

  if (Object.keys(data).length === 0) {
    throw new Error("There are no changes to save.")
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.variation.updateMany({
      where: {
        id: variationId,
        projectId,
        status: existing.status,
      },
      data,
    })

    if (updated.count !== 1) {
      throw new Error(
        "This variation changed while you were editing it. Refresh and try again.",
      )
    }

    await tx.variationHistory.create({
      data: {
        variationId,
        actorId,
        action: "UPDATED",
        fromStatus: existing.status,
        toStatus: existing.status,
        note: "Variation details updated.",
      },
    })

    return tx.variation.findUniqueOrThrow({
      where: { id: variationId },
    })
  })
}

export async function transitionVariation(
  variationId: string,
  projectId: string,
  actorId: string,
  role: OrganizationRole,
  action: VariationWorkflowAction,
  note?: string | null,
) {
  return prisma.$transaction(async (tx) => {
    const variation = await tx.variation.findFirst({
      where: {
        id: variationId,
        projectId,
      },
    })

    if (!variation) {
      return null
    }

    const nextStatus = getNextVariationStatus(
      variation.status,
      action,
      role,
    )

    if (!nextStatus) {
      throw new Error(
        `The action "${action}" is not allowed for a variation in ${variation.status.toLowerCase()} status.`,
      )
    }

    const now = new Date()

    const updated = await tx.variation.updateMany({
      where: {
        id: variation.id,
        projectId,
        status: variation.status,
      },
      data: {
        status: nextStatus,
        ...(action === "submit" ? { submittedAt: now } : {}),
        ...(action === "approve" ? { approvedAt: now } : {}),
        ...(action === "reject" ? { rejectedAt: now } : {}),
        ...(action === "cancel" ? { cancelledAt: now } : {}),
      },
    })

    if (updated.count !== 1) {
      throw new Error(
        "This variation changed before the action could be completed. Refresh and try again.",
      )
    }

    const historyAction = {
      submit: "SUBMITTED",
      approve: "APPROVED",
      reject: "REJECTED",
      cancel: "CANCELLED",
      return_to_draft: "UPDATED",
    } as const

    await tx.variationHistory.create({
      data: {
        variationId: variation.id,
        actorId,
        action: historyAction[action],
        fromStatus: variation.status,
        toStatus: nextStatus,
        note: note?.trim() || null,
      },
    })

    return tx.variation.findUniqueOrThrow({
      where: { id: variation.id },
    })
  })
}
