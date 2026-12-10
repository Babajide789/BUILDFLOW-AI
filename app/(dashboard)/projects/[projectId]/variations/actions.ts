"use server"

import { revalidatePath } from "next/cache"

import {
  requireProjectVariationAccess,
  requireProjectVariationApprovalAccess,
  requireVariationAccess,
} from "@/lib/auth/variation-access"
import {
  confirmContractBaseline,
  createVariation,
  transitionVariation,
  updateVariation,
} from "@/lib/data/db/variations"
import type { VariationWorkflowAction } from "@/lib/data/variation-workflow"

function readText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim()
}

function refresh(projectId: string) {
  revalidatePath(`/projects/${projectId}`)
  revalidatePath(`/projects/${projectId}/variations`)
}

export async function confirmContractBaselineAction(formData: FormData) {
  const projectId = readText(formData, "projectId")
  if (!projectId) throw new Error("Project is required.")

  const { membership } = await requireVariationAccess(projectId, "projects:update")
  const source = readText(formData, "source")

  if (source !== "COST_PLAN" && source !== "MANUAL") {
    throw new Error("Choose a valid contract baseline source.")
  }

  await confirmContractBaseline({
    projectId,
    organizationId: membership.organizationId,
    confirmedById: membership.userId,
    source,
    manualValue: source === "MANUAL" ? readText(formData, "manualValue") : undefined,
    reference: readText(formData, "reference") || null,
  })

  refresh(projectId)
}

export async function createVariationAction(formData: FormData) {
  const projectId = readText(formData, "projectId")
  if (!projectId) throw new Error("Project is required.")

  const { membership } = await requireVariationAccess(projectId, "projects:update")
  const type = readText(formData, "type")
  if (type !== "ADDITION" && type !== "OMISSION") {
    throw new Error("Choose addition or omission.")
  }

  await createVariation({
    projectId,
    organizationId: membership.organizationId,
    createdById: membership.userId,
    title: readText(formData, "title"),
    description: readText(formData, "description") || null,
    reason: readText(formData, "reason") || null,
    instructionReference: readText(formData, "instructionReference") || null,
    type,
    amount: readText(formData, "amount"),
  })

  refresh(projectId)
}

export async function updateVariationAction(formData: FormData) {
  const projectId = readText(formData, "projectId")
  const variationId = readText(formData, "variationId")
  if (!projectId || !variationId) throw new Error("Project and variation are required.")

  const { membership } = await requireProjectVariationAccess(
    projectId,
    variationId,
    "projects:update",
  )

  const type = readText(formData, "type")
  if (type !== "ADDITION" && type !== "OMISSION") {
    throw new Error("Choose addition or omission.")
  }

  const result = await updateVariation(
    variationId,
    projectId,
    {
      title: readText(formData, "title"),
      description: readText(formData, "description") || null,
      reason: readText(formData, "reason") || null,
      instructionReference: readText(formData, "instructionReference") || null,
      type,
      amount: readText(formData, "amount"),
    },
    membership.userId,
  )

  if (!result) throw new Error("Variation not found.")
  refresh(projectId)
}

export async function transitionVariationAction(formData: FormData) {
  const projectId = readText(formData, "projectId")
  const variationId = readText(formData, "variationId")
  const actionValue = readText(formData, "action")
  const allowedActions: VariationWorkflowAction[] = [
    "submit",
    "approve",
    "reject",
    "cancel",
    "return_to_draft",
  ]
  if (!allowedActions.includes(actionValue as VariationWorkflowAction)) {
    throw new Error("Choose a valid variation workflow action.")
  }
  const action = actionValue as VariationWorkflowAction
  const note = readText(formData, "note")

  if (!projectId || !variationId) throw new Error("Project and variation are required.")

  const approvalAction = action === "approve" || action === "reject"
  const access = approvalAction
    ? await requireProjectVariationApprovalAccess(projectId, variationId)
    : await requireProjectVariationAccess(projectId, variationId, "projects:update")

  await transitionVariation(
    variationId,
    projectId,
    access.membership.userId,
    access.membership.role,
    action,
    note || null,
  )

  refresh(projectId)
}
