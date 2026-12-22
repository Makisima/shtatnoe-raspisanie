// Серверные хелперы для API-роутов: преобразование Prisma-записей в доменные типы.
// Версия из пакета optional-interactions: добавлена getInteractions()
// (связи взаимодействия хранятся в БД, модель Interaction).
import { db } from '@/lib/db'
import type {
  OrgNodeData,
  NodeType,
  EmployeeStatus,
  TaxParams,
  Interaction,
  CustomField,
} from '@/lib/types'
import { DEFAULT_TAX_PARAMS } from '@/lib/taxes'

type OrgNodeRow = Awaited<ReturnType<typeof db.orgNode.findMany>>[number]

/**
 * customFields в БД — JSON-строка вида [{"id","key","value"}].
 * Возвращаем массив для доменной модели; при любой ошибке — undefined.
 */
function parseCustomFields(raw: string | null): CustomField[] | undefined {
  if (!raw) return undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as CustomField[]) : undefined
  } catch {
    return undefined
  }
}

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
    // allowances в БД может храниться строкой (SQLite) или числом (Float) —
    // приводим к числу, как его ожидает доменная модель OrgNode
    allowances:
      r.allowances === null || r.allowances === undefined
        ? undefined
        : Number(r.allowances) || undefined,
    instructionShort: r.instructionShort ?? undefined,
    instructionFull: r.instructionFull ?? undefined,
    rate: r.rate ?? undefined,
    status: (r.status ?? undefined) as EmployeeStatus | undefined,
    isVacancy: r.isVacancy,
    // Пользовательские поля: JSON-строка из БД → массив
    customFields: parseCustomFields(r.customFields),
    color: r.color ?? undefined,
  }
}

/** Flat: для /api/org/tree и api-hooks (data.nodes) */
export async function getTree(): Promise<OrgNodeData[]> {
  const rows = await db.orgNode.findMany({ orderBy: { sortOrder: 'asc' } })
  return rows.map(mapRow)
}

/**
 * Все связи взаимодействия из БД.
 * Связи, ссылающиеся на удалённые узлы («осиротевшие»), отфильтровываются —
 * так в приложении не появляются связи с несуществующими подразделениями.
 */
export async function getInteractions(): Promise<Interaction[]> {
  // ПОСЛЕДОВАТЕЛЬНО — иначе deadlock при connection_limit=1
  const nodes = await db.orgNode.findMany({ select: { id: true } })
  const rows = await db.interaction.findMany({ orderBy: { createdAt: 'asc' } })
  
  const nodeIds = new Set(nodes.map((n) => n.id))
  return rows
    .filter((r) => nodeIds.has(r.fromId) && nodeIds.has(r.toId))
    .map((r) => ({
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
    // payload может быть строкой (SQLite) или уже объектом (PostgreSQL Json)
    const parsed =
      typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload
    if (parsed && typeof parsed === 'object' && 'ndflRate' in parsed) {
      // Старый плоский формат — возвращаем значения по умолчанию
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