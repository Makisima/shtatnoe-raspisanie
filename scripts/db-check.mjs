// scripts/db-check.mjs — проверка подключения к Supabase (версия 2, пакет pooler-fix)
// Запуск из папки проекта:  node scripts/db-check.mjs
//
// Что делает:
//   1) разбирает .env и находит ошибки в строках подключения ещё до выхода в сеть;
//   2) проверяет DNS и доступность порта (сетевой уровень);
//   3) подключается через Prisma, делает SELECT 1 и подсчёт строк таблиц.
//
// Ничего не меняет в данных, пароль нигде не печатает.
// Вывод пришлите в чат целиком — по нему сразу видна причина.

import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import net from 'node:net'
import dns from 'node:dns/promises'

const REF = 'wrpgsrwuymhxzprdfkxd' // реф проекта Supabase
const POOL_HOST = 'aws-0-eu-central-1.pooler.supabase.com' // Session Pooler (Франкфурт)

// ─── 1. Читаем .env вручную (без внешних зависимостей) ───────────────
function loadEnv() {
  const candidates = [
    resolve(process.cwd(), '.env'),
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env'),
  ]
  for (const p of candidates) {
    let text
    try {
      text = readFileSync(p, 'utf8')
    } catch {
      continue // файла нет — пробуем следующий путь
    }
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim()
      if (!s || s.startsWith('#')) continue
      const wo = s.startsWith('export ') ? s.slice(7) : s
      const i = wo.indexOf('=')
      if (i < 0) continue
      const key = wo.slice(0, i).trim()
      let val = wo.slice(i + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      // Файл .env всегда побеждает: мы диагностируем именно его,
      // а не случайные переменные, которые могли остаться в системе.
      process.env[key] = val
    }
    return p
  }
  return null
}

const envPath = loadEnv()

