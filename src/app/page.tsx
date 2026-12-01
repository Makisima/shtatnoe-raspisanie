'use client'

import { useMemo, useState } from 'react'
import { useSession } from 'next-auth/react'
import { LoginForm } from '@/components/auth/login-form'
import { CompanyHeader } from '@/components/company-header'
import { OrgTree } from '@/components/org-tree'
import { OrgChart } from '@/components/org-chart'
import { EmployeeCard } from '@/components/employee-card'
import { DepartmentCard } from '@/components/department-card'
import { PositionCard } from '@/components/position-card'
import { InteractionsPanel } from '@/components/interactions-panel'
import { UsersManager } from '@/components/admin/users-manager'
import { useUIStore } from '@/lib/ui-store'
import { useOrgTree } from '@/lib/api-hooks'
import { findNode, getPath } from '@/lib/tree-utils'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'

export default function Home() {
  const { data: session, status } = useSession()
  const [tab, setTab] = useState('shtat')
  
  const { data, isLoading } = useOrgTree()
  const selectedId = useUIStore((s) => s.selectedId)
  const nodes = data?.tree || []

  const selected = useMemo(
    () => (selectedId ? findNode(nodes, selectedId) : undefined),
    [nodes, selectedId]
  )

  if (status === 'loading' || isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Загрузка…</div>
  }

  if (!session?.user) {
    return <LoginForm />
  }

  const renderCard = () => {
    if (!selected) return <div className="p-4 text-muted-foreground">Выберите узел в схеме</div>
    if (selected.type === 'employee') return <EmployeeCard node={selected} />
    if (selected.type === 'position') return <PositionCard node={selected} />
    return <DepartmentCard node={selected} />
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-background text-foreground">
      <CompanyHeader />
      
      <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col min-h-0">
        <div className="border-b px-4">
          <TabsList>
            <TabsTrigger value="shtat">Штатное расписание</TabsTrigger>
            {/* Здесь можно добавить таб Пользователи для админа */}
          </TabsList>
        </div>

        <TabsContent value="shtat" className="flex-1 min-h-0 m-0">
          <ResizablePanelGroup direction="horizontal" className="h-full">
            <ResizablePanel defaultSize={60} minSize={30}>
              <OrgChart />
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={40} minSize={30}>
              <div className="h-full overflow-auto p-4">
                {renderCard()}
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </TabsContent>
      </Tabs>
    </div>
  )
}