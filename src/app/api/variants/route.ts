import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canView, canEdit } from '@/lib/permissions'
import { getTree, getTaxParams, getInteractions } from '@/lib/server/org-utils'
import { logAction } from '@/lib/server/audit'
import type { OrgTreeSnapshot } from '@/lib/types'

// GET /api/variants — список кратких карточек сохранённых расписаний.
// Используется меню «Файл → Открыть из базы…» и списком недавних.
// Возвращает только метаданные (без payload) — список лёгкий.
/** Число узлов в сохранённом снимке (payload хранится JSON-строкой) */
function countSnapshotNodes(payload: string): number {
  try {
    const parsed = JSON.parse(payload) as { nodes?: unknown }
    return Array.isArray(parsed.nodes) ? parsed.nodes.length : 0
  } catch {
    return 0
  }
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }

  try {
    const rows = await db.variant.findMany({
      orderBy: { updatedAt: 'desc' },
      // автор нужен для карточки варианта; без include поле author всегда null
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
        // число узлов в сохранённом снимке — чтобы в списке было видно,
        // отличаются ли варианты по содержимому
        nodeCount: countSnapshotNodes(r.payload),
      })),
    )
  } catch (e) {
    // Таблица Variant отсутствует (db push не выполнялся) или сбой пулера
    console.error('[api/variants GET] ошибка:', e)
    return NextResponse.json(
      { error: 'База недоступна или таблица Variant не создана' },
      { status: 500 },
    )
  }
}

// POST /api/variants — сохранить новое расписание в базу.
// Тело: { name, description?, payload? }
//   - payload передаёт меню «Файл → Сохранить как…» (снимок с экрана);
//   - без payload сохраняется снимок текущего живого дерева из БД.
interface CreateBody {
  name: string
  description?: string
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
    return NextResponse.json({ error: 'Некорректное тело запроса' }, { status: 400 })
  }

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'Укажите название расписания' }, { status: 400 })
  }

  let snapshot: OrgTreeSnapshot
  if (body.payload) {
    snapshot = body.payload
  } else {
    // Снимок текущего живого дерева (таблица OrgNode)
    snapshot = {
      nodes: await getTree(),
      taxParams: await getTaxParams(),
      interactions: await getInteractions(),
    }
  }

  try {
    const variant = await db.variant.create({
      data: {
        name: body.name.trim(),
        description: body.description?.trim() || null,
        payload: JSON.stringify(snapshot),
        createdBy: (session?.user as any)?.id ?? null,
      },
    })

    await logAction(session, 'create', 'variant', variant.id, {
      name: variant.name,
    })

    return NextResponse.json(
      {
        id: variant.id,
        name: variant.name,
        description: variant.description,
        createdAt: variant.createdAt,
      },
      { status: 201 },
    )
  } catch (e) {
    console.error('[api/variants POST] ошибка:', e)
    return NextResponse.json(
      { error: 'Не удалось сохранить расписание в базу' },
      { status: 500 },
    )
  }
}
