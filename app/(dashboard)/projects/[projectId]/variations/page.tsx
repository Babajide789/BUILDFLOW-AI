import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { VariationsWorkspace } from "@/components/dashboard/variations-workspace"
import { requireVariationAccess } from "@/lib/auth/variation-access"
import { getProjectVariationSummary } from "@/lib/data/db/variations"

interface VariationsPageProps {
  params: Promise<{ projectId: string }>
}

export default async function VariationsPage({
  params,
}: VariationsPageProps) {
  const { projectId } = await params
  const { project, membership } = await requireVariationAccess(
    projectId,
    "projects:read",
  )

  const summary = await getProjectVariationSummary(
    project.id,
    membership.organizationId,
  )

  if (!summary) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-6 lg:p-8">
      <div className="space-y-5">
        <Link
          href={`/projects/${project.id}`}
          className="-ml-2 inline-flex h-9 w-fit items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Project
        </Link>

        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {project.name}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
            Variations
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Establish the original contract baseline, manage additions and
            omissions, and track their effect on the revised contract value.
          </p>
        </div>
      </div>

      <VariationsWorkspace
        projectId={project.id}
        summary={summary}
        role={membership.role}
      />
    </div>
  )
}
