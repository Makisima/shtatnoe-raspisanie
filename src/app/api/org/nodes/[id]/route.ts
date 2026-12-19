import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit, canView } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'

// GET /api/org/nodes/[id]
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }
  const { id } = await ctx.params
  const node = await db.orgNode.findUnique({ where: { id } })
  if (!node) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })
  return NextResponse.json(node)
}

// Разрешённые типы родителей для каждого типа узла.
// Должно совпадать с валидацией moveNode в src/lib/store.ts.
const ALLOWED_PARENTS: Record<string, string[]> = {
  company: [],
  department: ['company', 'department'],
  position: ['department', 'company'],
  employee: ['position', 'department'],
}

// PUT /api/org/nodes/[id]
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const { id } = await ctx.params

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  const existing = await db.orgNode.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  // Белый список обновляемых полей
  const allowed: string[] = [
    'name', 'shortDescription', 'fullCharter',
    'plannedRate', 'salary', 'allowances',
    'instructionShort', 'instructionFull',
    'rate', 'status', 'isVacancy',
    'color', 'sortOrder', 'parentId',
  ]
  const data: Record<string, unknown> = {}
  for (const k of allowed) {
    if (k in body) data[k] = body[k]
  }

  // customFields: в БД хранится JSON-строкой, от клиента приходит массивом
  // { id, key, value }[] — сериализуем. null/строка проходят как есть.
  if ('customFields' in body) {
    const cf = body.customFields
    if (cf === null || cf === undefined) {
      data.customFields = null
    } else if (typeof cf === 'string') {
      data.customFields = cf
    } else {
      data.customFields = JSON.stringify(cf)
    }
  }

  // ─── Валидация перемещения (parentId изменился) ───
  if (
    data.parentId !== undefined &&
    data.parentId !== existing.parentId
  ) {
    const newParentId = data.parentId as string | null

    if (newParentId === null) {
      return NextResponse.json(
        { error: 'Нельзя убрать родителя у узла (только корневая организация имеет parentId = null)' },
        { status: 400 },
      )
    }

    if (newParentId === id) {
      return NextResponse.json(
        { error: 'Нельзя переместить узел в самого себя' },
        { status: 400 },
      )
    }

    const parent = await db.orgNode.findUnique({ where: { id: newParentId } })
    if (!parent) {
      return NextResponse.json({ error: 'Новый родитель не найден' }, { status: 404 })
    }

    // Иерархия типов: department → company|department, и т.д.
    const allowedTypes = ALLOWED_PARENTS[existing.type] ?? []
    if (!allowedTypes.includes(parent.type)) {
      return NextResponse.json(
        {
          error: `Недопустимая иерархия: «${existing.type}» не может подчиняться «${parent.type}»`,
        },
        { status: 400 },
      )
    }

    // Защита от цикла: новый родитель не может лежать в поддереве узла.
    // Поднимаемся от нового родителя вверх до корня.
    let cursorId: string | null = newParentId
    const visited = new Set<string>()
    while (cursorId) {
      if (cursorId === id) {
        return NextResponse.json(
          { error: 'Нельзя переместить узел внутрь собственного поддерева' },
          { status: 400 },
        )
      }
      if (visited.has(cursorId)) break // защита от зацикленных данных в БД
      visited.add(cursorId)
      const row: { parentId: string | null } | null =
        await db.orgNode.findUnique({
          where: { id: cursorId },
          select: { parentId: true },
        })
      cursorId = row?.parentId ?? null
    }
  }

  const updated = await db.orgNode.update({ where: { id }, data })

  await logAction(session, 'update', 'orgNode', id, {
    fields: Object.keys(data),
    ...(data.parentId !== undefined && data.parentId !== existing.parentId
      ? { move: { from: existing.parentId, to: data.parentId } }
      : {}),
  })

  return NextResponse.json(updated)
}

// DELETE /api/org/nodes/[id] — каскадно удаляет поддерево
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const { id } = await ctx.params

  const existing = await db.orgNode.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  // Не даём удалить company (организацию) — только через специальный эндпоинт
  if (existing.type === 'company') {
    return NextResponse.json(
      { error: 'Нельзя удалить корневую организацию через этот роут' },
      { status: 400 },
    )
  }

  // Cascade настроен в схеме через onDelete: Cascade
  await db.orgNode.delete({ where: { id } })
  await logAction(session, 'delete', 'orgNode', id, { type: existing.type, name: existing.name })

  return NextResponse.json({ ok: true })
}
