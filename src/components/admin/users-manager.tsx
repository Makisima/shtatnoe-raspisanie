'use client'

import { useState } from 'react'
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useSeed,
  type UserDTO,
} from '@/lib/api-hooks'
import type { UserRole } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Plus, Trash2, Power, KeyRound, Database } from 'lucide-react'
import { ROLE_LABELS } from '@/lib/permissions'
import { toast } from 'sonner'

const ROLES: UserRole[] = ['ADMIN', 'EDITOR', 'VIEWER']

export function UsersManager() {
  const { data: users, isLoading } = useUsers()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()
  const seed = useSeed()

  const [createOpen, setCreateOpen] = useState(false)
  const [pwdResetFor, setPwdResetFor] = useState<UserDTO | null>(null)

  if (isLoading) {
    return <Skeleton className="h-48 w-full" />
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold">Пользователи системы</h2>
          <p className="text-sm text-muted-foreground">Управление доступом и ролями</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              if (confirm('Инициализировать демо-данные штатного расписания?')) {
                seed.mutate('demo')
              }
            }}
            disabled={seed.isPending}
          >
            <Database className="w-4 h-4 mr-2" />
            Инициализация
          </Button>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Новый пользователь
              </Button>
            </DialogTrigger>
            <CreateUserDialog
              onCreate={async (v) => {
                await createUser.mutateAsync(v)
                setCreateOpen(false)
              }}
              loading={createUser.isPending}
            />
          </Dialog>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Имя</TableHead>
              <TableHead>Роль</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="text-right">Действия</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users?.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-mono text-sm">{u.email}</TableCell>
                <TableCell>{u.name || '—'}</TableCell>
                <TableCell>
                  <Select
                    value={u.role}
                    onValueChange={(v: UserRole) =>
                      updateUser.mutate({ id: u.id, role: v })
                    }
                  >
                    <SelectTrigger className="h-8 w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  {u.isActive ? (
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-800">
                      Активен
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-slate-200 text-slate-700">
                      Заблокирован
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Сменить пароль"
                      onClick={() => setPwdResetFor(u)}
                    >
                      <KeyRound className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={u.isActive ? 'Заблокировать' : 'Активировать'}
                      onClick={() =>
                        updateUser.mutate({ id: u.id, isActive: !u.isActive })
                      }
                    >
                      <Power className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-600"
                      title="Удалить"
                      onClick={() => {
                        if (confirm(`Удалить пользователя ${u.email}?`)) {
                          deleteUser.mutate(u.id)
                        }
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {pwdResetFor && (
        <PasswordResetDialog
          user={pwdResetFor}
          onSubmit={async (pwd) => {
            await updateUser.mutateAsync({ id: pwdResetFor.id, password: pwd })
            toast.success('Пароль обновлён')
            setPwdResetFor(null)
          }}
          onClose={() => setPwdResetFor(null)}
        />
      )}
    </div>
  )
}

function CreateUserDialog({
  onCreate,
  loading,
}: {
  onCreate: (v: { email: string; name?: string; password: string; role: UserRole }) => Promise<void>
  loading: boolean
}) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('VIEWER')

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Новый пользователь</DialogTitle>
        <DialogDescription>Создайте учётную запись с email и паролем</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-email">Email *</Label>
          <Input
            id="new-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@interkross.pro"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-name">Имя</Label>
          <Input
            id="new-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Иванов И.И."
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-pwd">Пароль * (мин. 6 символов)</Label>
          <Input
            id="new-pwd"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-role">Роль</Label>
          <Select value={role} onValueChange={(v: UserRole) => setRole(v)}>
            <SelectTrigger id="new-role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter>
        <Button
          disabled={loading || !email.includes('@') || password.length < 6}
          onClick={() => onCreate({ email, name: name || undefined, password, role })}
        >
          {loading ? 'Создание...' : 'Создать'}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

function PasswordResetDialog({
  user,
  onSubmit,
  onClose,
}: {
  user: { id: string; email: string }
  onSubmit: (pwd: string) => Promise<void>
  onClose: () => void
}) {
  const [pwd, setPwd] = useState('')
  const [loading, setLoading] = useState(false)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Сброс пароля</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="reset-pwd">Новый пароль (мин. 6 символов)</Label>
          <Input
            id="reset-pwd"
            type="password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Отмена
          </Button>
          <Button
            disabled={loading || pwd.length < 6}
            onClick={async () => {
              setLoading(true)
              await onSubmit(pwd)
              setLoading(false)
            }}
          >
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}