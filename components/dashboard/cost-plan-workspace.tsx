"use client"

import { useActionState } from "react"
import {
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
} from "lucide-react"

import {
  createCostPlanAction,
  type CreateCostPlanState,
} from "@/app/(dashboard)/projects/[projectId]/cost-plan/actions"
import { PRELIMINARIES_CHECKLIST } from "@/lib/types/cost-plan"
import type { CostPlan } from "@/lib/types/cost-plan"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

interface CostPlanPreview {
  sourceBoqId: string
  sourceBoqName: string
  sections: Array<{
    id: string
    name: string
    description: string
    sortOrder: number
    items: Array<{
      id: string
      itemCode: string
      description: string
      unit: string
      quantity: number
      rate: number
      amount: number
      status: string
    }>
  }>
  calculation: {
    measuredSubtotal: number
    preliminariesAmount: number
    contingencyAmount: number
    subtotal02: number
    vatAmount: number
    finalContractSum: number
  } | null
}

interface CostPlanWorkspaceProps {
  projectId: string
  costPlan: CostPlan | null
  preview: CostPlanPreview | null
}

const initialState: CreateCostPlanState = {}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function SummaryRow({
  label,
  value,
  emphasized = false,
}: {
  label: string
  value: number
  emphasized?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span
        className={
          emphasized
            ? "font-semibold"
            : "text-sm text-muted-foreground"
        }
      >
        {label}
      </span>
      <span className={emphasized ? "font-semibold" : "text-sm font-medium"}>
        {formatCurrency(value)}
      </span>
    </div>
  )
}

