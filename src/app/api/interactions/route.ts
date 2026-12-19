import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit, canView } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'

const VALID_KINDS = ['functional', 'coordination', 'information', 'cooperation', 'custom']

// GET /api/interactions — все связи взаимодействия
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }
  const rows = await db.interaction.findMany({ orderBy: { createdAt: 'asc' } })
  return NextResponse.json({ interactions: rows })
}

interface CreateInteractionBody {
  id?: string
  fromId: string
  toId: string
  kind: string
  note?: string
}

// POST /api/interactions — создать связь
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }

  let body: CreateInteractionBody
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  if (!body.fromId || !body.toId) {
    return NextResponse.json({ error: 'fromId и toId обязательны' }, { status: 400 })
  }
  if (!body.kind || !VALID_KINDS.includes(body.kind)) {
    return NextResponse.json(
      { error: `kind должен быть одним из: ${VALID_KINDS.join(', ')}` },
      { status: 400 },
    )
  }
  if (body.fromId === body.toId) {
    return NextResponse.json({ error: 'Нельзя создать связь узла с самим собой' }, { status: 400 })
  }

  // Оба узла должны существовать
  const [fromNode, toNode] = await Promise.all([
    db.orgNode.findUnique({ where: { id: body.fromId } }),
    db.orgNode.findUnique({ where: { id: body.toId } }),
  ])
  if (!fromNode || !toNode) {
    return NextResponse.json({ error: 'Узел связи не найден' }, { status: 404 })
  }

  // Идемпотентность: если такая связь уже есть — возвращаем её
  const existing = await db.interaction.findFirst({
    where: { fromId: body.fromId, toId: body.toId, kind: body.kind },
  })
  if (existing) {
    return NextResponse.json(existing)
  }

  const created = await db.interaction.create({
    data: {
      ...(body.id ? { id: body.id } : {}),
      fromId: body.fromId,
      toId: body.toId,
      kind: body.kind,
      note: body.note?.trim() || null,
    },
  })

  await logAction(session, 'create', 'interaction', created.id, {
    fromId: created.fromId,
    toId: created.toId,
    kind: created.kind,
  })

  return NextResponse.json(created, { status: 201 })
}
