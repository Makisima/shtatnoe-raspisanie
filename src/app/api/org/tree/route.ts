import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canView } from '@/lib/permissions'
import { getTree, getTaxParams } from '@/lib/server/org-utils'

// GET /api/org/tree — полное дерево + налоги одним запросом
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!canView(session)) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }

  const [tree, taxParams] = await Promise.all([getTree(), getTaxParams()])
  return NextResponse.json({ tree, taxParams })
}
