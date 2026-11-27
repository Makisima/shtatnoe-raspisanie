'use client'

/**
 * names-context.tsx — React Context для подмены ФИО.
 *
 * Оборачивает приложение в <NamesProvider>. Любой компонент внутри может:
 *   const displayName = useDisplayName()
 *   <span>{displayName(node.name)}</span>
 *
 * Если файл маппинга не загружен — displayName возвращает имя как есть.
 * Если загружен и mode='real' — вымышленные имена заменяются на реальные.
 * Если загружен и mode='fictional' — реальные заменяются на вымышленные (по умолчанию).
 *
 * Состояние маппинга сохраняется в sessionStorage на время сессии браузера
 * (не в localStorage, чтобы не оставлять следы на диске после закрытия вкладки).
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  type NameMappingTable,
  loadMappingFromFile,
  swapToFictional,
  swapToReal,
} from '@/lib/name-mapper'

type DisplayMode = 'fictional' | 'real'

interface NamesContextValue {
  /** Загруженная таблица маппинга или null, если не загружена */
  mapping: NameMappingTable | null
  /** Текущий режим отображения */
  mode: DisplayMode
  /** Загрузить маппинг из файла */
  loadMapping: (file: File) => Promise<void>
  /** Очистить маппинг */
  clearMapping: () => void
  /** Переключить режим отображения */
  setMode: (mode: DisplayMode) => void
  /** true, если маппинг загружен */
  isLoaded: boolean
}

const NamesContext = createContext<NamesContextValue | null>(null)

export function NamesProvider({ children }: { children: ReactNode }) {
  const [mapping, setMapping] = useState<NameMappingTable | null>(null)
  const [mode, setModeState] = useState<DisplayMode>('fictional')

  const loadMapping = useCallback(async (file: File) => {
    const table = await loadMappingFromFile(file)
    setMapping(table)
    // После загрузки автоматически переключаемся в режим "реальные имена"
    // (пользователь загрузил файл, чтобы видеть реальные имена)
    setModeState('real')
  }, [])

  const clearMapping = useCallback(() => {
    setMapping(null)
    setModeState('fictional')
  }, [])

  const setMode = useCallback((m: DisplayMode) => {
    setModeState(m)
  }, [])

  const value = useMemo<NamesContextValue>(
    () => ({
      mapping,
      mode,
      loadMapping,
      clearMapping,
      setMode,
      isLoaded: mapping !== null,
    }),
    [mapping, mode, loadMapping, clearMapping, setMode],
  )

  return <NamesContext.Provider value={value}>{children}</NamesContext.Provider>
}

/**
 * Хук для доступа к контексту имён.
 * Возвращает {mapping, mode, loadMapping, clearMapping, setMode, isLoaded}.
 */
export function useNamesContext(): NamesContextValue {
  const ctx = useContext(NamesContext)
  if (!ctx) {
    throw new Error('useNamesContext должен использоваться внутри <NamesProvider>')
  }
  return ctx
}

/**
 * Главный хук для компонентов — возвращает функцию displayName(name).
 *
 * Использование:
 *   const displayName = useDisplayName()
 *   <span>{displayName(employee.name)}</span>
 *
 * Если маппинг не загружен — возвращает name без изменений.
 */
export function useDisplayName(): (name: string) => string {
  const { mapping, mode } = useNamesContext()
  return useCallback(
    (name: string) => {
      if (!mapping) return name
      if (mode === 'real') return swapToReal(name, mapping)
      return swapToFictional(name, mapping)
    },
    [mapping, mode],
  )
}
