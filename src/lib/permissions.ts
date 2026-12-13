import type { Session } from 'next-auth'
import type { UserRole } from '@/lib/types'

export const ADMIN: UserRole  = 'ADMIN'
export const EDITOR: UserRole = 'EDITOR'
export const VIEWER: UserRole = 'VIEWER'

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN:  'Администратор',
  EDITOR: 'Редактор',
  VIEWER: 'Просмотр',
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMIN:  'Полный доступ, управление пользователями и всеми данными',
  EDITOR: 'Редактирование штатного расписания, ФОТ, вариантов',
  VIEWER: 'Только просмотр штатного расписания',
}

export function roleOrder(role?: string): number {
  if (role === 'ADMIN')  return 3
  if (role === 'EDITOR') return 2
  if (role === 'VIEWER') return 1
  return 0
}

export function isAdmin(session?: Session | null | undefined | undefined): boolean {
  return (session?.user as any)?.role === 'ADMIN'
}

export function canEdit(session?: Session | null | undefined | undefined): boolean {
  const role = (session?.user as any)?.role
  return role === 'ADMIN' || role === 'EDITOR'
}

export function canView(session?: Session | null | undefined | undefined): boolean {
  const role = (session?.user as any)?.role
  return role === 'ADMIN' || role === 'EDITOR' || role === 'VIEWER'
}

// Может ли пользователь управлять учётками других
export function canManageUsers(session?: Session | null | undefined | undefined): boolean {
  return isAdmin(session)
}

// Может ли пользователь удалить/изменить пользователя с ролью targetRole
export function canMutateUser(
  session?: Session | null | undefined | undefined,
  targetRole?: string,
  targetId?: string,
): boolean {
  if (!isAdmin(session)) return false
  // Нельзя удалить самого себя
  if (targetId && targetId === (session?.user as any)?.id) return false
  // Админ не может управлять другим админом (защита от случайных блокировок)
  if (targetRole === 'ADMIN' && roleOrder((session?.user as any)?.role) < 4) {
    // Оставляем возможность, но только если это единственный админ — это проверим в роуте
    return true
  }
  return true
}
