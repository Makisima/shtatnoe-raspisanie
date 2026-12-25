'use client'
import { SessionProvider, useSession } from 'next-auth/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { ThemeProviderWrapper } from '@/components/theme-provider'
import { syncFromServer, initStoreApiSync } from '@/lib/store-api-sync'

function StoreSync({ children }: { children: React.ReactNode }) {
  const { status } = useSession()

  useEffect(() => {
    initStoreApiSync()
  }, [])

  useEffect(() => {
    if (status === 'authenticated') {
      syncFromServer()
    }
  }, [status])

  return <>{children}</>
}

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

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProviderWrapper>
          <StoreSync>{children}</StoreSync>
          <Toaster richColors position="top-right" />
        </ThemeProviderWrapper>
      </QueryClientProvider>
    </SessionProvider>
  )
}
