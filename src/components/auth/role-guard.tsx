'use client'

import { useSession } from 'next-auth/react'
import { canEdit, isAdmin } from '@/lib/permissions'

// Скрывает детей, если у пользователя нет прав на редактирование
export function CanEdit({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession()
  if (!canEdit(session)) return null
  return <>{children}</>
}

// Скрывает детей, если пользователь не админ
export function IsAdmin({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession()
  if (!isAdmin(session)) return null
  return <>{children}</>
}
