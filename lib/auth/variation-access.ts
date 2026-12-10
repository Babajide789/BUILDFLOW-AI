
import { notFound } from "next/navigation"

import {
  getCurrentOrganizationMembership,
  hasRole,
} from "@/lib/auth"

import { requirePermission } from "@/lib/auth/guards"
import { prisma } from "@/lib/db/prisma"
import { getOrganizationProject } from "@/lib/data/project-access"

type VariationPermission =
  | "projects:read"
  | "projects:update"

export async function requireVariationAccess(
  projectId: string,
  permission: VariationPermission,
) {
  const membership =
    await getCurrentOrganizationMembership()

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

export async function requireVariationApprovalAccess(
  projectId: string,
) {
  const { membership, project } =
    await requireVariationAccess(
      projectId,
      "projects:update",
    )

  if (
    !hasRole(membership, "owner") &&
    !hasRole(membership, "admin")
  ) {
    throw new Error(
      "Only organization owners and admins can approve or reject variations.",
    )
  }

  return { membership, project }
}

export async function requireProjectVariationAccess(
  projectId: string,
  variationId: string,
  permission: VariationPermission,
) {
  const { membership, project } =
    await requireVariationAccess(projectId, permission)

  const variation = await prisma.variation.findFirst({
    where: {
      id: variationId,
      projectId: project.id,
      project: {
        organizationId: membership.organizationId,
      },
    },
  })

  if (!variation) {
    notFound()
  }

  return { membership, project, variation }
}

export async function requireProjectVariationApprovalAccess(
  projectId: string,
  variationId: string,
) {
  const { membership, project } =
    await requireVariationApprovalAccess(projectId)

  const variation = await prisma.variation.findFirst({
    where: {
      id: variationId,
      projectId: project.id,
      project: {
        organizationId: membership.organizationId,
      },
    },
  })

  if (!variation) {
    notFound()
  }

  return { membership, project, variation }
}
