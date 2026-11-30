import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { canEdit, canView } from '@/lib/permissions'
import { getTaxParams, saveTaxParams } from '@/lib/server/org-utils'
import { logAction } from '@/lib/server/audit'
import type { TaxParams } from '@/lib/types'

// GET /api/tax-settings
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }
  return NextResponse.json(await getTaxParams())
}

// PUT /api/tax-settings
export async function PUT(req: Request) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  let body: TaxParams
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Невалидный JSON' }, { status: 400 })
  }
  await saveTaxParams(body)
  await logAction(session, 'update', 'taxSettings', 'default', {})
  return NextResponse.json(body)
}
