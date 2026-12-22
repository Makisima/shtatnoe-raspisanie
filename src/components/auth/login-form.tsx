'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Loader2, Database } from 'lucide-react'
import { toast } from 'sonner'

export function LoginForm() {
  const [email, setEmail] = useState('sale@interkross.pro')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [bootstrapping, setBootstrapping] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const res = await signIn('credentials', {
      email,
      password,
      redirect: false,
    })
    setLoading(false)
    if (res?.error) {
      setError('Неверный адрес почты или пароль. Если это первый запуск — нажмите «Инициализировать БД».')
    } else if (res?.ok) {
      window.location.reload()
    }
  }

  async function handleBootstrap() {
    setBootstrapping(true)
    try {
      const res = await fetch('/api/bootstrap', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Инициализация уже выполнена — войдите под существующим админом')
      } else {
        toast.success('БД инициализирована. Теперь войдите под sale@interkross.pro / admin123')
        setEmail('sale@interkross.pro')
        setPassword('admin123')
      }
    } finally {
      setBootstrapping(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-200 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
            <Building2 className="w-6 h-6 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Штатное расписание + ФОТ</CardTitle>
            <CardDescription className="mt-1">АО «Интеркросс» — вход в систему</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Пароль</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
              />
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Войти
            </Button>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleBootstrap}
              disabled={bootstrapping}
            >
              {bootstrapping ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Database className="mr-2 h-4 w-4" />
              )}
              Первый запуск? Инициализировать БД
            </Button>

            <div className="text-xs text-muted-foreground text-center pt-2 border-t">
              Демо-доступ: <code className="font-mono">sale@interkross.pro</code> / <code className="font-mono">admin123</code>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
