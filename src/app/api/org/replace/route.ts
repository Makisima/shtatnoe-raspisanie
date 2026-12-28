import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'
import { saveTaxParams } from '@/lib/server/org-utils'
import type { TaxParams } from '@/lib/types'

// POST /api/org/replace — полная замена живого дерева в БД.
//
// Используется из меню «Файл»:
//   - «Открыть из базы…» (загрузка варианта → дерево варианта становится живым)
//   - «Загрузить из файла…» и «Создать…» (файл/новое расписание становится живым)
//
// Тело: { nodes: OrgNode[] (плоский или вложенный список),
//         interactions?: Interaction[], taxParams?: TaxParams }
//
// Атомарность: замена выполняется в $transaction — при обрыве соединения
// (P1017) или переполнении пула (P2024) база откатывается к прежнему дереву,
// «половинного» состояния (deleteMany прошёл, createMany нет) не бывает.
// maxWait и timeout транзакции увеличены: при «холодном» Supabase после
// включения VPN получение соединения может занять 30–60 секунд.

const VALID_TYPES = new Set(['company', 'department', 'position', 'employee'])

/** Развернуть вложенный список (если узлы пришли с children) в плоский */
function flattenNodes(input: unknown): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  const walk = (arr: unknown) => {
    if (!Array.isArray(arr)) return
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue
      const { children, ...rest } = item as Record<string, unknown>
      out.push(rest)
      if (Array.isArray(children)) walk(children)
    }
  }
  walk(input)
  return out
}

/** Число или null (строковые числа тоже допускаем — старые экспорты) */
function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) {
    return Number(v)
  }
  return null
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }

  let body: {
    nodes?: unknown
    interactions?: unknown
    taxParams?: TaxParams
  }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  const nodes = flattenNodes(body.nodes)
  if (nodes.length === 0) {
    return NextResponse.json(
      { error: 'nodes обязателен и не может быть пустым' },
      { status: 400 },
    )
  }

  // ─── Валидация узлов ───
  const ids = new Set<string>()
  for (const n of nodes) {
    const id = typeof n.id === 'string' ? n.id.trim() : ''
    if (!id) {
      return NextResponse.json(
        { error: 'У каждого узла должен быть id' },
        { status: 400 },
      )
    }
    if (ids.has(id)) {
      return NextResponse.json(
        { error: `Дублирующийся id узла: ${id}` },
        { status: 400 },
      )
    }
    ids.add(id)
    if (!VALID_TYPES.has(String(n.type))) {
      return NextResponse.json(
        { error: `Недопустимый тип узла: ${String(n.type)}` },
        { status: 400 },
      )
    }
    if (typeof n.name !== 'string' || n.name.trim() === '') {
      return NextResponse.json(
        { error: `У узла ${id} пустое название` },
        { status: 400 },
      )
    }
    if (n.parentId === n.id) {
      return NextResponse.json(
        { error: `Узел ${id} ссылается родителем на самого себя` },
        { status: 400 },
      )
    }
  }

  const byId = new Map<string, Record<string, unknown>>()
  for (const n of nodes) byId.set(n.id as string, n)

  for (const n of nodes) {
    const pid = n.parentId
    if (pid != null && !ids.has(pid as string)) {
      return NextResponse.json(
        {
          error: `Узел ${n.id} ссылается на несуществующего родителя ${pid}`,
        },
        { status: 400 },
      )
    }
  }

  // Ровно один корень — организация
  const roots = nodes.filter((n) => n.parentId == null)
  if (roots.length !== 1 || roots[0].type !== 'company') {
    return NextResponse.json(
      { error: 'Дерево должно содержать ровно одну корневую организацию (company)' },
      { status: 400 },
    )
  }

  // Защита от циклов: от каждого узла до корня не больше N шагов
  for (const n of nodes) {
    let steps = 0
    let cur: Record<string, unknown> | undefined = n
    while (cur && cur.parentId != null) {
      cur = byId.get(cur.parentId as string)
      steps++
      if (steps > nodes.length) {
        return NextResponse.json(
          { error: `Цикл в иерархии (узел ${n.id})` },
          { status: 400 },
        )
      }
    }
  }

  // ─── Отображение в строки БД (соглашения как в PUT /api/org/nodes/[id]) ───
  const rows = nodes.map((n, i) => ({
    id: n.id as string,
    // литералы-объединение совместимы и с enum NodeType, и с текстовым полем
    type: n.type as "company" | "department" | "position" | "employee",
    parentId: (n.parentId as string | null) ?? null,
    name: String(n.name),
    shortDescription: (n.shortDescription as string | null) ?? null,
    fullCharter: (n.fullCharter as string | null) ?? null,
    plannedRate: num(n.plannedRate),
    salary: num(n.salary),
    allowances: num(n.allowances),
    instructionShort: (n.instructionShort as string | null) ?? null,
    instructionFull: (n.instructionFull as string | null) ?? null,
    rate: num(n.rate),
    status: (n.status as string | null) ?? null,
    isVacancy: n.isVacancy === true,
    color: (n.color as string | null) ?? null,
    // customFields: массив {id,key,value} → JSON-строка (как в БД)
    customFields: Array.isArray(n.customFields)
      ? JSON.stringify(n.customFields)
      : typeof n.customFields === 'string'
        ? n.customFields
        : null,
    sortOrder: i,
  }))

  // ─── Связи взаимодействия (осиротевшие — отбрасываются) ───
  const rawInteractions = Array.isArray(body.interactions)
    ? (body.interactions as Record<string, unknown>[])
    : []
  const seenIntIds = new Set<string>()
  const interactions: {
    id: string
    fromId: string
    toId: string
    kind: string
    note: string | null
  }[] = []
  rawInteractions.forEach((r, idx) => {
    const fromId = typeof r.fromId === 'string' ? r.fromId : ''
    const toId = typeof r.toId === 'string' ? r.toId : ''
    const kind = typeof r.kind === 'string' ? r.kind : ''
    if (!ids.has(fromId) || !ids.has(toId) || !kind) return
    let id = typeof r.id === 'string' && r.id ? r.id : `int_${idx}`
    if (seenIntIds.has(id)) id = `${id}_${idx}`
    seenIntIds.add(id)
    interactions.push({
      id,
      fromId,
      toId,
      kind,
      note: (r.note as string | null) ?? null,
    })
  })

  // ─── Замена — атомарно (всё или ничего) ───
  await db.$transaction(
    async (tx) => {
      await tx.interaction.deleteMany()
      await tx.orgNode.deleteMany()

      for (let i = 0; i < rows.length; i += 200) {
        await tx.orgNode.createMany({ data: rows.slice(i, i + 200) })
      }
      for (let i = 0; i < interactions.length; i += 200) {
        await tx.interaction.createMany({ data: interactions.slice(i, i + 200) })
      }
    },
    { maxWait: 30_000, timeout: 90_000 },
  )

  if (body.taxParams && typeof body.taxParams === 'object') {
    await saveTaxParams(body.taxParams)
  }

  await logAction(session, 'replace', 'orgTree', 'root', {
    nodes: rows.length,
    interactions: interactions.length,
  })

  return NextResponse.json({
    ok: true,
    nodes: rows.length,
    interactions: interactions.length,
  })
}
