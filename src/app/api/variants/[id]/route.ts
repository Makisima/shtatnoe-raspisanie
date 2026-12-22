import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit, canView } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'
import { DEFAULT_TAX_PARAMS } from '@/lib/taxes'
import type { OrgTreeSnapshot } from '@/lib/types'

// GET /api/variants/[id] — полное расписание (метаданные + payload с деревом).
// Используется при открытии расписания из базы и клику по недавним.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }
  const { id } = await ctx.params

  let v
  try {
    v = await db.variant.findUnique({ where: { id } })
  } catch (e) {
    console.error('[api/variants/[id] GET] ошибка:', e)
    return NextResponse.json({ error: 'База недоступна' }, { status: 500 })
  }
  if (!v) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  // Повреждённый payload не должен ломать открытие — отдаём пустой снимок
  let payload: OrgTreeSnapshot
  try {
    payload = JSON.parse(v.payload) as OrgTreeSnapshot
  } catch {
    payload = { nodes: [], interactions: [], taxParams: DEFAULT_TAX_PARAMS }
  }

  return NextResponse.json({
    id: v.id,
    name: v.name,
    description: v.description,
    isAuto: v.isAuto,
    createdBy: v.createdBy,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    payload,
  })
}

// PUT /api/variants/[id] — обновить метаданные и/или payload.
// Используется меню «Файл → Сохранить» для активного расписания из базы.
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const { id } = await ctx.params

  let body: { name?: string; description?: string; payload?: OrgTreeSnapshot }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Некорректное тело запроса' }, { status: 400 })
  }

  let existing
  try {
    existing = await db.variant.findUnique({ where: { id } })
  } catch (e) {
    console.error('[api/variants/[id] PUT] ошибка:', e)
    return NextResponse.json({ error: 'База недоступна' }, { status: 500 })
  }
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  const data: Record<string, unknown> = {}
  if (body.name !== undefined) data.name = body.name
  if (body.description !== undefined) {
    data.description = body.description?.trim() || null
  }
  if (body.payload !== undefined) data.payload = JSON.stringify(body.payload)

  try {
    const updated = await db.variant.update({ where: { id }, data })
    await logAction(session, 'update', 'variant', id, {
      fields: Object.keys(data),
    })
    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      updatedAt: updated.updatedAt,
    })
  } catch (e) {
    console.error('[api/variants/[id] PUT] ошибка записи:', e)
    return NextResponse.json(
      { error: 'Не удалось сохранить изменения' },
      { status: 500 },
    )
  }
}

// DELETE /api/variants/[id] — удалить расписание из базы.
// Используется меню «Файл → Удалить из базы…».
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const { id } = await ctx.params

  let existing
  try {
    existing = await db.variant.findUnique({ where: { id } })
  } catch (e) {
    console.error('[api/variants/[id] DELETE] ошибка:', e)
    return NextResponse.json({ error: 'База недоступна' }, { status: 500 })
  }
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  try {
    await db.variant.delete({ where: { id } })
    await logAction(session, 'delete', 'variant', id, { name: existing.name })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[api/variants/[id] DELETE] ошибка удаления:', e)
    return NextResponse.json(
      { error: 'Не удалось удалить расписание' },
      { status: 500 },
    )
  }
}
