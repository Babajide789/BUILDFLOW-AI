
import type { OrganizationRole } from "@/lib/types/authorization"
import type { VariationStatus } from "@/generated/prisma/client"

export type VariationWorkflowAction =
  | "submit"
  | "approve"
  | "reject"
  | "cancel"
  | "return_to_draft"

const transitions: Record<
  VariationStatus,
  Partial<Record<VariationWorkflowAction, VariationStatus>>
> = {
  DRAFT: {
    submit: "SUBMITTED",
    cancel: "CANCELLED",
  },
  SUBMITTED: {
    approve: "APPROVED",
    reject: "REJECTED",
    cancel: "CANCELLED",
  },
  APPROVED: {},
  REJECTED: {
    return_to_draft: "DRAFT",
    cancel: "CANCELLED",
  },
  CANCELLED: {},
}

const adminOnlyActions = new Set<VariationWorkflowAction>([
  "approve",
  "reject",
])

export function canTransitionVariation(
  status: VariationStatus,
  action: VariationWorkflowAction,
  role: OrganizationRole,
) {
  if (
    adminOnlyActions.has(action) &&
    role !== "owner" &&
    role !== "admin"
  ) {
    return false
  }

  return Boolean(transitions[status][action])
}

export function getNextVariationStatus(
  status: VariationStatus,
  action: VariationWorkflowAction,
  role: OrganizationRole,
): VariationStatus | null {
  if (!canTransitionVariation(status, action, role)) {
    return null
  }

  return transitions[status][action] ?? null
}

export function canEditVariation(status: VariationStatus) {
  return status === "DRAFT" || status === "REJECTED"
}

export function getVariationWorkflowActions(
  status: VariationStatus,
  role: OrganizationRole,
): VariationWorkflowAction[] {
  return (
    Object.keys(transitions[status]) as VariationWorkflowAction[]
  ).filter((action) => canTransitionVariation(status, action, role))
}