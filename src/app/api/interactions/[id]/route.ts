import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { canEdit } from '@/lib/permissions'
import { logAction } from '@/lib/server/audit'

// DELETE /api/interactions/[id] — удалить связь
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!canEdit(session)) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const { id } = await ctx.params

  const existing = await db.interaction.findUnique({ where: { id } })
  if (!existing) {
    // Связи уже нет — считаем удаление успешным (идемпотентность)
    return NextResponse.json({ ok: true })
  }

  await db.interaction.delete({ where: { id } })
  await logAction(session, 'delete', 'interaction', id, {
    fromId: existing.fromId,
    toId: existing.toId,
    kind: existing.kind,
  })

  return NextResponse.json({ ok: true })
}
