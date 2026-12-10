"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  Pencil,
  Plus,
  ShieldCheck,
} from "lucide-react"

import {
  confirmContractBaselineAction,
  createVariationAction,
  transitionVariationAction,
  updateVariationAction,
} from "@/app/(dashboard)/projects/[projectId]/variations/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { OrganizationRole } from "@/lib/types/authorization"
import {
  canEditVariation,
  getVariationWorkflowActions,
  type VariationWorkflowAction,
} from "@/lib/data/variation-workflow"

type VariationSummary = NonNullable<
  Awaited<ReturnType<typeof import("@/lib/data/db/variations").getProjectVariationSummary>>
>

interface VariationsWorkspaceProps {
  projectId: string
  summary: VariationSummary
  role: OrganizationRole
}

const currency = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
})

function money(value: number) {
  return currency.format(value)
}

function date(value: Date | string | null) {
  if (!value) return "—"
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value))
}

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase()
}

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "APPROVED") return "default"
  if (status === "SUBMITTED") return "secondary"
  if (status === "REJECTED") return "destructive"
  return "outline"
}

export function VariationsWorkspace({
  projectId,
  summary,
  role,
}: VariationsWorkspaceProps) {
  const router = useRouter()
  const [showCreate, setShowCreate] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)


  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      router.refresh()
      setShowCreate(false)
      setEditingId(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The action could not be completed.")
    } finally {
      setBusy(false)
    }
  }

  async function handleTransition(
    variationId: string,
    action: VariationWorkflowAction,
  ) {
    const form = new FormData()
    form.set("projectId", projectId)
    form.set("variationId", variationId)
    form.set("action", action)
    await run(() => transitionVariationAction(form))
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Original contract value" value={money(summary.totals.originalContractValue)} icon={<ClipboardList className="size-5" />} />
        <Metric label="Approved additions" value={money(summary.totals.approvedAdditions)} icon={<ArrowUpRight className="size-5" />} />
        <Metric label="Approved omissions" value={money(summary.totals.approvedOmissions)} icon={<ArrowDownRight className="size-5" />} />
        <Metric label="Revised contract value" value={money(summary.totals.revisedContractValue)} icon={<ShieldCheck className="size-5" />} />
      </div>

      {error ? (
        <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {!summary.baseline ? (
        <BaselineSetup
          projectId={projectId}
          busy={busy}
          onSubmit={(form) => run(() => confirmContractBaselineAction(form))}
        />
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">Original contract baseline confirmed</h2>
                <Badge variant="outline">{summary.baseline.source === "COST_PLAN" ? "From Cost Plan" : "Manual entry"}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {money(summary.baseline.originalContractValue)} · Confirmed {date(summary.baseline.confirmedAt)}
                {summary.baseline.reference ? ` · ${summary.baseline.reference}` : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                This original value is preserved as the commercial reference point; approved variations adjust only the revised contract value.
              </p>
            </div>
            <Badge variant="secondary">Immutable baseline</Badge>
          </CardContent>
        </Card>
      )}

      {summary.baseline ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Variation register</h2>
              <p className="text-sm text-muted-foreground">
                {summary.totals.variationCount} total · {summary.totals.pendingCount} awaiting decision · {summary.totals.approvedCount} approved
              </p>
            </div>
            <Button onClick={() => setShowCreate((value) => !value)} disabled={busy}>
              <Plus className="size-4" aria-hidden="true" />
              {showCreate ? "Close form" : "New variation"}
            </Button>
          </div>

          {showCreate ? (
            <VariationForm
              projectId={projectId}
              busy={busy}
              submitLabel="Create draft variation"
              onCancel={() => setShowCreate(false)}
              onSubmit={(form) => run(() => createVariationAction(form))}
            />
          ) : null}

          {summary.variations.length === 0 ? (
            <Card>
              <CardContent className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
                <FilePlus2 className="size-10 text-muted-foreground" aria-hidden="true" />
                <h3 className="mt-4 font-semibold">No variations recorded</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  This is a normal starting position. The revised contract value currently equals the original contract value. Create a variation only when an instructed addition or omission exists.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {summary.variations.map((variation) => {
                const actions = getVariationWorkflowActions(variation.status, role)
                const canEdit = canEditVariation(variation.status)
                return (
                  <Card key={variation.id}>
                    <CardHeader>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground">{variation.variationNumber}</span>
                            <Badge variant={statusVariant(variation.status)}>{statusLabel(variation.status)}</Badge>
                            <Badge variant="outline">{variation.type === "ADDITION" ? "Addition" : "Omission"}</Badge>
                          </div>
                          <CardTitle className="mt-2 text-base">{variation.title}</CardTitle>
                          {variation.description ? <p className="mt-1 text-sm text-muted-foreground">{variation.description}</p> : null}
                        </div>
                        <p className="shrink-0 text-lg font-semibold tabular-nums">{money(variation.amount)}</p>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-3 text-sm sm:grid-cols-3">
                        <Detail label="Reason" value={variation.reason || "Not specified"} />
                        <Detail label="Instruction reference" value={variation.instructionReference || "Not supplied"} />
                        <Detail label="Raised by" value={variation.createdBy.name || "Unknown"} />
                      </div>

                      {editingId === variation.id ? (
                        <VariationForm
                          projectId={projectId}
                          variation={variation}
                          busy={busy}
                          submitLabel="Save changes"
                          onCancel={() => setEditingId(null)}
                          onSubmit={(form) => run(() => updateVariationAction(form))}
                        />
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                        {canEdit ? (
                          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditingId(editingId === variation.id ? null : variation.id)}>
                            <Pencil className="size-3.5" aria-hidden="true" /> Edit
                          </Button>
                        ) : null}
                        {actions.map((action) => (
                          <Button
                            key={action}
                            type="button"
                            size="sm"
                            variant={action === "approve" ? "default" : "outline"}
                            disabled={busy}
                            onClick={() => handleTransition(variation.id, action)}
                          >
                            {action === "submit" ? "Submit for approval" :
                              action === "approve" ? "Approve" :
                              action === "reject" ? "Reject" :
                              action === "cancel" ? "Cancel" : "Return to draft"}
                          </Button>
                        ))}
                      </div>

                      {variation.history.length ? (
                        <div className="rounded-md bg-muted/30 p-3">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Activity</p>
                          <div className="space-y-2">
                            {variation.history.slice(0, 4).map((entry) => (
                              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
                                <span>{entry.actor.name || "User"} · {entry.action.toLowerCase().replaceAll("_", " ")}</span>
                                <span className="text-muted-foreground">{date(entry.createdAt)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}

function Metric({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-5">
        <div className="rounded-md bg-muted p-2 text-muted-foreground">{icon}</div>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-1 break-words text-lg font-semibold tracking-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words font-medium">{value}</p>
    </div>
  )
}

function BaselineSetup({
  projectId,
  busy,
  onSubmit,
}: {
  projectId: string
  busy: boolean
  onSubmit: (form: FormData) => Promise<void>
}) {
  const [source, setSource] = useState<"COST_PLAN" | "MANUAL">("COST_PLAN")
  const [reference, setReference] = useState("")
  const [manualValue, setManualValue] = useState("")

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData()
    form.set("projectId", projectId)
    form.set("source", source)
    form.set("reference", reference)
    form.set("manualValue", manualValue)
    void onSubmit(form)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Confirm original contract value</CardTitle>
        <p className="text-sm text-muted-foreground">
          The baseline is captured once and cannot be overwritten through this workflow. You can use the current Cost Plan or enter an agreed contract sum.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={source === "COST_PLAN" ? "default" : "outline"} onClick={() => setSource("COST_PLAN")}>Use Cost Plan</Button>
            <Button type="button" size="sm" variant={source === "MANUAL" ? "default" : "outline"} onClick={() => setSource("MANUAL")}>Enter manually</Button>
          </div>
          {source === "MANUAL" ? (
            <div className="max-w-sm space-y-2">
              <label htmlFor="baseline-value" className="text-sm font-medium">Original contract value (₦)</label>
              <Input id="baseline-value" type="number" min="0.01" step="0.01" value={manualValue} onChange={(event) => setManualValue(event.target.value)} required disabled={busy} placeholder="e.g. 185000000" />
            </div>
          ) : (
            <p className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
              The current live Cost Plan final contract sum will be captured as the original baseline at confirmation.
            </p>
          )}
          <div className="max-w-lg space-y-2">
            <label htmlFor="baseline-reference" className="text-sm font-medium">Contract / award reference (optional)</label>
            <Input id="baseline-reference" value={reference} onChange={(event) => setReference(event.target.value)} disabled={busy} placeholder="Contract reference or award letter number" />
          </div>
          <Button type="submit" disabled={busy}>
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Confirm original contract baseline
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function VariationForm({
  projectId,
  variation,
  busy,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  projectId: string
  variation?: VariationSummary["variations"][number]
  busy: boolean
  submitLabel: string
  onCancel: () => void
  onSubmit: (form: FormData) => Promise<void>
}) {
  const [title, setTitle] = useState(variation?.title ?? "")
  const [type, setType] = useState<"ADDITION" | "OMISSION">(variation?.type ?? "ADDITION")
  const [amount, setAmount] = useState(String(variation?.amount ?? ""))
  const [description, setDescription] = useState(variation?.description ?? "")
  const [reason, setReason] = useState(variation?.reason ?? "")
  const [instructionReference, setInstructionReference] = useState(variation?.instructionReference ?? "")

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData()
    form.set("projectId", projectId)
    if (variation) form.set("variationId", variation.id)
    form.set("title", title)
    form.set("type", type)
    form.set("amount", amount)
    form.set("description", description)
    form.set("reason", reason)
    form.set("instructionReference", instructionReference)
    void onSubmit(form)
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border bg-muted/10 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor={`variation-title-${variation?.id ?? "new"}`}>Variation title</label>
          <Input id={`variation-title-${variation?.id ?? "new"}`} value={title} onChange={(event) => setTitle(event.target.value)} required disabled={busy} placeholder="e.g. Additional reinforced concrete works" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor={`variation-type-${variation?.id ?? "new"}`}>Variation type</label>
          <select id={`variation-type-${variation?.id ?? "new"}`} value={type} onChange={(event) => setType(event.target.value as "ADDITION" | "OMISSION")} disabled={busy} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="ADDITION">Addition</option>
            <option value="OMISSION">Omission</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor={`variation-amount-${variation?.id ?? "new"}`}>Amount (₦)</label>
          <Input id={`variation-amount-${variation?.id ?? "new"}`} type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required disabled={busy} placeholder="0.00" />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor={`variation-description-${variation?.id ?? "new"}`}>Description</label>
          <Textarea id={`variation-description-${variation?.id ?? "new"}`} value={description} onChange={(event) => setDescription(event.target.value)} disabled={busy} rows={2} placeholder="Describe the additional or omitted work." />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor={`variation-reason-${variation?.id ?? "new"}`}>Reason</label>
          <Input id={`variation-reason-${variation?.id ?? "new"}`} value={reason} onChange={(event) => setReason(event.target.value)} disabled={busy} placeholder="Reason for the change" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor={`variation-reference-${variation?.id ?? "new"}`}>Instruction reference</label>
          <Input id={`variation-reference-${variation?.id ?? "new"}`} value={instructionReference} onChange={(event) => setInstructionReference(event.target.value)} disabled={busy} placeholder="Site instruction / architect's instruction" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{submitLabel}</Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
    </form>
  )
}
