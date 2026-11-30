"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { createCostPlanFromBoq } from "@/lib/data/db/cost-plan"
import { requireCostPlanAccess } from "@/lib/auth/cost-plan-access"

export interface CreateCostPlanState {
  error?: string
}

export async function createCostPlanAction(
  _previousState: CreateCostPlanState,
  formData: FormData,
): Promise<CreateCostPlanState> {
  const projectId = String(formData.get("projectId") ?? "").trim()

  if (!projectId) {
    return { error: "Project is required." }
  }

  const { membership } = await requireCostPlanAccess(
    projectId,
    "projects:update",
  )

  try {
    await createCostPlanFromBoq(projectId, membership.organizationId)
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to create the Cost Plan.",
    }
  }

  revalidatePath(`/projects/${projectId}`)
  revalidatePath(`/projects/${projectId}/cost-plan`)
  revalidatePath(`/projects/${projectId}/boq`)

  redirect(`/projects/${projectId}/cost-plan`)
}
