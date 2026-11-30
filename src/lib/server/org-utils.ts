// Серверные хелперы для API-роутов: преобразование Prisma-записей в доменные типы
import { db } from '@/lib/db'
import type { OrgNodeData, NodeType, TaxParams } from '@/lib/types'

// Превращаем плоский список OrgNode из БД во вложенное дерево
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

export async function getTaxParams(): Promise<TaxParams> {
  const row = await db.taxSettings.findUnique({ where: { id: 'default' } })
  if (!row) {
    const { DEFAULT_TAX_PARAMS } = await import('@/lib/types')
    return DEFAULT_TAX_PARAMS
  }
  try {
    return JSON.parse(row.payload) as TaxParams
  } catch {
    const { DEFAULT_TAX_PARAMS } = await import('@/lib/types')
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
