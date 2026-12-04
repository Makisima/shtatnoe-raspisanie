'use client'

import { SessionProvider } from 'next-auth/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { ThemeProviderWrapper } from '@/components/theme-provider'
import { syncFromServer, initStoreApiSync } from '@/lib/store-api-sync'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  )

  // Синхронизация с сервером при загрузке приложения
  useEffect(() => {
    // 1. Инициализируем API-синхронизацию (обёртки для мутаций)
    initStoreApiSync()

    // 2. Загружаем данные с сервера → заполняем store
    syncFromServer()
  }, [])

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProviderWrapper>
          {children}
          <Toaster richColors position="top-right" />
        </ThemeProviderWrapper>
      </QueryClientProvider>
    </SessionProvider>
  )
}
