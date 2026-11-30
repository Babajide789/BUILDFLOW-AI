import { notFound } from "next/navigation"

import { getCurrentOrganizationMembership } from "@/lib/auth"
import { requirePermission } from "@/lib/auth/guards"
import { getOrganizationProject } from "@/lib/data/project-access"

type CostPlanPermission = "projects:read" | "projects:update"

export async function requireCostPlanAccess(
  projectId: string,
  permission: CostPlanPermission,
) {
  const membership = await getCurrentOrganizationMembership()

  if (!membership) {
    notFound()
  }

  requirePermission(membership, permission)

  const project = await getOrganizationProject(
    projectId,
    membership.organizationId,
  )

  if (!project) {
    notFound()
  }

  return { membership, project }
}
