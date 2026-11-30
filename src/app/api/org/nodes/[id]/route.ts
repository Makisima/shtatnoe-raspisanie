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

  const updated = await db.orgNode.update({ where: { id }, data })
  await logAction(session, 'update', 'orgNode', id, { fields: Object.keys(data) })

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
