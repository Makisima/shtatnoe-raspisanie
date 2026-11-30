import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { canManageUsers } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'
import type { UserRole } from '@/lib/types'

const VALID_ROLES: UserRole[] = ['ADMIN', 'EDITOR', 'VIEWER']

interface CreateUserBody {
  email: string
  name?: string
  password: string
  role?: UserRole
}

// GET /api/users — список пользователей (только админ)
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!canManageUsers(session)) {
    return NextResponse.json({ error: 'Только для администратора' }, { status: 403 })
  }

  const users = await db.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  return NextResponse.json(users)
}

// POST /api/users — создать пользователя (только админ)
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!canManageUsers(session)) {
    return NextResponse.json({ error: 'Только для администратора' }, { status: 403 })
  }

  let body: CreateUserBody
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }

  const email = body.email?.trim().toLowerCase()
  const password = body.password
  const role = body.role ?? 'VIEWER'

  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Некорректный email' }, { status: 400 })
  }
  if (!password || password.length < 6) {
    return NextResponse.json({ error: 'Пароль должен быть не короче 6 символов' }, { status: 400 })
  }
  if (!VALID_ROLES.includes(role)) {
    return NextResponse.json({ error: 'Некорректная роль' }, { status: 400 })
  }

  const existing = await db.user.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json({ error: 'Пользователь с таким email уже существует' }, { status: 409 })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await db.user.create({
    data: {
      email,
      name: body.name?.trim() || null,
      passwordHash,
      role,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  })

  await logAction(session, 'create', 'user', user.id, { email, role })

  return NextResponse.json(user, { status: 201 })
}
