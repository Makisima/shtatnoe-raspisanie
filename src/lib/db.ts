import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  reconnecting: boolean
}

// «Холодный» Supabase после включения VPN: первые подключения могут
// открываться 30–60 секунд. Штатный pool_timeout (30 с) даёт P2024
// «Timed out fetching a new connection from the connection pool», хотя
// соединение просто не успело открыться. Увеличиваем до 60 с, если в
// DATABASE_URL не задан явно.
function datasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL
  if (!raw) return undefined
  try {
    const url = new URL(raw)
    if (!url.searchParams.has('pool_timeout')) {
      url.searchParams.set('pool_timeout', '60')
    }
    return url.toString()
  } catch {
    return raw
  }
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    datasourceUrl: datasourceUrl(),
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

// Автоматическое пересоздание пула при разрыве соединения (VPN/NAT).
// Prisma не закрывает мёртвые соединения из пула, поэтому следующий запрос
// виснет часами. Эта функция ловит stale-ошибки, пересоздаёт клиент и
// повторяет запрос.
const STALE_CODES = ['P1017', 'P2024', 'P1001']
const STALE_MSGS = ['10054', 'Server has closed', 'ConnectionReset', 'Can\'t reach database']

function isStaleError(err: any): boolean {
  const code = err?.code
  const msg = err?.message ?? ''
  return (
    (code && STALE_CODES.includes(code)) ||
    STALE_MSGS.some((m) => msg.includes(m))
  )
}

export async function withReconnect<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn()
    } catch (err: any) {
      if (i < attempts && isStaleError(err) && !globalForPrisma.reconnecting) {
        console.warn(`🔄 Соединение разорвано (попытка ${i}/${attempts}), пересоздаю пул Prisma...`)
        globalForPrisma.reconnecting = true
        try {
          await db.$disconnect()
          // @ts-ignore
          delete globalForPrisma.prisma
          const newClient = new PrismaClient({
            log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
            datasourceUrl: datasourceUrl(),
          })
          globalForPrisma.prisma = newClient
          console.warn('✅ Пул Prisma пересоздан')
        } finally {
          globalForPrisma.reconnecting = false
        }
        continue
      }
      throw err
    }
  }
  throw new Error('unreachable')
}