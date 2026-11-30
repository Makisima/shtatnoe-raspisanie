import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { DEFAULT_TAX_PARAMS } from '@/lib/types'

// POST /api/bootstrap
// Создаёт первого админа и демонстрационные данные, ЕСЛИ В БД НЕТ НИ ОДНОГО пользователя.
// После создания любого пользователя эндпоинт отказывает (403). Это безопасный одноразовый bootstrap.
export async function POST() {
  const userCount = await db.user.count()
  if (userCount > 0) {
    return NextResponse.json(
      { error: 'Bootstrap уже выполнен — обратитесь к администратору' },
      { status: 403 },
    )
  }

  // Создаём админа
  const admin = await db.user.create({
    data: {
      email: 'sale@interkross.pro',
      name: 'Администратор',
      role: 'ADMIN',
      passwordHash: await bcrypt.hash('admin123', 10),
    },
  })

  // Создаём организацию и демо-подразделения
  const company = await db.orgNode.create({
    data: {
      type: 'company',
      name: 'АО «Интеркросс»',
      shortDescription: 'Завод Рязань',
      sortOrder: 0,
    },
  })

  const departments = [
    {
      name: 'Бухгалтерия',
      short: 'Учёт и отчётность',
      positions: [
        { name: 'Главный бухгалтер', salary: 85000, plannedRate: 1, employee: { name: 'Иванова И.И.', rate: 1 } },
        { name: 'Бухгалтер', salary: 55000, plannedRate: 2, employee: { name: 'Петрова П.П.', rate: 1 } },
      ],
    },
    {
      name: 'Производственный отдел',
      short: 'Основное производство',
      positions: [
        { name: 'Начальник производства', salary: 95000, plannedRate: 1, employee: { name: 'Сидоров С.С.', rate: 1 } },
        { name: 'Мастер участка', salary: 65000, plannedRate: 3, employee: null },
      ],
    },
    {
      name: 'Отдел кадров',
      short: 'Кадровое делопроизводство',
      positions: [
        { name: 'Начальник отдела кадров', salary: 70000, plannedRate: 1, employee: { name: 'Смирнова С.С.', rate: 1 } },
        { name: 'Специалист по кадрам', salary: 45000, plannedRate: 2, employee: null },
      ],
    },
  ]

  let order = 0
  for (const d of departments) {
    const dept = await db.orgNode.create({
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
      const pos = await db.orgNode.create({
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
        await db.orgNode.create({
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
        await db.orgNode.create({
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

  await db.taxSettings.upsert({
    where: { id: 'default' },
    create: { id: 'default', payload: JSON.stringify(DEFAULT_TAX_PARAMS) },
    update: {},
  })

  return NextResponse.json({
    ok: true,
    admin: { email: admin.email },
    message: 'Bootstrap выполнен. Войдите как sale@interkross.pro / admin123',
  })
}
