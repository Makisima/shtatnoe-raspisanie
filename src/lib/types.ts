// Domain types — канонические для клиента и сервера

export type NodeType = 'company' | 'department' | 'position' | 'employee'
export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER'

export type EmployeeStatus =
  | 'active'
  | 'maternity'
  | 'parental_leave'
  | 'internal_plurality'
  | 'external_plurality'
  | 'vacant'

export interface CustomField {
  id: string
  key: string
  value: string
}

export interface OrgNodeData {
  id: string
  type: NodeType
  parentId: string | null
  name: string
  shortDescription?: string | null
  fullCharter?: string | null
  // Поля должности
  plannedRate?: number | null
  salary?: number | null
  allowances?: number | null
  instructionShort?: string | null
  instructionFull?: string | null
  // Поля сотрудника
  rate?: number | null
  status?: EmployeeStatus | string | null
  isVacancy?: boolean
  customFields?: CustomField[] | string | null // JSON-строка на сервере, массив в клиенте
  // UI
  color?: string | null
  sortOrder?: number
  children?: OrgNodeData[]
}

export interface Interaction {
  id: string
  fromId: string
  toId: string
  kind: 'functional' | 'coordination' | 'information' | 'cooperation' | 'custom'
  note?: string
}

export interface PositionOverride {
  x: number
  y: number
}

export interface TaxParams {
  year: number
  pensionLimit: number
  socialLimit: number
  rates: {
    pension: number
    medical: number
    social: number
    injury: number
  }
  ratesOverLimit: {
    pension: number
    medical: number
    social: number
    injury: number
  }
  ndfl: {
    baseRate: number
    threshold: number
    overRate: number
  }
}

export const DEFAULT_TAX_PARAMS: TaxParams = {
  year: 2025,
  pensionLimit: 2_759_000,
  socialLimit: 2_220_000,
  rates: { pension: 0.22, medical: 0.051, social: 0.029, injury: 0.002 },
  ratesOverLimit: { pension: 0.10, medical: 0.051, social: 0, injury: 0.002 },
  ndfl: { baseRate: 0.13, threshold: 5_000_000, overRate: 0.15 },
}

export interface OrgTreeSnapshot {
  nodes: OrgNodeData[]
  interactions?: Interaction[]
  positionOverrides?: Record<string, PositionOverride>
  themeId?: string
  chartZoom?: number
  chartScrollLeft?: number
  chartScrollTop?: number
  taxParams?: TaxParams
}
// Алиасы для совместимости с клиентскими компонентами из shtatka
export type OrgNode = OrgNodeData;
export type InteractionKind = 'functional' | 'coordination' | 'information' | 'cooperation' | 'custom';
export type ViewMode = 'view' | 'edit';
export interface NodeRollup {
  nodeId: string
  headcount: number
  totalRate: number
  monthlyFot: number
  annualFot: number
  insuranceMonthly: InsuranceBreakdown
  insuranceAnnual: InsuranceBreakdown
  ndflAnnual: number
  directChildren: number
}