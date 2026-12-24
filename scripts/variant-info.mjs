// scripts/variant-info.mjs — что реально лежит в базе: вариант(ы) и живое дерево.
//
// Запуск из корня проекта:  node scripts/variant-info.mjs
// Ничего не меняет, только читает. Пароль в выводе не печатается.
import { PrismaClient } from '@prisma/client'
import { readFileSync } from 'node:fs'

const line = readFileSync('.env', 'utf8')
  .split(/\r?\n/)
  .find(l => l.startsWith('DATABASE_URL='))
const url = line
  ? line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '')
  : null

if (!url) {
  console.error('DATABASE_URL не найден в .env (запускать из корня проекта)')
  process.exit(1)
}
console.log('Подключение:', url.replace(/\/\/[^@]+@/, '//***@'))

const db = new PrismaClient({ datasourceUrl: url })

const variants = await db.variant.findMany({
  select: { id: true, name: true, isAuto: true, updatedAt: true, createdAt: true, payload: true },
})
console.log(`\n=== Вариантов в базе: ${variants.length} ===`)
for (const v of variants) {
  let p = null
  try { p = JSON.parse(v.payload) } catch { p = { nodes: [] } }
  const nodes = Array.isArray(p.nodes) ? p.nodes : []
  const byType = {}
  for (const n of nodes) byType[n.type] = (byType[n.type] || 0) + 1
  const roots = nodes.filter(n => !n.parentId)
  console.log(`\nВариант: «${v.name}» (id=${v.id}, isAuto=${v.isAuto})`)
  console.log(`  создан: ${v.createdAt?.toISOString?.() ?? v.createdAt}`)
  console.log(`  обновлён: ${v.updatedAt?.toISOString?.() ?? v.updatedAt}`)
  console.log(`  размер payload: ${v.payload.length} байт`)
  console.log(`  узлов в payload: ${nodes.length}`, JSON.stringify(byType))
  console.log(`  корней: ${roots.length}`, roots.map(r => `«${r.name}» [${r.type}]`).join(', '))
  console.log(`  связей (interactions): ${(p.interactions || []).length}`)
  console.log(`  taxParams: ${p.taxParams ? 'есть' : 'нет'}`)
  const preview = nodes.slice(0, 15).map(n => `    ${n.name} [${n.type}]${n.parentId ? '' : ' ← корень'}`)
  console.log('  первые узлы:')
  console.log(preview.join('\n') || '    (нет ни одного узла)')
}

const orgCount = await db.orgNode.count()
console.log(`\n=== Живое дерево (OrgNode): ${orgCount} узлов ===`)
const byType = {}
const all = await db.orgNode.findMany({ select: { type: true, name: true, parentId: true } })
for (const n of all) byType[n.type] = (byType[n.type] || 0) + 1
console.log('  по типам:', JSON.stringify(byType))
const roots = all.filter(n => !n.parentId)
console.log(`  корней: ${roots.length}`, roots.map(r => `«${r.name}»`).join(', '))
const sample = await db.orgNode.findMany({ take: 10, orderBy: { sortOrder: 'asc' } })
console.log('  первые 10:', sample.map(n => `${n.name}[${n.type}]`).join(' | '))

console.log(`\nInteractions: ${await db.interaction.count()}`)
console.log(`Users: ${await db.user.count()}, TaxSettings: ${await db.taxSettings.count()}`)

await db.$disconnect()
console.log('\nГотово. Если выше была ошибка P1017 — подождите 30 секунд и запустите ещё раз.')
