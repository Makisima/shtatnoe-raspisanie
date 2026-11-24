// Domain types — совместимы с типами существующего проекта (types.ts)
// Эти типы использует как сандбокс-референс, так и интегрируемый код в /download/

export type NodeType = 'company' | 'department' | 'position' | 'employee'
export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER'
export type EmployeeStatus = 'active' | 'maternity' | 'vacation' | 'inactive'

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
  allowances?: string | null
  instructionShort?: string | null
  instructionFull?: string | null
  // Поля сотрудника
  rate?: number | null
  status?: string | null
  isVacancy?: boolean
  // UI
  color?: string | null
  sortOrder?: number
  children?: OrgNodeData[]
}

export interface TaxParams {
  ndflRate: number           // НДФЛ, % (обычно 13)
  pensionRate: number        // ПФР, % (22)
  socialRate: number         // ФСС, % (2.9)
  medicalRate: number        // ФОМС, % (5.1)
  injuryRate: number         // Травматизм, % (0.2–8.5, по умолч. 0.4)
  pensionLimit: number       // Предельная база ПФР
  socialLimit: number        // Предельная база ФСС
  // После превышения лимита ставки снижаются
  pensionRateOver: number    // 10%
  socialRateOver: number     // 0%
}

export const DEFAULT_TAX_PARAMS: TaxParams = {
  ndflRate: 13,
  pensionRate: 22,
  socialRate: 2.9,
  medicalRate: 5.1,
  injuryRate: 0.4,
  pensionLimit: 1965000,
  socialLimit: 1465000,
  pensionRateOver: 10,
  socialRateOver: 0,
}

export interface VariantSummary {
  id: string
  name: string
  description?: string | null
  isAuto: boolean
  createdBy?: string | null
  createdAt: string
  updatedAt: string
}

export interface VariantDetail extends VariantSummary {
  payload: OrgTreeSnapshot
}

export interface OrgTreeSnapshot {
  nodes: OrgNodeData[]
  taxParams?: TaxParams
  themeId?: string
}

export interface AuditLogEntry {
  id: string
  userId?: string | null
  userName?: string | null
  action: string
  entity: string
  entityId?: string | null
  details?: string | null
  createdAt: string
}
