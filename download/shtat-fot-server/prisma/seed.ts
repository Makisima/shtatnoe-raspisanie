// Standalone seed script: создаёт первого админа и демонстрационное ШР.
// Запуск:  npx prisma db seed    (нужна запись "prisma.seed" в package.json)
//   или:   bunx tsx prisma/seed.ts
//
// После посева войдите как admin@intercross.ru / admin123
// (не забудьте сменить пароль в проде!)

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const userCount = await prisma.user.count()
  if (userCount > 0) {
    console.log(`⚠️  В БД уже есть ${userCount} пользователей. Пропускаем посев админа.`)
  } else {
    const passwordHash = await bcrypt.hash(
      process.env.SEED_ADMIN_PASSWORD || 'admin123',
      10,
    )
    await prisma.user.create({
      data: {
        email: process.env.SEED_ADMIN_EMAIL || 'admin@intercross.ru',
        name: 'Администратор',
        role: 'ADMIN',
        passwordHash,
      },
    })
    console.log('✓ Создан admin@intercross.ru / admin123 (смените пароль!)')
  }

  // Если есть организация — ничего не делаем
  const existingCompany = await prisma.orgNode.findFirst({
    where: { type: 'company' },
  })
  if (existingCompany) {
    console.log(`⚠️  Организация уже существует: ${existingCompany.name}. Пропускаем посев ШР.`)
    return
  }

  const company = await prisma.orgNode.create({
    data: {
      type: 'company',
      name: 'АО «Интеркросс»',
      shortDescription: 'Завод Рязань',
      sortOrder: 0,
    },
  })

  // Здесь можно подставить ваши реальные seed-data (seed-data-2025.ts)
  const departments = [
    {
      name: 'Бухгалтерия',
      short: 'Учёт и отчётность',
      positions: [
        { name: 'Главный бухгалтер', salary: 85000, plannedRate: 1, employee: { name: 'Иванова И.И.', rate: 1 } },
        { name: 'Бухгалтер', salary: 55000, plannedRate: 2, employee: { name: 'Петрова П.П.', rate: 1 } },
      ],
    },
    // ... добавьте остальные подразделения из вашего seed-data-2025.ts
  ]

  let order = 0
  for (const d of departments) {
    const dept = await prisma.orgNode.create({
      data: {
        type: 'department',
        parentId: company.id,
        name: d.name,
        shortDescription: d.short,
        sortOrder: order++,
      },
    })
    let pOrder = 0
    for (const p of d.positions) {
      const pos = await prisma.orgNode.create({
        data: {
          type: 'position',
          parentId: dept.id,
          name: p.name,
          salary: p.salary,
          plannedRate: p.plannedRate,
          sortOrder: pOrder++,
        },
      })
      if (p.employee) {
        await prisma.orgNode.create({
          data: {
            type: 'employee',
            parentId: pos.id,
            name: p.employee.name,
            rate: p.employee.rate,
            status: 'active',
            isVacancy: false,
            sortOrder: 0,
          },
        })
      } else {
        await prisma.orgNode.create({
          data: {
            type: 'employee',
            parentId: pos.id,
            name: 'Вакансия',
            rate: 0,
            status: 'vacant',
            isVacancy: true,
            sortOrder: 1,
          },
        })
      }
    }
  }

  await prisma.taxSettings.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      payload: {
        ndflRate: 13,
        pensionRate: 22,
        socialRate: 2.9,
        medicalRate: 5.1,
        injuryRate: 0.4,
        pensionLimit: 1965000,
        socialLimit: 1465000,
        pensionRateOver: 10,
        socialRateOver: 0,
      } as any,
    },
    update: {},
  })

  console.log('✓ Посев завершён. Войдите как admin@intercross.ru / admin123')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
