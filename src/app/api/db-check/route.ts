// Диагностический роут /api/db-check (версия 2, пакет pooler-fix)
// Проверяет подключение приложения к базе Supabase.
//
// Как пользоваться: открыть http://localhost:3000/api/db-check и прислать ответ
// целиком в чат. Роут ничего не меняет в данных — только SELECT 1 и подсчёт строк.
// Если этот файл уже ставился от старого пакета «db-check» — просто замените
// содержимое новым. После отладки файл можно удалить.
//
// Роут НЕ защищён авторизацией намеренно (иначе при падении входа диагностика
// будет недоступна). На продакшене подробности скрываются: наружу отдаётся
// только факт ошибки, без хостов и подсказок.
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

const REF = 'wrpgsrwuymhxzprdfkxd'
const POOL_HOST = 'aws-0-eu-central-1.pooler.supabase.com'

type ErrShape = { errorCode?: string; code?: string; message?: string }

function errCode(e: unknown): string | null {
  const err = e as ErrShape
  return err.errorCode ?? err.code ?? null
}

// Хост и пользователь без пароля — безопасно показывать в ответе
function safeHost(raw: string | undefined): string {
  if (!raw) return '(не задан)'
  try {
    const u = new URL(raw)
    return `${u.hostname}:${u.port || '5432'}`
  } catch {
    return '(некорректная строка подключения)'
  }
}

function safeUser(raw: string | undefined): string {
  if (!raw) return ''
  try {
    return decodeURIComponent(new URL(raw).username || '')
  } catch {
    return ''
  }
}

type ConnShape = {
  host: string
  port: string
  user: string
  pgbouncer: string | null
  connectionLimit: string | null
}

function parseConn(raw: string | undefined): ConnShape | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    if (!u.hostname) return null // строка без хоста — считаем неразобранной
    return {
      host: u.hostname,
      port: u.port || '5432',
      user: decodeURIComponent(u.username || ''),
      pgbouncer: u.searchParams.get('pgbouncer'),
      connectionLimit: u.searchParams.get('connection_limit'),
    }
  } catch {
    return null
  }
}

// Замечания к конфигурации — видны ещё до подключения (P1000/P1001 ловим заранее)
function configWarnings(c: ConnShape | null): string[] {
  if (!c) return ['DATABASE_URL не задан или не разобран — проверьте формат строки в .env']
  const w: string[] = []
  if (c.host === 'db.' + REF + '.supabase.co') {
    w.push(
      'ПРЯМОЙ хост db.' + REF + '.supabase.co работает только по IPv6 (источник P1001). Перейдите на Session Pooler: ' + POOL_HOST + ':5432'
    )
    if (c.user === 'postgres.' + REF) {
      w.push(
        'Пользователь «postgres.' + REF + '» действует только на пулере; на прямом хосте нужен просто «postgres» (источник P1000)'
      )
    }
  } else if (/^pooler\.supabase\.com$/i.test(c.host)) {
    w.push('Хост «pooler.supabase.com» без префикса региона устарел → замените на ' + POOL_HOST)
  } else if (c.host === POOL_HOST) {
    if (c.user !== 'postgres.' + REF) {
      w.push('Для пулера пользователь должен быть «postgres.' + REF + '», сейчас «' + c.user + '» — будет P1000')
    }
  }
  if (c.port === '5432' && c.pgbouncer !== null) {
    w.push('pgbouncer=true нужен только порту 6543; для 5432 (Session) уберите его')
  }
  if (c.connectionLimit === '1') {
    w.push('connection_limit=1 — одно соединение на всё приложение, причина P2024; поставьте 5')
  }
  return w
}

