'use client'

/**
 * names-mapper-dialog.tsx — диалог управления маппингом ФИО.
 *
 * Возможности:
 *   - Загрузить файл соответствия (.json или .xlsx) с локального диска
 *   - Переключиться между «Вымышленные имена» и «Реальные имена»
 *   - Очистить маппинг (вернуться к состоянию «без маппинга»)
 *
 * Безопасность:
 *   - Файл читается только в памяти браузера (File API)
 *   - На сервер ничего не отправляется
 *   - После закрытия вкладки маппинг сбрасывается (sessionStorage не используется
 *     намеренно — чтобы не оставлять след на диске)
 */

import { useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Upload,
  FileCheck,
  Trash2,
  Eye,
  EyeOff,
  Users,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { useNamesContext } from './names-context'
import { toast } from 'sonner'

export function NamesMapperDialog() {
  const { mapping, mode, loadMapping, clearMapping, setMode, isLoaded } = useNamesContext()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    try {
      await loadMapping(file)
      toast.success(
        `Файл загружен: ${mapping?.count ?? 0} пар ФИО. Режим: реальные имена.`,
      )
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Не удалось загрузить файл',
      )
    } finally {
      setLoading(false)
      // Сбрасываем input, чтобы можно было выбрать тот же файл снова
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleClear() {
    clearMapping()
    toast.info('Маппинг очищен. Имена показываются как в базе данных.')
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Users className="h-4 w-4" />
          <span className="hidden sm:inline">Имена</span>
          {isLoaded && (
            <Badge
              variant="secondary"
              className={
                mode === 'real'
                  ? 'ml-1 bg-emerald-100 text-emerald-800'
                  : 'ml-1 bg-slate-200 text-slate-700'
              }
            >
              {mode === 'real' ? 'Реальные' : 'Вымышленные'}
            </Badge>
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Управление именами
          </DialogTitle>
          <DialogDescription>
            Загрузите файл соответствия ФИО, чтобы переключаться между
            вымышленными (как в базе данных) и реальными именами.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Статус */}
          <div className="rounded-md border p-3 bg-slate-50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isLoaded ? (
                  <>
                    <FileCheck className="h-5 w-5 text-emerald-600" />
                    <div>
                      <div className="text-sm font-medium">Маппинг загружен</div>
                      <div className="text-xs text-muted-foreground">
                        {mapping?.count} пар ФИО
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-5 w-5 text-slate-500" />
                    <div>
                      <div className="text-sm font-medium">Маппинг не загружен</div>
                      <div className="text-xs text-muted-foreground">
                        Имена показываются как в базе данных
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Загрузка файла */}
          <div className="space-y-2">
            <Label>Файл соответствия (.json или .xlsx)</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
              id="names-mapping-file"
            />
            <Button
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Загрузить файл
            </Button>
            <p className="text-xs text-muted-foreground">
              Файл читается только в памяти браузера — на сервер ничего не отправляется.
            </p>
          </div>

          {/* Переключатель режима */}
          {isLoaded && (
            <>
              <Separator />
              <div className="space-y-3">
                <Label>Режим отображения</Label>
                <div className="flex items-center justify-between rounded-md border p-3">
                  <div className="flex items-center gap-2">
                    {mode === 'fictional' ? (
                      <EyeOff className="h-4 w-4 text-slate-500" />
                    ) : (
                      <Eye className="h-4 w-4 text-emerald-600" />
                    )}
                    <div>
                      <div className="text-sm font-medium">
                        {mode === 'real' ? 'Реальные имена' : 'Вымышленные имена'}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {mode === 'real'
                          ? 'Показываются реальные ФИО из файла'
                          : 'Показываются ФИО из базы данных'}
                      </div>
                    </div>
                  </div>
                  <Switch
                    checked={mode === 'real'}
                    onCheckedChange={(checked) => setMode(checked ? 'real' : 'fictional')}
                    aria-label="Переключить режим имён"
                  />
                </div>
              </div>

              <Separator />

              <Button
                variant="outline"
                className="w-full text-red-600 hover:text-red-700"
                onClick={handleClear}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Очистить маппинг
              </Button>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Закрыть
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
