'use client'

import { useSession } from 'next-auth/react'
import { LoginForm } from '@/components/auth/login-form'
import { UserMenu } from '@/components/auth/user-menu'
import { IsAdmin } from '@/components/auth/role-guard'
import { OrgTreeView } from '@/components/org/org-tree-view'
import { UsersManager } from '@/components/admin/users-manager'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Building2, Users } from 'lucide-react'
import { useState } from 'react'

export default function Home() {
  const { data: session, status } = useSession()
  const [tab, setTab] = useState('shtat')

  // Пока сессия проверяется
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Загрузка…
      </div>
    )
  }

  // Не залогинен → форма входа
  if (!session?.user) {
    return <LoginForm />
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold truncate">
                Штатное расписание + ФОТ
              </h1>
              <p className="text-xs text-muted-foreground truncate">
                АО «Интеркросс» — многопользовательский режим
              </p>
            </div>
            <Badge variant="outline" className="ml-2 hidden sm:inline-flex">
              v2 · серверная БД
            </Badge>
          </div>
          <UserMenu />
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="shtat" className="gap-2">
              <Building2 className="w-4 h-4" />
              Штатное расписание
            </TabsTrigger>
            <IsAdmin>
              <TabsTrigger value="users" className="gap-2">
                <Users className="w-4 h-4" />
                Пользователи
              </TabsTrigger>
            </IsAdmin>
          </TabsList>

          <TabsContent value="shtat" className="mt-4">
            <OrgTreeView />
          </TabsContent>

          <IsAdmin>
            <TabsContent value="users" className="mt-4">
              <UsersManager />
            </TabsContent>
          </IsAdmin>
        </Tabs>
      </main>

      <footer className="mt-auto border-t bg-white py-3">
        <div className="max-w-7xl mx-auto px-4 text-xs text-muted-foreground text-center">
          Демонстрационный референс · Next.js 16 · Prisma · NextAuth · PostgreSQL-ready
        </div>
      </footer>
    </div>
  )
}
