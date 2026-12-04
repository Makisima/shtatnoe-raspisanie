import { db } from '@/lib/db'
import type { OrgNodeData, NodeType, TaxParams, CustomField, Interaction } from '@/lib/taxes'
import { DEFAULT_TAX_PARAMS } from '@/lib/taxes'

type OrgNodeRow = Awaited<ReturnType<typeof db.orgNode.findMany>>[number]

export function buildTree(rows: OrgNodeRow[]): OrgNodeData[] {
  const byParent = new Map<string | null, OrgNodeRow[]>()
  for (const r of rows) {
    const key = r.parentId
    if (!byParent.has(key)) byParent.set(key, [])
    byParent.get(key)!.push(r)
  }
  const sortRec = (list: OrgNodeRow[]) =>
    list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))

  function mapNode(r: OrgNodeRow): OrgNodeData {
    const children = byParent.get(r.id) ?? []
    sortRec(children)
    
    let customFields: CustomField[] | null = null
    if (r.customFields) {
      try {
        customFields = JSON.parse(r.customFields) as CustomField[]
      } catch {
        customFields = null
      }
    }

    return {
      id: r.id,
      type: r.type as NodeType,
      parentId: r.parentId,
      name: r.name,
      shortDescription: r.shortDescription,
      fullCharter: r.fullCharter,
      plannedRate: r.plannedRate,
      salary: r.salary,
      allowances: r.allowances,
      instructionShort: r.instructionShort,
      instructionFull: r.instructionFull,
      rate: r.rate,
      status: r.status,
      isVacancy: r.isVacancy,
      customFields,
      color: r.color,
      sortOrder: r.sortOrder,
      children: children.map(mapNode),
    }
  }
  const roots = byParent.get(null) ?? []
  sortRec(roots)
  return roots.map(mapNode)
}

export async function getTree(): Promise<OrgNodeData[]> {
  const rows = await db.orgNode.findMany()
  return buildTree(rows)
}

export async function getInteractions(): Promise<Interaction[]> {
  const rows = await db.interaction.findMany()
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
  if (!row) {
    return DEFAULT_TAX_PARAMS
  }
  try {
    const parsed = JSON.parse(row.payload)
    // Если в БД лежит старая плоская структура — сбрасываем на дефолт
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