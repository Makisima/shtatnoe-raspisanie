'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Loader2 } from 'lucide-react'
import { useCreateNode, useUpdateNode } from '@/lib/api-hooks'
import type { OrgNodeData, NodeType, EmployeeStatus } from '@/lib/types'

interface Props {
  mode: 'create' | 'edit'
  node?: OrgNodeData
  parentNode?: OrgNodeData
  defaultType?: NodeType
  onClose: () => void
}

const TYPE_LABELS: Record<NodeType, string> = {
  company: 'Организация',
  department: 'Подразделение',
  position: 'Должность',
  employee: 'Сотрудник / вакансия',
}

export function NodeEditor({ mode, node, parentNode, defaultType, onClose }: Props) {
  const createNode = useCreateNode()
  const updateNode = useUpdateNode()

  const type: NodeType = mode === 'create' ? (defaultType ?? 'department') : node!.type

  // Явно указываем тип status при инициализации
  const [form, setForm] = useState({
    name: node?.name ?? '',
    shortDescription: node?.shortDescription ?? '',
    fullCharter: node?.fullCharter ?? '',
    plannedRate: node?.plannedRate !== undefined ? String(node.plannedRate) : '',
    salary: node?.salary !== undefined ? String(node.salary) : '',
    rate: node?.rate !== undefined ? String(node.rate) : '',
    isVacancy: node?.isVacancy ?? false,
    status: (node?.status ?? 'active') as EmployeeStatus,
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSave() {
    if (mode === 'create') {
      await createNode.mutateAsync({
        type,
        parentId: parentNode?.id ?? null,
        name: form.name,
        shortDescription: form.shortDescription || undefined,
        fullCharter: form.fullCharter || undefined,
        plannedRate: form.plannedRate !== '' ? Number(form.plannedRate) : undefined,
        salary: form.salary !== '' ? Number(form.salary) : undefined,
        rate: form.rate !== '' ? Number(form.rate) : undefined,
        isVacancy: form.isVacancy,
        status: form.status, // Тип уже правильный, 'as' не нужен
      })
    } else if (node) {
      await updateNode.mutateAsync({
        id: node.id,
        name: form.name,
        shortDescription: form.shortDescription || undefined,
        fullCharter: form.fullCharter || undefined,
        plannedRate: form.plannedRate !== '' ? Number(form.plannedRate) : undefined,
        salary: form.salary !== '' ? Number(form.salary) : undefined,
        rate: form.rate !== '' ? Number(form.rate) : undefined,
        isVacancy: form.isVacancy,
        status: form.status, // Тип уже правильный, 'as' не нужен
      })
    }
    onClose()
  }

  const loading = createNode.isPending || updateNode.isPending
  const isPosition = type === 'position'
  const isEmployee = type === 'employee'

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === 'create' ? `Создать — ${TYPE_LABELS[type]}` : `Редактировать — ${TYPE_LABELS[type]}`}
          </DialogTitle>
          <DialogDescription>
            {parentNode && `Родитель: ${parentNode.name}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label htmlFor="name">Название *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder={
                type === 'company' ? 'АО «Интеркросс»'
                : type === 'department' ? 'Бухгалтерия'
                : type === 'position' ? 'Главный бухгалтер'
                : 'Иванов И.И. / Вакансия'
              }
            />
          </div>

          {(type === 'company' || type === 'department') && (
            <div className="space-y-2">
              <Label htmlFor="short">Краткое описание</Label>
              <Input
                id="short"
                value={form.shortDescription}
                onChange={(e) => set('shortDescription', e.target.value)}
                placeholder="Например: Учёт и отчётность"
              />
            </div>
          )}

          {(type === 'company' || type === 'department') && (
            <div className="space-y-2">
              <Label htmlFor="charter">
                {type === 'department' ? 'Положение об отделе' : 'Полный чартер'}
              </Label>
              <Textarea
                id="charter"
                rows={4}
                value={form.fullCharter}
                onChange={(e) => set('fullCharter', e.target.value)}
                placeholder="Полный текст положения об отделе / описания организации"
              />
            </div>
          )}

          {isPosition && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rate">Штатная численность (ставки)</Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.5"
                  value={form.plannedRate}
                  onChange={(e) => set('plannedRate', e.target.value)}
                  placeholder="1"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salary">Оклад, ₽</Label>
                <Input
                  id="salary"
                  type="number"
                  value={form.salary}
                  onChange={(e) => set('salary', e.target.value)}
                  placeholder="50000"
                />
              </div>
            </div>
          )}

          {isEmployee && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="erate">Ставка сотрудника</Label>
                  <Input
                    id="erate"
                    type="number"
                    step="0.5"
                    value={form.rate}
                    onChange={(e) => set('rate', e.target.value)}
                    placeholder="1"
                    disabled={form.isVacancy}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Статус</Label>
                  <Input
                    id="status"
                    value={form.status}
                    // 👇 ВОТ ЗДЕСЬ БЫЛА ОШИБКА: добавлено 'as EmployeeStatus'
                    onChange={(e) => set('status', e.target.value as EmployeeStatus)}
                    placeholder="active / vacant / maternity"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isVacancy}
                  onChange={(e) => set('isVacancy', e.target.checked)}
                />
                Это вакансия (нет сотрудника)
              </label>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Отмена
          </Button>
          <Button onClick={handleSave} disabled={loading || !form.name.trim()}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === 'create' ? 'Создать' : 'Сохранить'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}