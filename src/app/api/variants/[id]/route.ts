import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit, canView } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'
import type { OrgTreeSnapshot } from '@/lib/types'

// GET /api/variants/[id] — полные данные варианта
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }
  const { id } = await ctx.params
  const v = await db.variant.findUnique({ where: { id } })
  if (!v) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  let payload: OrgTreeSnapshot
  try {
    payload = JSON.parse(v.payload) as OrgTreeSnapshot
  } catch {
    payload = { nodes: [], interactions: [], taxParams: { year: 2025, pensionLimit: 2759000, socialLimit: 2220000, rates: { pension: 0.22, medical: 0.051, social: 0.029, injury: 0.002 }, ratesOverLimit: { pension: 0.10, medical: 0.051, social: 0, injury: 0.002 }, ndfl: { baseRate: 0.13, threshold: 5000000, overRate: 0.15 } } }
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

// PUT /api/variants/[id] — обновить метаданные и/или payload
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
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  const existing = await db.variant.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  const data: Record<string, unknown> = {}
  if (body.name !== undefined) data.name = body.name
  if (body.description !== undefined) data.description = body.description
  if (body.payload !== undefined) data.payload = JSON.stringify(body.payload)

  const updated = await db.variant.update({ where: { id }, data })
  await logAction(session, 'update', 'variant', id, { fields: Object.keys(data) })

  return NextResponse.json({ id: updated.id, name: updated.name, updatedAt: updated.updatedAt })
}

// DELETE /api/variants/[id]
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const { id } = await ctx.params

  const existing = await db.variant.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  await db.variant.delete({ where: { id } })
  await logAction(session, 'delete', 'variant', id, { name: existing.name })

  return NextResponse.json({ ok: true })
}
