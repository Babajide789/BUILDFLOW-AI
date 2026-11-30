import type { BoqItemStatus, BoqUnit } from "@/lib/types/boq"

export const COST_PLAN_RATES = {
  preliminaries: 0.05,
  contingency: 0.05,
  vat: 0.075,
} as const

export const PRELIMINARIES_CHECKLIST = [
  "Mobilisation and demobilisation",
  "Site establishment",
  "Site management and supervision",
  "Temporary facilities",
  "Temporary utilities",
  "Health and safety",
  "Security",
  "Insurance and bonds",
  "Permits and statutory compliance",
  "Temporary works and protection",
  "Housekeeping and waste management",
] as const

export interface CostPlanItem {
  id: string
  sourceBoqItemId: string
  sectionId: string
  itemCode: string
  description: string
  unit: BoqUnit
  quantity: number
  rate: number
  amount: number
  status: BoqItemStatus
  sortOrder: number
}

export interface CostPlanSection {
  id: string
  name: string
  description: string
  sortOrder: number
  items: CostPlanItem[]
}

export interface CostPlan {
  id: string
  projectId: string
  sourceBoqId: string
  sourceBoqName: string
  preliminariesRate: number
  contingencyRate: number
  vatRate: number
  measuredSubtotal: number
  preliminariesAmount: number
  contingencyAmount: number
  subtotal02: number
  vatAmount: number
  finalContractSum: number
  sections: CostPlanSection[]
  createdAt: string
  updatedAt: string
}
