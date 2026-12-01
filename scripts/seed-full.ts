/**
 * seed-full.ts — наполнение Supabase данными из локальных seed-файлов
 *
 * Запуск:
 *   npx tsx scripts/seed-full.ts 2025    # ШР 2025 (128 сотрудников)
 *   npx tsx scripts/seed-full.ts 2023    # ШР 2023 (212 сотрудников)
 *   npx tsx scripts/seed-full.ts         # по умолчанию 2025
 *
 * Требования:
 *   - .env содержит DATABASE_URL (connection string Supabase)
 *   - src/lib/seed-data.ts существует локально (в .gitignore, но на диске есть)
 *   - src/lib/seed-data-2025.ts существует локально
 *   - src/lib/charters.ts, real-salaries.ts, types.ts существуют
 *
 * Что делает:
 *   1. Очищает таблицы OrgNode, TaxSettings, Interaction
 *   2. Вызывает buildSeedNodes() / build2025SeedNodes() — получает массив узлов
 *   3. Создаёт записи в Prisma (с сохранением ID для parent-child связей)
 *   4. Создаёт TaxSettings с дефолтными ставками
 */

import { PrismaClient } from '@prisma/client'

// Prisma автоматически загружает .env — dotenv не нужен
const prisma = new PrismaClient()

// Выбор источника данных
const year = process.argv[2] || '2025'

async function main() {
  console.log(`▶ Загрузка ШР ${year} в БД...`)
  console.log(`  DATABASE_URL: ${process.env.DATABASE_URL?.substring(0, 40)}...`)

  // Динамический импорт seed-функции
  let nodes: any[]
  if (year === '2023') {
    const { buildSeedNodes } = await import('../src/lib/seed-data')
    nodes = buildSeedNodes()
  } else {
    const { build2025SeedNodes } = await import('../src/lib/seed-data-2025')
    nodes = build2025SeedNodes()
  }

  console.log(`  Найдено узлов: ${nodes.length}`)

  // Подсчёт по типам
  const counts = { company: 0, department: 0, position: 0, employee: 0 }
  for (const n of nodes) {
    counts[n.type as keyof typeof counts]++
  }
  console.log(`    company: ${counts.company}`)
  console.log(`    department: ${counts.department}`)
  console.log(`    position: ${counts.position}`)
  console.log(`    employee: ${counts.employee}`)

  // 1. Очистка существующих данных
  console.log(`\n▶ Очистка существующих данных...`)
  const deleted = await prisma.orgNode.deleteMany({})
  console.log(`  Удалено узлов: ${deleted.count}`)
  await prisma.taxSettings.deleteMany({})
  await prisma.interaction.deleteMany({})
  console.log(`  TaxSettings и Interaction очищены`)

  // 2. Создание узлов
  console.log(`\n▶ Создание узлов в БД...`)

  // Сортируем: company → department → position → employee
  // (родители перед детьми, чтобы не было проблем с FK)
  const typeOrder = { company: 0, department: 1, position: 2, employee: 3 }
  const sorted = [...nodes].sort((a, b) => {
    const ao = typeOrder[a.type as keyof typeof typeOrder] ?? 9
    const bo = typeOrder[b.type as keyof typeof typeOrder] ?? 9
    if (ao !== bo) return ao - bo
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  })

  let created = 0
  for (const node of sorted) {
    try {
      await prisma.orgNode.create({
        data: {
          id: node.id,
          type: node.type,
          parentId: node.parentId || null,
          name: node.name,
          shortDescription: node.shortDescription ?? null,
          fullCharter: node.fullCharter ?? null,
          plannedRate: node.plannedRate ?? null,
          salary: node.salary ?? null,
          allowances: node.allowances ?? null,
          instructionShort: node.instructionShort ?? null,
          instructionFull: node.instructionFull ?? null,
          rate: node.rate ?? null,
          status: node.status ?? null,
          isVacancy: node.isVacancy ?? false,
          customFields: null,
          color: node.color ?? null,
          sortOrder: node.sortOrder ?? 0,
        },
      })
      created++
    } catch (err) {
      console.error(`  ⚠️  Ошибка создания узла ${node.type} "${node.name}":`, err)
    }
  }
  console.log(`  ✓ Создано: ${created} из ${nodes.length}`)

  // 3. TaxSettings
  console.log(`\n▶ Создание TaxSettings...`)
  const { DEFAULT_TAX_PARAMS } = await import('../src/lib/types')
  await prisma.taxSettings.create({
    data: {
      id: 'default',
      payload: JSON.stringify(DEFAULT_TAX_PARAMS),
    },
  })
  console.log(`  ✓ TaxSettings созданы`)

  // 4. Итог
  console.log(`\n✅ Готово!`)
  console.log(`   Узлов в БД: ${created}`)
  console.log(`   Теперь откройте http://localhost:3000 — данные должны отображаться.`)
}

main()
  .catch((e) => {
    console.error('❌ Ошибка:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
