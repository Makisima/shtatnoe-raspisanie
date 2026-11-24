import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'
import type { NodeType } from '@/lib/types'

const VALID_TYPES: NodeType[] = ['company', 'department', 'position', 'employee']

interface CreateBody {
  type: NodeType
  parentId?: string | null
  name: string
  shortDescription?: string
  fullCharter?: string
  plannedRate?: number
  salary?: number
  allowances?: string
  instructionShort?: string
  instructionFull?: string
  rate?: number
  status?: string
  isVacancy?: boolean
  color?: string
  sortOrder?: number
}

// POST /api/org/nodes — создать узел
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

  if (!body.name || !body.type || !VALID_TYPES.includes(body.type)) {
    return NextResponse.json({ error: 'name и type обязательны' }, { status: 400 })
  }

  // Если создаётся не company, parentId обязателен
  if (body.type !== 'company' && !body.parentId) {
    return NextResponse.json({ error: 'parentId обязателен для не-company узлов' }, { status: 400 })
  }

  // Если company уже существует — не даём создать вторую (одна организация в системе)
  if (body.type === 'company') {
    const existing = await db.orgNode.findFirst({ where: { type: 'company' } })
    if (existing) {
      return NextResponse.json({ error: 'Организация уже существует' }, { status: 409 })
    }
  }

  // Если есть parentId — проверяем существование
  if (body.parentId) {
    const parent = await db.orgNode.findUnique({ where: { id: body.parentId } })
    if (!parent) {
      return NextResponse.json({ error: 'Родитель не найден' }, { status: 404 })
    }
  }

  // sortOrder autoincrement внутри родителя
  let sortOrder = body.sortOrder ?? 0
  if (body.sortOrder === undefined) {
    const siblings = await db.orgNode.count({ where: { parentId: body.parentId ?? null } })
    sortOrder = siblings
  }

  const node = await db.orgNode.create({
    data: {
      type: body.type,
      parentId: body.parentId ?? null,
      name: body.name,
      shortDescription: body.shortDescription ?? null,
      fullCharter: body.fullCharter ?? null,
      plannedRate: body.plannedRate ?? null,
      salary: body.salary ?? null,
      allowances: body.allowances ?? null,
      instructionShort: body.instructionShort ?? null,
      instructionFull: body.instructionFull ?? null,
      rate: body.rate ?? null,
      status: body.status ?? null,
      isVacancy: body.isVacancy ?? false,
      color: body.color ?? null,
      sortOrder,
    },
  })

  await logAction(session, 'create', 'orgNode', node.id, { type: node.type, name: node.name })

  return NextResponse.json(node, { status: 201 })
}
