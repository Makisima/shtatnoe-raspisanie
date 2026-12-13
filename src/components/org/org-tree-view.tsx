'use client'

import { useState } from 'react'
import { useOrgTree, useDeleteNode } from '@/lib/api-hooks'
import type { OrgNodeData, NodeType } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Building2,
  Users,
  Briefcase,
  User,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { NodeEditor } from './node-editor'
import { CanEdit } from '@/components/auth/role-guard'
import { useSession } from 'next-auth/react'
import { canEdit } from '@/lib/permissions'

const TYPE_META: Record<NodeType, { icon: React.ComponentType<{ className?: string }>; label: string; color: string }> = {
  company:    { icon: Building2, label: 'Организация',   color: 'bg-slate-100 text-slate-900' },
  department: { icon: Users,     label: 'Подразделение', color: 'bg-emerald-100 text-emerald-900' },
  position:   { icon: Briefcase, label: 'Должность',    color: 'bg-amber-100 text-amber-900' },
  employee:   { icon: User,      label: 'Сотрудник',    color: 'bg-sky-100 text-sky-900' },
}

function formatMoney(v?: number | null) {
  if (v == null) return '—'
  return new Intl.NumberFormat('ru-RU').format(v) + ' ₽'
}

function NodeRow({ node, depth }: { node: OrgNodeData; depth: number }) {
  const [open, setOpen] = useState(depth < 2)
  const [editing, setEditing] = useState(false)
  const [creating, setCreating] = useState(false)
  const deleteNode = useDeleteNode()
  const { data: session } = useSession()
  const editable = canEdit(session as any)

  const meta = TYPE_META[node.type]
  const Icon = meta.icon
  const hasChildren = (node.children?.length ?? 0) > 0

  // Allowed child types
  const allowedChildren: NodeType[] =
    node.type === 'company' ? ['department']
    : node.type === 'department' ? ['position']
    : node.type === 'position' ? ['employee']
    : []

  return (
    <div className="border-l border-slate-200 last:border-l-0">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div
          className="flex items-center gap-2 py-2 px-3 hover:bg-slate-50 rounded-md group"
          style={{ paddingLeft: `${depth * 16 + 12}px` }}
        >
          {hasChildren ? (
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <ChevronRight className={`h-4 w-4 transition-transform ${open ? 'rotate-90' : ''}`} />
              </Button>
            </CollapsibleTrigger>
          ) : (
            <div className="w-6" />
          )}

          <div className={`w-7 h-7 rounded-md flex items-center justify-center ${meta.color}`}>
            <Icon className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium truncate">{node.name}</span>
              {node.isVacancy && (
                <Badge variant="outline" className="text-orange-700 border-orange-300">
                  Вакансия
                </Badge>
              )}
              {node.type === 'position' && (
                <>
                  {node.plannedRate != null && (
                    <Badge variant="secondary" className="text-xs">
                      Штат: {node.plannedRate}
                    </Badge>
                  )}
                  {node.salary != null && (
                    <Badge variant="secondary" className="text-xs gap-1">
                      <TrendingUp className="w-3 h-3" />
                      {formatMoney(node.salary)}
                    </Badge>
                  )}
                </>
              )}
              {node.type === 'employee' && node.rate != null && (
                <Badge variant="secondary" className="text-xs">
                  Ставка: {node.rate}
                </Badge>
              )}
            </div>
            {node.shortDescription && (
              <div className="text-xs text-muted-foreground truncate">{node.shortDescription}</div>
            )}
          </div>

          {editable && (
            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              {allowedChildren.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => {
                    setCreating(true)
                    if (!open) setOpen(true)
                  }}
                  title="Добавить"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setEditing(true)}
                title="Редактировать"
              >
                <Pencil className="h-4 w-4" />
              </Button>
              {node.type !== 'company' && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-red-600 hover:text-red-700"
                  onClick={() => {
                    if (confirm(`Удалить «${node.name}»? Все дочерние узлы будут удалены.`)) {
                      deleteNode.mutate(node.id)
                    }
                  }}
                  title="Удалить"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        </div>

        <CollapsibleContent>
          {node.children?.map((child) => (
            <NodeRow key={child.id} node={child} depth={depth + 1} />
          ))}
        </CollapsibleContent>
      </Collapsible>

      {editing && (
        <NodeEditor
          mode="edit"
          node={node}
          onClose={() => setEditing(false)}
        />
      )}
      {creating && (
        <NodeEditor
          mode="create"
          parentNode={node}
          defaultType={allowedChildren[0]}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}

export function OrgTreeView() {
  const { data, isLoading, error } = useOrgTree()
  const { data: session } = useSession()
  const editable = canEdit(session as any)

  if (isLoading) {
    return (
      <div className="space-y-2 p-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-3/4 ml-4" />
        <Skeleton className="h-12 w-2/3 ml-8" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Не удалось загрузить штатное расписание: {(error as Error).message}
      </div>
    )
  }

  const tree = data?.nodes ?? []

  if (tree.length === 0) {
    return (
      <div className="p-8 text-center space-y-2">
        <Building2 className="w-10 h-10 mx-auto text-muted-foreground" />
        <div className="text-lg font-medium">Данные не инициализированы</div>
        <p className="text-sm text-muted-foreground">
          {editable
            ? 'Нажмите «Инициализация» в панели администратора, чтобы загрузить демо-данные.'
            : 'Обратитесь к администратору для инициализации штатного расписания.'}
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border">
      <div className="p-3 border-b bg-slate-50/50">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium text-muted-foreground">
            Штатное расписание
          </div>
          <div className="text-xs text-muted-foreground">
            Всего узлов: {tree.length}
          </div>
        </div>
      </div>
      <div className="p-2 max-h-[70vh] overflow-y-auto">
        {tree.map((node: any) => (
          <NodeRow key={node.id} node={node} depth={0} />
        ))}
      </div>
    </div>
  )
}