// Подсказка по коду ошибки с учётом типа хоста
function hintFor(code: string | null, message: string, host: string): string {
  const isDirect = host.startsWith('db.' + REF + '.')
  if (code === 'P1000') {
    return isDirect
      ? 'На ПРЯМОМ хосте пользователь должен быть просто «postgres», а не «postgres.' + REF + '». Правильное решение — Session Pooler (см. env-lines.txt): он закрывает и P1000, и P1001.'
      : 'База не приняла пароль. Спецсимволы кодируются: @ → %40, : → %3A, / → %2F, ? → %3F, # → %23, % → %25 (запятая не требует).'
  }
  if (code === 'P1001') {
    return isDirect
      ? 'Прямой хост — IPv6-only, ваша сеть до него не добивается. Перейдите на Session Pooler ' + POOL_HOST + ':5432 (готовые строки — env-lines.txt).'
      : 'Пулер не отвечает из текущей сети. Если VPN включён — выключите, перезапустите npm run dev и повторите; если выключен — включите и повторите. Проверьте также, что проект не в паузе (Dashboard → Restore).'
  }
  if (code === 'P2024') {
    return 'Таймаут пула: уберите connection_limit=1 (поставьте 5) и pgbouncer=true для порта 5432. Если VPN переключали посреди работы — перезапустите npm run dev.'
  }
  if (code === 'P1017') {
    return 'Сервер закрыл соединение: обычно pgbouncer=true на порту 5432 (убрать) или переключение VPN (перезапустить npm run dev).'
  }
  if (code === 'P2021' || code === 'P2022') {
    return code + ': таблица/колонка не найдена — SQL выполнялся в другом проекте или схема не совпадает. Пришлите этот ответ целиком в чат.'
  }
  if (code === 'P2034') {
    return 'Конфликт транзакций — вы на Transaction pooler (6543). Лучше Session pooler: 5432 (см. env-lines.txt).'
  }
  if (/ECONNRESET|10054|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN/i.test(message)) {
    return 'Обрыв на сетевом уровне — чаще всего VPN переключили в момент работы. Перезапустите npm run dev и повторите проверку, не трогая VPN.'
  }
  return 'Пришлите этот ответ целиком в чат.'
}

export async function GET() {
  const t0 = Date.now()
  try {
    await db.$queryRaw`SELECT 1`
    const connectMs = Date.now() - t0

    // Подсчёт строк по каждой таблице отдельно — сразу видно, какая таблица
    // отсутствует и в том ли проекте мы находимся
    const tables: Record<string, string> = {}
    const probes: Array<[string, () => Promise<number>]> = [
      ['User — пользователи', () => db.user.count()],
      ['OrgNode — подразделения', () => db.orgNode.count()],
      ['Interaction — связи', () => db.interaction.count()],
      ['TaxSettings — налоги', () => db.taxSettings.count()],
      ['Variant — расписания', () => db.variant.count()],
    ]
    for (const [label, q] of probes) {
      try {
        tables[label] = String(await q())
      } catch (e) {
        tables[label] = `ОШИБКА ${errCode(e) ?? 'без кода'} — ${String(
          (e as ErrShape).message ?? ''
        ).slice(0, 160)}`
      }
    }

    const host = safeHost(process.env.DATABASE_URL)
    const warnings = configWarnings(parseConn(process.env.DATABASE_URL))

    return NextResponse.json({
      result: 'ok',
      message: 'База доступна, соединение работает',
      host,
      user: safeUser(process.env.DATABASE_URL),
      directHost: safeHost(process.env.DIRECT_URL),
      connectMs,
      tables,
      warnings,
    })
  } catch (e) {
    const err = e as ErrShape
    const code = errCode(e)
    const message = String(err.message ?? e)
    const host = safeHost(process.env.DATABASE_URL)

    console.error('[api/db-check] ошибка подключения:', e)

    // На продакшене не показываем детали наружу
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        {
          result: 'error',
          message:
            'Подключиться к базе не удалось. Подробная диагностика доступна только в режиме разработки (npm run dev) или через node scripts/db-check.mjs.',
        },
        { status: 500 },
      )
    }

    return NextResponse.json(
      {
        result: 'error',
        message: 'Подключиться к базе не удалось',
        code,
        host,
        user: safeUser(process.env.DATABASE_URL),
        directHost: safeHost(process.env.DIRECT_URL),
        error: message.slice(0, 700),
        hint: hintFor(code, message, host.split(':')[0]),
        warnings: configWarnings(parseConn(process.env.DATABASE_URL)),
      },
      { status: 500 },
    )
  }
}