// ─── 2. Разбор строки подключения ────────────────────────────────────
function parseConn(raw) {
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

function kindOfHost(host) {
  if (host === 'db.' + REF + '.supabase.co') return 'direct'
  if (host === POOL_HOST) return 'pooler'
  if (/^pooler\.supabase\.com$/i.test(host)) return 'pooler-no-region'
  if (/\.pooler\.supabase\.com$/i.test(host)) return 'pooler-other'
  return 'other'
}

// Проверка конфигурации БЕЗ выхода в сеть — видит ошибки ещё до подключения
function configProblems(label, c) {
  if (!c) return [`${label}: строка не задана или не разобрана — проверьте кавычки и формат.`]
  const kind = kindOfHost(c.host)
  const p = []
  if (kind === 'direct') {
    p.push(
      `${label}: ПРЯМОЙ хост db.${REF}.supabase.co работает только по IPv6 — в вашей сети он и давал P1001. Нужен Session Pooler: ${POOL_HOST}:5432 (готовые строки — env-lines.txt).`
    )
    if (c.user === 'postgres.' + REF) {
      p.push(
        `${label}: пользователь «postgres.${REF}» действует ТОЛЬКО на пулере. На прямом хосте должен быть просто «postgres» — это и была причина P1000.`
      )
    }
  } else if (kind === 'pooler-no-region') {
    p.push(
      `${label}: хост «pooler.supabase.com» без префикса региона устарел. Ваш проект в eu-central-1 → замените на ${POOL_HOST}.`
    )
  } else if (kind === 'pooler-other') {
    p.push(
      `${label}: пулер чужого региона (${c.host}). Ваш проект в eu-central-1 → замените на ${POOL_HOST}.`
    )
  } else if (kind === 'pooler') {
    if (c.user !== 'postgres.' + REF) {
      p.push(
        `${label}: для пулера пользователь должен быть «postgres.${REF}», сейчас «${c.user}» — будет P1000.`
      )
    }
  }
  if (c.port === '5432' && c.pgbouncer !== null) {
    p.push(`${label}: pgbouncer=true нужен только порту 6543 (Transaction). Для 5432 (Session) уберите его.`)
  }
  if (c.port === '6543' && c.pgbouncer === null) {
    p.push(`${label}: для порта 6543 добавьте ?pgbouncer=true&connection_limit=5 (но лучше Session pooler: 5432).`)
  }
  if (c.connectionLimit === '1') {
    p.push(`${label}: connection_limit=1 — одно соединение на всё приложение, причина P2024. Поставьте 5.`)
  }
  return p
}

// ─── 3. Сетевые проверки ─────────────────────────────────────────────
async function dnsInfo(host) {
  try {
    const addrs = await dns.lookup(host, { all: true })
    if (!addrs.length) return 'DNS: адрес не найден'
    const v4 = addrs.filter(a => a.family === 4).length
    const v6 = addrs.filter(a => a.family === 6).length
    let note = ''
    if (v6 > 0 && v4 === 0) note = '  ← ТОЛЬКО IPv6: из сетей без IPv6 будет P1001'
    return `DNS: ${addrs.map(a => a.address).join(', ')}${note}`
  } catch (e) {
    return `DNS: не разрешился (${e?.code ?? e?.message ?? 'ошибка'}) — проверьте сеть/VPN`
  }
}

function tcpCheck(host, port, timeoutMs = 8000) {
  return new Promise(resolve => {
    const s = new net.Socket()
    let done = false
    const finish = r => {
      if (done) return
      done = true
      clearTimeout(t)
      try { s.destroy() } catch { /* ignore */ }
      resolve(r)
    }
    const t = setTimeout(
      () => finish(`TCP ${host}:${port}: НЕ ОТВЕЧАЕТ (таймаут ${timeoutMs} мс)`),
      timeoutMs
    )
    s.once('connect', () => finish(`TCP ${host}:${port}: соединение установлено — ОК`))
    s.once('error', e => finish(`TCP ${host}:${port}: ошибка ${e?.code ?? e?.message ?? ''}`))
    s.connect(Number(port), host)
  })
}

// ─── 4. Подсказки по результату подключения ──────────────────────────
function hintFor(code, e, c) {
  const msg = String(e?.message ?? '')
  const kind = c ? kindOfHost(c.host) : 'other'
  if (code === 'P1000') {
    if (kind === 'direct')
      return (
        'На ПРЯМОМ хосте пользователь должен быть просто «postgres», а не «postgres.' +
        REF +
        '». Правильное решение — Session Pooler (env-lines.txt): он закрывает и P1000, и P1001.'
      )
    return 'База не приняла пароль. Спецсимволы кодируются: @ → %40, : → %3A, / → %2F, ? → %3F, # → %23, % → %25 (запятая не требует). Пароль должен быть тем же, с которым сохранялась «штатка 25».'
  }
  if (code === 'P1001') {
    if (kind === 'direct')
      return 'Прямой хост — IPv6-only, ваша сеть до него не добивается. Перейдите на Session Pooler ' + POOL_HOST + ':5432 (готовые строки — env-lines.txt).'
    return 'Пулер не отвечает из вашей ТЕКУЩЕЙ сети. Порядок действий: (1) если VPN включён — выключите, перезапустите npm run dev и повторите; (2) если выключен — включите и повторите; так поймём, в каком состоянии путь до базы живой. (3) Проверьте в Dashboard, что проект не в паузе (Restore).'
  }
  if (code === 'P2024')
    return 'Таймаут пула: уберите connection_limit=1 (поставьте 5) и pgbouncer=true для порта 5432. Если VPN переключали посреди работы — просто перезапустите npm run dev.'
  if (code === 'P1017')
    return 'Сервер закрыл соединение: обычно pgbouncer=true на порту 5432 (убрать) или переключение VPN (перезапустить npm run dev).'
  if (code === 'P2021' || code === 'P2022')
    return code + ': таблица/колонка не найдена — SQL выполнялся в другом проекте или схема не совпадает. Пришлите этот вывод целиком в чат.'
  if (code === 'P2034')
    return 'Конфликт транзакций — вы на Transaction pooler (6543). Лучше Session pooler: 5432 (env-lines.txt).'
  if (/ECONNRESET|10054|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN/i.test(msg))
    return 'Обрыв на сетевом уровне. Классическая причина — VPN переключили в момент работы: старые сокеты умирают. Перезапустите npm run dev и повторите проверку, не трогая VPN до конца.'
  return undefined
}

// ─── 5. Загружаем Prisma и проверяем ─────────────────────────────────
let PrismaClient
try {
  ;({ PrismaClient } = await import('@prisma/client'))
} catch (e) {
  console.error('Не удалось загрузить @prisma/client:', String(e?.message ?? e).slice(0, 300))
  console.error('Выполните в папке проекта:  npm install  и  npx prisma generate')
  process.exit(1)
}

function makeClient(url) {
  try {
    return new PrismaClient({ datasourceUrl: url })
  } catch {
    // запасной вариант для старых версий Prisma
    return new PrismaClient({ datasources: { db: { url } } })
  }
}

async function prismaTest(label, url, c) {
  const db = makeClient(url)
  const t0 = Date.now()
  try {
    await db.$queryRaw`SELECT 1`
    console.log(`${label}: Prisma SELECT 1 — ОК (${Date.now() - t0} мс)`)
    const probes = [
      ['User — пользователи', () => db.user.count()],
      ['OrgNode — подразделения', () => db.orgNode.count()],
      ['Interaction — связи', () => db.interaction.count()],
      ['TaxSettings — налоги', () => db.taxSettings.count()],
      ['Variant — расписания', () => db.variant.count()],
    ]
    for (const [name, q] of probes) {
      try {
        console.log(`  ${name}: ${await q()}`)
      } catch (e2) {
        const code2 = e2?.errorCode ?? e2?.code ?? 'без кода'
        console.log(`  ${name}: ОШИБКА ${code2} — ${String(e2?.message ?? '').slice(0, 160)}`)
      }
    }
    return true
  } catch (e) {
    const code = e?.errorCode ?? e?.code ?? '(без кода)'
    console.log(`${label}: Prisma — ОШИБКА ${code} (${Date.now() - t0} мс)`)
    console.log('  Сообщение :', String(e?.message ?? e).slice(0, 700))
    const hint = hintFor(code, e, c)
    console.log('  Что делать:', hint ?? 'Пришлите этот вывод целиком в чат.')
    return false
  } finally {
    await db.$disconnect().catch(() => {})
  }
}

// ─── 6. Главная последовательность ───────────────────────────────────
console.log('── Проверка подключения к Supabase (pooler-fix) ─────────────')
console.log('Файл .env:', envPath ?? 'НЕ НАЙДЕН (!)')
console.log('')

const du = parseConn(process.env.DATABASE_URL)
const dr = parseConn(process.env.DIRECT_URL)

console.log('DATABASE_URL →', du ? `${du.user}@${du.host}:${du.port}` : '(не задан или некорректен)')
console.log('DIRECT_URL   →', dr ? `${dr.user}@${dr.host}:${dr.port}` : '(не задан или некорректен)')
console.log('')

const problems = [...configProblems('DATABASE_URL', du), ...configProblems('DIRECT_URL', dr)]
if (problems.length) {
  console.log('Замечания к конфигурации (видны ещё до подключения):')
  for (const p of problems) console.log('  • ' + p)
} else {
  console.log('Конфигурация: явных проблем не найдено')
}
console.log('')

let ok = false
if (du) {
  console.log(await dnsInfo(du.host))
  console.log(await tcpCheck(du.host, du.port))
  console.log('')
  ok = await prismaTest('DATABASE_URL', process.env.DATABASE_URL, du)
  const sameTarget = dr && du.host === dr.host && du.port === dr.port
  if (dr && !sameTarget) {
    console.log('')
    ok = (await prismaTest('DIRECT_URL', process.env.DIRECT_URL, dr)) && ok
  } else {
    console.log('DIRECT_URL: тот же хост и порт — отдельная проверка не нужна')
  }
} else {
  console.log('DATABASE_URL не разобран — сетевые проверки пропущены')
}

console.log('')
console.log(
  ok && problems.length === 0
    ? 'ИТОГ: подключение работает. Перезапустите npm run dev и откройте приложение.'
    : ok
      ? 'ИТОГ: подключение работает, но в .env есть замечания (выше) — исправьте, чтобы ошибки не возвращались.'
      : 'ИТОГ: подключение НЕ работает. Пришлите этот вывод целиком в чат (пароль не печатается).'
)
process.exitCode = ok ? 0 : 1
