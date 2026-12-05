import { db } from '@/lib/db'
import type {
  OrgNodeData,
  NodeType,
  EmployeeStatus,
  TaxParams,
  Interaction,
} from '@/lib/types'
import { DEFAULT_TAX_PARAMS } from '@/lib/taxes'

type OrgNodeRow = Awaited<ReturnType<typeof db.orgNode.findMany>>[number]

function mapRow(r: OrgNodeRow): OrgNodeData {
  return {
    id: r.id,
    type: r.type as NodeType,
    parentId: r.parentId,
    name: r.name,
    shortDescription: r.shortDescription ?? undefined,
    fullCharter: r.fullCharter ?? undefined,
    plannedRate: r.plannedRate ?? undefined,
    salary: r.salary ?? undefined,
    allowances: r.allowances ?? undefined,
    instructionShort: r.instructionShort ?? undefined,
    instructionFull: r.instructionFull ?? undefined,
    rate: r.rate ?? undefined,
    status: (r.status ?? undefined) as EmployeeStatus | undefined,
    isVacancy: r.isVacancy,
    color: r.color ?? undefined,
  }
}

/** Flat: для /api/org/tree и api-hooks (data.nodes) */
export async function getTree(): Promise<OrgNodeData[]> {
  const rows = await db.orgNode.findMany({ orderBy: { sortOrder: 'asc' } })
  return rows.map(mapRow)
}

/** Все связи взаимодействия из БД */
export async function getInteractions(): Promise<Interaction[]> {
  const rows = await db.interaction.findMany({
    orderBy: { createdAt: 'asc' },
  })
  return rows.map((r) => ({
    id: r.id,
    fromId: r.fromId,
    toId: r.toId,
    kind: r.kind as Interaction['kind'],
    note: r.note ?? undefined,
  }))
}

export async function getTaxParams(): Promise<TaxParams> {
  const row = await db.taxSettings.findUnique({ where: { id: 'default' } })
  if (!row) return DEFAULT_TAX_PARAMS
  try {
    const parsed = JSON.parse(row.payload)
    if (parsed && typeof parsed === 'object' && 'ndflRate' in parsed) {
      return DEFAULT_TAX_PARAMS
    }
    return parsed as TaxParams
  } catch {
    return DEFAULT_TAX_PARAMS
  }
}

export async function saveTaxParams(p: TaxParams): Promise<void> {
  await db.taxSettings.upsert({
    where: { id: 'default' },
    create: { id: 'default', payload: JSON.stringify(p) },
    update: { payload: JSON.stringify(p) },
  })
}
