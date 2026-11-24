import { db } from '@/lib/db'
import type { Session } from 'next-auth'

// Записывает действие в audit log. Никогда не бросает — аудит не должен ломать основной запрос.
export async function logAction(
  session: Session | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details?: Record<string, unknown> | null,
): Promise<void> {
  try {
    const userId = (session?.user as any)?.id ?? null
    await db.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId: entityId ?? null,
        details: details ? JSON.stringify(details) : null,
      },
    })
  } catch (e) {
    // Тихо логируем, не падаем
    console.error('[audit] failed to write log:', e)
  }
}
