import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { isAdmin } from '@/lib/permissions'
import { DEFAULT_TAX_PARAMS } from '@/lib/types'

interface SeedBody {
  // 'demo' — посев демонстрационных данных (3 подразделения, должности, сотрудники)
  // 'reset' — полная очистка + посев admin + demo
  mode?: 'demo' | 'reset'
}

// POST /api/seed — инициализация БД демонстрационными данными
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!isAdmin(session)) {
    return NextResponse.json({ error: 'Только для администратора' }, { status: 403 })
  }

  let body: SeedBody = {}
  try {
    body = await req.json()
  } catch {
    // body остаётся пустым
  }
  const mode = body.mode ?? 'demo'

  if (mode === 'reset') {
    await db.orgNode.deleteMany()
    await db.variant.deleteMany()
    await db.taxSettings.deleteMany()
    await db.auditLog.deleteMany()
  }

  // Если БД уже содержит org data — отказываем (только если mode != reset)
  if (mode === 'demo') {
    const count = await db.orgNode.count()
    if (count > 0) {
      return NextResponse.json(
        { error: 'Данные уже есть. Используйте mode=reset для пересоздания.', count },
        { status: 409 },
      )
    }
  }

  // Гарантируем наличие админа
  const adminEmail = 'sale@interkross.pro'
  let admin = await db.user.findUnique({ where: { email: adminEmail } })
  if (!admin) {
    admin = await db.user.create({
      data: {
        email: adminEmail,
        name: 'Администратор',
        role: 'ADMIN',
        passwordHash: await bcrypt.hash('admin123', 10),
      },
    })
  }

  // Создаём организацию АО «Интеркросс»
  const company = await db.orgNode.create({
    data: {
      type: 'company',
      name: 'АО «Интеркросс»',
      shortDescription: 'Завод Рязань',
      sortOrder: 0,
    },
  })

  // Подразделения с должностями и сотрудниками (демо)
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
        { name: 'Мастер участка', salary: 65000, plannedRate: 3, employee: { name: 'Кузнецов К.К.', rate: 1 } },
      ],
    },
    {
      name: 'Отдел кадров',
      short: 'Кадровое делопроизводство',
      positions: [
        { name: 'Начальник отдела кадров', salary: 70000, plannedRate: 1, employee: { name: 'Смирнова С.С.', rate: 1 } },
        { name: 'Специалист по кадрам', salary: 45000, plannedRate: 2, employee: null }, // вакансия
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
        // Вакансия
        await db.orgNode.create({
          data: {
            type: 'employee',
            parentId: pos.id,
            name: 'Вакансия',
            rate: 0,
            status: 'vacancy',
            isVacancy: true,
            sortOrder: 1,
          },
        })
      }
    }
  }

  // Налоги по умолчанию
  await db.taxSettings.upsert({
    where: { id: 'default' },
    create: { id: 'default', payload: JSON.stringify(DEFAULT_TAX_PARAMS) },
    update: { payload: JSON.stringify(DEFAULT_TAX_PARAMS) },
  })

  const counts = {
    company: 1,
    departments: departments.length,
    positions: departments.reduce((s, d) => s + d.positions.length, 0),
    employees: departments.reduce(
      (s, d) => s + d.positions.reduce((ss, p) => ss + (p.employee ? 1 : 1), 0),
      0,
    ),
  }

  return NextResponse.json({ ok: true, mode, counts, admin: { email: admin.email } })
}
