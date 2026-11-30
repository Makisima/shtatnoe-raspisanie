'use client'

import { signOut, useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { LogOut, User as UserIcon, Shield, Eye, Pencil } from 'lucide-react'
import { ROLE_LABELS } from '@/lib/permissions'
import type { UserRole } from '@/lib/types'

const ROLE_ICONS: Record<UserRole, React.ComponentType<{ className?: string }>> = {
  ADMIN: Shield,
  EDITOR: Pencil,
  VIEWER: Eye,
}

export function UserMenu() {
  const { data: session } = useSession()
  if (!session?.user) return null

  const role = (session.user as any).role as UserRole
  const Icon = ROLE_ICONS[role] ?? UserIcon
  const initials = (session.user.name || session.user.email || '?')
    .slice(0, 2)
    .toUpperCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 px-2 gap-2">
          <Avatar className="w-7 h-7">
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="hidden sm:flex flex-col items-start leading-tight">
            <span className="text-sm font-medium">{session.user.name || session.user.email}</span>
            <span className="text-xs text-muted-foreground">{ROLE_LABELS[role]}</span>
          </div>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span>{session.user.name || 'Без имени'}</span>
          <span className="text-xs font-normal text-muted-foreground">{session.user.email}</span>
          <Badge variant="secondary" className="w-fit mt-1 gap-1">
            <Icon className="w-3 h-3" />
            {ROLE_LABELS[role]}
          </Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signOut({ redirect: false })} className="text-red-600">
          <LogOut className="mr-2 h-4 w-4" />
          Выйти
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
