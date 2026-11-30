import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { canManageUsers } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'
import type { UserRole } from '@/lib/types'

const VALID_ROLES: UserRole[] = ['ADMIN', 'EDITOR', 'VIEWER']

interface UpdateUserBody {
  email?: string
  name?: string | null
  role?: UserRole
  isActive?: boolean
  password?: string
}

// PUT /api/users/[id]
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canManageUsers(session)) {
    return NextResponse.json({ error: 'Только для администратора' }, { status: 403 })
  }
  const { id } = await ctx.params

  const currentUserId = (session?.user as any)?.id
  if (id === currentUserId) {
    return NextResponse.json(
      { error: 'Нельзя редактировать самого себя через этот роут' },
      { status: 400 },
    )
  }

  let body: UpdateUserBody
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  const existing = await db.user.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  // Защита: нельзя удалить последнего админа
  if (existing.role === 'ADMIN' && body.role !== 'ADMIN' && body.isActive !== false) {
    const adminCount = await db.user.count({ where: { role: 'ADMIN', isActive: true } })
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: 'Нельзя понизить последнего активного администратора' },
        { status: 400 },
      )
    }
  }

  const data: Record<string, unknown> = {}
  if (body.email !== undefined) {
    const email = body.email.trim().toLowerCase()
    if (!email.includes('@')) {
      return NextResponse.json({ error: 'Некорректный email' }, { status: 400 })
    }
    data.email = email
  }
  if (body.name !== undefined) data.name = body.name?.trim() || null
  if (body.role !== undefined) {
    if (!VALID_ROLES.includes(body.role)) {
      return NextResponse.json({ error: 'Некорректная роль' }, { status: 400 })
    }
    data.role = body.role
  }
  if (body.isActive !== undefined) data.isActive = body.isActive
  if (body.password !== undefined) {
    if (body.password.length < 6) {
      return NextResponse.json({ error: 'Пароль должен быть не короче 6 символов' }, { status: 400 })
    }
    data.passwordHash = await bcrypt.hash(body.password, 10)
  }

  const updated = await db.user.update({
    where: { id },
    data,
    select: { id: true, email: true, name: true, role: true, isActive: true, updatedAt: true },
  })

  await logAction(session, 'update', 'user', id, { fields: Object.keys(data) })

  return NextResponse.json(updated)
}

// DELETE /api/users/[id]
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canManageUsers(session)) {
    return NextResponse.json({ error: 'Только для администратора' }, { status: 403 })
  }
  const { id } = await ctx.params

  const currentUserId = (session?.user as any)?.id
  if (id === currentUserId) {
    return NextResponse.json({ error: 'Нельзя удалить самого себя' }, { status: 400 })
  }

  const existing = await db.user.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Не найдено' }, { status: 404 })

  if (existing.role === 'ADMIN') {
    const adminCount = await db.user.count({ where: { role: 'ADMIN', isActive: true } })
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: 'Нельзя удалить последнего активного администратора' },
        { status: 400 },
      )
    }
  }

  await db.user.delete({ where: { id } })
  await logAction(session, 'delete', 'user', id, { email: existing.email })

  return NextResponse.json({ ok: true })
}
