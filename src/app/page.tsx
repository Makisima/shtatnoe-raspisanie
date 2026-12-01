'use client'

import { useMemo, useState } from 'react'
import { useSession } from 'next-auth/react'
import { LoginForm } from '@/components/auth/login-form'
import { CompanyHeader } from '@/components/company-header'
import { OrgChart } from '@/components/org-chart'
import { EmployeeCard } from '@/components/employee-card'
import { DepartmentCard } from '@/components/department-card'
import { PositionCard } from '@/components/position-card'
import { useUIStore } from '@/lib/ui-store'
import { useOrgTree } from '@/lib/api-hooks'
import { findNode } from '@/lib/tree-utils'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Skeleton } from '@/components/ui/skeleton'

export default function Home() {
  const { data: session, status } = useSession()
  const [tab, setTab] = useState('shtat')

  const { data, isLoading } = useOrgTree()
  // ИСПРАВЛЕНО: в ui-store поле называется selectedNodeId (не selectedId)
  const selectedNodeId = useUIStore((s) => s.selectedNodeId)
  // ИСПРАВЛЕНО: data.nodes (не data.tree) — нормализовано в api-hooks.ts
  const nodes = data?.nodes || []

  const selected = useMemo(
    () => (selectedNodeId ? findNode(nodes, selectedNodeId) : undefined),
    [nodes, selectedNodeId]
  )

  if (status === 'loading' || isLoading) {
    return (
      <div className="flex h-[100dvh] flex-col bg-background text-foreground">
        <Skeleton className="h-20 w-full" />
        <div className="flex-1 p-4">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    )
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
          </TabsList>
        </div>

        <TabsContent value="shtat" className="flex-1 min-h-0 m-0">
          <ResizablePanelGroup direction="horizontal" className="h-full">
            <ResizablePanel defaultSize={60} minSize={30}>
              {/* OrgChart берёт данные сам через useOrgTree() — не нужно прокидывать nodes */}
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
