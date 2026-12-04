'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { OrgNodeData, TaxParams, OrgTreeSnapshot, UserRole } from '@/lib/types'

// ──────────────── Helpers
/**
 * Flatten a nested tree (nodes with children) into a flat array.
 * The server /api/org/tree returns a NESTED tree: [{ ...company, children: [{ ...dept, children: [...] }] }]
 * But tree-utils functions (getChildren, rollupNode, etc.) expect a FLAT array and filter by parentId.
 * This function strips `children` and flattens recursively.
 */
function flattenTree(nodes: OrgNodeData[]): OrgNodeData[] {
  const result: OrgNodeData[] = []
  for (const node of nodes) {
    const { children, ...rest } = node
    result.push(rest)
    if (children && children.length > 0) {
      result.push(...flattenTree(children))
    }
  }
  return result
}

// ──────────────── Tree
// ВАЖНО: сервер /api/org/tree возвращает { tree, taxParams } с ВЛОЖЕННЫМ деревом.
// Здесь нормализуем: 1) берём tree или nodes, 2) делаем плоским (flatten).
export function useOrgTree() {
  return useQuery<{
    nodes: OrgNodeData[]
    taxParams: TaxParams
  }>({
    queryKey: ['org-tree'],
    queryFn: async () => {
      const res = await fetch('/api/org/tree')
      if (!res.ok) throw new Error('Не удалось загрузить дерево')
      const data = await res.json()
      // Нормализация: сервер может вернуть tree или nodes + flatten вложенных children
      const rawNodes = data.nodes || data.tree || []
      return {
        nodes: flattenTree(rawNodes),
        taxParams: data.taxParams,
      }
    },
  })
}

// ──────────────── Nodes CRUD
export function useCreateNode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Partial<OrgNodeData> & { type: OrgNodeData['type']; name: string }) => {
      const res = await fetch('/api/org/nodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка создания')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-tree'] })
      toast.success('Узел создан')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useUpdateNode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<OrgNodeData> & { id: string }) => {
      // Поддержка псевдо-поля _delete для совместимости со старым API
      if ('_delete' in patch && patch._delete) {
        const res = await fetch(`/api/org/nodes/${id}`, { method: 'DELETE' })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || 'Ошибка удаления')
        }
        return res.json()
      }
      const res = await fetch(`/api/org/nodes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка обновления')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-tree'] })
      toast.success('Сохранено')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteNode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/org/nodes/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка удаления')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-tree'] })
      toast.success('Узел удалён')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ──────────────── Tax settings
export function useTaxSettings() {
  return useQuery<TaxParams>({
    queryKey: ['tax-settings'],
    queryFn: async () => {
      const res = await fetch('/api/tax-settings')
      if (!res.ok) throw new Error('Не удалось загрузить налоги')
      return res.json()
    },
  })
}

export function useUpdateTaxSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (params: TaxParams) => {
      const res = await fetch('/api/tax-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })
      if (!res.ok) throw new Error('Ошибка сохранения налогов')
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tax-settings'] })
      qc.invalidateQueries({ queryKey: ['org-tree'] })
      toast.success('Налоговые ставки сохранены')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ──────────────── Variants
export function useVariants() {
  return useQuery({
    queryKey: ['variants'],
    queryFn: async () => {
      const res = await fetch('/api/variants')
      if (!res.ok) throw new Error('Не удалось загрузить варианты')
      return res.json()
    },
  })
}

export function useCreateVariant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; description?: string; payload?: OrgTreeSnapshot }) => {
      const res = await fetch('/api/variants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка создания варианта')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['variants'] })
      toast.success('Вариант сохранён')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteVariant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/variants/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Ошибка удаления варианта')
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['variants'] })
      toast.success('Вариант удалён')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ──────────────── Users (admin)
export interface UserDTO {
  id: string
  email: string
  name: string | null
  role: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export function useUsers() {
  return useQuery<UserDTO[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await fetch('/api/users')
      if (!res.ok) throw new Error('Не удалось загрузить пользователей')
      return res.json()
    },
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { email: string; name?: string; password: string; role?: UserRole }) => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка создания пользователя')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      toast.success('Пользователь создан')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...patch
    }: { id: string; email?: string; name?: string | null; role?: UserRole; isActive?: boolean; password?: string }) => {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка обновления')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      toast.success('Пользователь обновлён')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/users/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка удаления')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      toast.success('Пользователь удалён')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ──────────────── Seed
export function useSeed() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (mode: 'demo' | 'reset' = 'demo') => {
      const res = await fetch('/api/seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Ошибка инициализации')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-tree'] })
      qc.invalidateQueries({ queryKey: ['tax-settings'] })
      toast.success('Данные инициализированы')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}
