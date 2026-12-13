import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canView, canEdit } from '@/lib/permissions'
import { getTree, getTaxParams } from '@/lib/server/org-utils'
import { logAction } from '@/lib/server/audit'
import type { OrgTreeSnapshot } from '@/lib/types'

// GET /api/variants — список кратких карточек вариантов
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }

  const rows = await db.variant.findMany({
    orderBy: { updatedAt: 'desc' },
    include: { author: { select: { name: true, email: true } } },
  })

  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isAuto: r.isAuto,
      createdBy: r.createdBy,
      authorName: r.author?.name ?? r.author?.email ?? null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  )
}

// POST /api/variants — создать вариант из текущего состояния БД
// В теле можно передать name и description; payload берётся из текущего дерева
interface CreateBody {
  name: string
  description?: string
  // Если передать payload — он сохранится как есть (иначе снапшот текущего состояния)
  payload?: OrgTreeSnapshot
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }

  let body: CreateBody
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'name обязательно' }, { status: 400 })
  }

  const snapshot: OrgTreeSnapshot = body.payload ?? {
    nodes: await getTree(),
    taxParams: await getTaxParams(),
    interactions: [],
  }

  const variant = await db.variant.create({
    data: {
      name: body.name,
      description: body.description ?? null,
      payload: JSON.stringify(snapshot),
      createdBy: (session?.user as any)?.id ?? null,
    },
  })

  await logAction(session, 'create', 'variant', variant.id, { name: variant.name })

  return NextResponse.json(
    {
      id: variant.id,
      name: variant.name,
      description: variant.description,
      createdAt: variant.createdAt,
    },
    { status: 201 },
  )
}