export function CostPlanWorkspace({
  projectId,
  costPlan,
  preview,
}: CostPlanWorkspaceProps) {
  const [state, formAction, isPending] = useActionState(
    createCostPlanAction,
    initialState,
  )

  if (costPlan) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>Cost Plan Baseline</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Linked to {costPlan.sourceBoqName}. Changes to the current BOQ are
                  reflected automatically in this Cost Plan.
                </p>
              </div>
              <Badge variant="secondary">Baseline</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Measured Works" value={costPlan.measuredSubtotal} />
              <Metric label="Preliminaries" value={costPlan.preliminariesAmount} />
              <Metric label="Contingency" value={costPlan.contingencyAmount} />
              <Metric label="Final Contract Sum" value={costPlan.finalContractSum} />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card>
            <CardHeader>
              <CardTitle>Measured Works</CardTitle>
              <p className="text-sm text-muted-foreground">
                Current measured work from the project BOQ.
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {costPlan.sections.map((section) => (
                <div key={section.id} className="space-y-3">
                  <div>
                    <h3 className="font-medium">{section.name}</h3>
                    {section.description ? (
                      <p className="text-sm text-muted-foreground">
                        {section.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="overflow-x-auto rounded-md border">
                    <table className="w-full min-w-175 text-sm">
                      <thead className="bg-muted/50">
                        <tr className="border-b text-left">
                          <th className="px-4 py-3 font-medium">Item</th>
                          <th className="px-4 py-3 font-medium">Description</th>
                          <th className="px-4 py-3 text-right font-medium">Qty</th>
                          <th className="px-4 py-3 text-right font-medium">Rate</th>
                          <th className="px-4 py-3 text-right font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {section.items.map((item) => (
                          <tr key={item.id} className="border-b last:border-0">
                            <td className="px-4 py-3 font-medium">{item.itemCode}</td>
                            <td className="px-4 py-3">{item.description}</td>
                            <td className="px-4 py-3 text-right">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {formatCurrency(item.rate)}
                            </td>
                            <td className="px-4 py-3 text-right font-medium">
                              {formatCurrency(item.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Cost Build-Up</CardTitle>
            </CardHeader>
            <CardContent>
              <SummaryRow label="Subtotal 01 — Measured Works" value={costPlan.measuredSubtotal} />
              <SummaryRow label="Preliminaries — 5%" value={costPlan.preliminariesAmount} />
              <SummaryRow label="Contingency — 5%" value={costPlan.contingencyAmount} />
              <Separator />
              <SummaryRow label="Subtotal 02" value={costPlan.subtotal02} />
              <SummaryRow label="VAT — 7.5%" value={costPlan.vatAmount} />
              <Separator />
              <SummaryRow
                label="Final Contract Sum"
                value={costPlan.finalContractSum}
                emphasized
              />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (!preview || !preview.calculation) {
    return (
      <Card>
        <CardContent className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
          <FileSpreadsheet className="size-10 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold">Cost Plan cannot be created yet</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Create a BOQ with measured work greater than zero before establishing
            the Cost Plan baseline.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="rounded-md border bg-muted/50 p-2">
              <Calculator className="size-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Review Cost Plan</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Review the calculated baseline before saving it to this project.
                Source: {preview.sourceBoqName}.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Measured Works" value={preview.calculation.measuredSubtotal} />
            <Metric label="Preliminaries — 5%" value={preview.calculation.preliminariesAmount} />
            <Metric label="Contingency — 5%" value={preview.calculation.contingencyAmount} />
            <Metric label="Final Contract Sum" value={preview.calculation.finalContractSum} />
          </div>

          <Separator />

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <div>
                <h2 className="font-semibold">Measured Works</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cancelled BOQ items are excluded. Sections are imported
                  dynamically from the current BOQ.
                </p>
              </div>

              <div className="space-y-5">
                {preview.sections.map((section) => (
                  <div key={section.id} className="rounded-lg border">
                    <div className="border-b bg-muted/30 px-4 py-3">
                      <p className="font-medium">{section.name}</p>
                      {section.description ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {section.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="divide-y">
                      {section.items.map((item) => (
                        <div
                          key={item.id}
                          className="grid gap-2 px-4 py-3 sm:grid-cols-[110px_minmax(0,1fr)_100px_130px]"
                        >
                          <span className="font-medium">{item.itemCode}</span>
                          <span className="text-sm">{item.description}</span>
                          <span className="text-sm text-muted-foreground sm:text-right">
                            {item.quantity} {item.unit}
                          </span>
                          <span className="text-sm font-medium sm:text-right">
                            {formatCurrency(item.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Card className="h-fit">
              <CardHeader>
                <CardTitle>Cost Build-Up</CardTitle>
              </CardHeader>
              <CardContent>
                <SummaryRow
                  label="Subtotal 01 — Measured Works"
                  value={preview.calculation.measuredSubtotal}
                />
                <SummaryRow
                  label="Preliminaries — 5%"
                  value={preview.calculation.preliminariesAmount}
                />
                <SummaryRow
                  label="Contingency — 5%"
                  value={preview.calculation.contingencyAmount}
                />
                <Separator />
                <SummaryRow
                  label="Subtotal 02"
                  value={preview.calculation.subtotal02}
                />
                <SummaryRow
                  label="VAT — 7.5%"
                  value={preview.calculation.vatAmount}
                />
                <Separator />
                <SummaryRow
                  label="Final Contract Sum"
                  value={preview.calculation.finalContractSum}
                  emphasized
                />
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preliminaries Checklist</CardTitle>
          <p className="text-sm text-muted-foreground">
            Suggested QS considerations. The total allowance is calculated
            as 5% of measured works; these checklist rows are not independently priced.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {PRELIMINARIES_CHECKLIST.map((item) => (
              <div key={item} className="flex items-start gap-2 text-sm">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
        {state.error ? (
          <p className="text-sm text-destructive sm:mr-auto">{state.error}</p>
        ) : null}

        <form action={formAction}>
          <input type="hidden" name="projectId" value={projectId} />
          <Button type="submit" disabled={isPending} size="lg">
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {isPending ? "Saving baseline..." : "Confirm & Save Cost Plan"}
          </Button>
        </form>
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-muted/20 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-lg font-semibold tracking-tight">
        {formatCurrency(value)}
      </p>
    </div>
  )
}
