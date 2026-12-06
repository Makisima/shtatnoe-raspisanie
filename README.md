# Штатное расписание + ФОТ — АО «Интеркросс»

Next.js 16 + TypeScript + Tailwind CSS 4 + shadcn/ui приложение для учёта штатного расписания и расчёта ФОТ.

## Архитектура

```
Браузер → NextAuth (JWT) → API роуты → Prisma → Supabase (PostgreSQL)
              ↓                                    ↑
    Zustand store ←── store-api-sync.ts ────┘
         ↓
    Компоненты shtatka (без изменений)
```

- **UI:** оригинальные компоненты из репозитория `shtatka` (без изменений)
- **Состояние:** Zustand `store.ts` (единственный источник правды для UI) + `store-api-sync.ts` (синхронизация с API)
- **Данные:** PostgreSQL (Supabase) через Prisma ORM
- **Авторизация:** NextAuth v4 (Credentials provider, JWT, 3 роли)
- **Деплой:** Vercel

## Технологии

| Компонент | Технология |
|---|---|
| Фреймворк | Next.js 16 (App Router, Turbopack) |
| Язык | TypeScript 5 |
| UI | Tailwind CSS 4 + shadcn/ui (New York) |
| Состояние | Zustand 5 + persist |
| ORM | Prisma 6 |
| Auth | NextAuth v4 (Credentials, bcryptjs) |
| БД | PostgreSQL 17 (Supabase) |
| Хостинг | Vercel |

## Запуск локально

```bash
cd C:\Users\Hp\Desktop\2
npm install
npx prisma generate
npm run dev
# http://localhost:3000
```

### Environment variables (.env)

```env
DATABASE_URL=postgresql://postgres.xxxx:password@aws-0-region.pooler.supabase.com:6543/postgres?schema=public&pgbouncer=true
NEXTAUTH_SECRET=<openssl-rand-base64-32>
NEXTAUTH_URL=http://localhost:3000
```

## Структура проекта

```
src/
├── app/
│   ├── page.tsx              Главная страница (layout shtatka + auth)
│   ├── layout.tsx            Root layout (Providers: Session + Query + Theme)
│   └── api/
│       ├── auth/[...nextauth]/   NextAuth handler
│       ├── bootstrap/            Первичная инициализация БД
│       ├── org/
│       │   ├── tree/             GET: дерево + налоги + связи
│       │   └── nodes/[id]/       POST/GET/PUT/DELETE: CRUD узлов
│       ├── variants/[id]/        GET/POST/PUT/DELETE: варианты ШР
│       ├── tax-settings/         GET/PUT: налоговые ставки
│       ├── users/[id]/           GET/POST/PUT/DELETE: пользователи (admin)
│       └── seed/                 POST: посев demo-данных
├── components/
│   ├── theme-provider.tsx    Применение цветовых схем
│   ├── providers.tsx          Session + Query + Theme + API sync
│   ├── company-header.tsx     Шапка с метриками ФОТ
│   ├── org-chart.tsx          Графическая SVG-схема (zoom/drag/touch)
│   ├── org-tree.tsx           Дерево-список с контекстным меню
│   ├── department-card.tsx    Карточка подразделения (табы)
│   ├── position-card.tsx      Карточка должности (ФОТ)
│   ├── employee-card.tsx      Карточка сотрудника (детальный ФОТ)
│   ├── variants-manager.tsx   Управление вариантами ШР
│   ├── interactions-panel.tsx Связи взаимодействия
│   ├── settings-dialog.tsx    Выбор цветовой схемы
│   ├── tax-settings-dialog.tsx Редактор налоговых ставок
│   ├── instructions-list-dialog.tsx Список должностных инструкций
│   ├── auth/                  LoginForm, UserMenu, RoleGuard
│   ├── admin/users-manager.tsx Админка пользователей
│   └── ui/                    shadcn/ui компоненты
├── lib/
│   ├── store.ts               Zustand store (shtatka, 1026 строк)
│   ├── store-api-sync.ts      Синхронизация store ↔ API
│   ├── types.ts               Доменные типы (OrgNode, TaxParams, etc.)
│   ├── tree-utils.ts          getChildren, rollupNode, getPath
│   ├── taxes.ts               Расчёт ФОТ, НДФЛ, страховых взносов
│   ├── themes.ts              8 цветовых схем + applyTheme()
│   ├── auth.ts                NextAuth config
│   ├── db.ts                  Prisma client
│   ├── permissions.ts         Роли: ADMIN/EDITOR/VIEWER
│   ├── seed-data_A.ts         ШР 2023 (анонимизированный)
│   ├── seed-data-2025_A.ts    ШР 2025 (анонимизированный)
│   ├── real-salaries.ts       Оклады из Т-3 (нет ФИО)
│   ├── charters.ts            Положения об отделах (нет ФИО)
│   └── server/
│       ├── org-utils.ts       getTree, getInteractions, getTaxParams
│       └── audit.ts           Логирование действий
├── middleware.ts              Защита API (withAuth)
└── hooks/
    ├── use-toast.ts
    └── use-mobile.ts
```

## Роли и права

| Роль | Просмотр | Редактирование | Пользователи |
|---|---|---|---|
| ADMIN | ✅ | ✅ | ✅ |
| EDITOR | ✅ | ✅ | ❌ |
| VIEWER | ✅ | ❌ | ❌ |

## Безопасность (152-ФЗ)

### Правило _А: анонимизированные файлы

Файлы с **вымышленными ФИО** заканчиваются на `_A`:
- `seed-data_A.ts` — ШР 2023 (вымышленные ФИО)
- `seed-data-2025_A.ts` — ШР 2025 (вымышленные ФИО)

Файлы с **реальными ФИО** — оригинальные имена, в `.gitignore`:
- `seed-data.ts` — НЕ коммитить
- `seed-data-2025.ts` — НЕ коммитить

Файлы **без ФИО** — безопасны для git:
- `real-salaries.ts` — только оклады и должности
- `charters.ts` — только описания отделов

### Проверка перед коммитом

```bash
git ls-files | grep -E "\.env$|seed-data\.ts$|seed-data-2025\.ts$|names-mapping"
# Должен быть ПУСТЫМ
```

## База данных (Supabase)

- Free tier: 500 МБ, пауза через 7 дней бездействия
- Connection string: `postgresql://postgres.xxxx:...@pooler.supabase.com:6543/...`
- Prisma schema: `prisma/schema.prisma` (PostgreSQL)

### Посев данных

```bash
# Полная загрузка ШР 2025 (128 сотрудников)
npx tsx scripts/seed-full.ts 2025

# Или demo-данные (3 отдела)
curl -X POST http://localhost:3000/api/bootstrap
```

## Деплой (Vercel)

1. GitHub repo: `Makisima/shtatnoe-raspisanie`
2. Vercel: auto-deploy on push to `main`
3. URL: https://shtatnoe-raspisanie-cyan.vercel.app

### Environment Variables на Vercel

```
DATABASE_URL=postgresql://postgres.xxxx:...@pooler.supabase.com:6543/...
NEXTAUTH_SECRET=<secret>
NEXTAUTH_URL=https://shtatnoe-raspisanie-cyan.vercel.app
```

## API роуты

| Метод | Путь | Описание | Роль |
|---|---|---|---|
| GET | `/api/org/tree` | Дерево + налоги + связи | Любая |
| POST | `/api/org/nodes` | Создать узел | EDITOR+ |
| PUT | `/api/org/nodes/[id]` | Обновить узел | EDITOR+ |
| DELETE | `/api/org/nodes/[id]` | Удалить узел | EDITOR+ |
| GET | `/api/tax-settings` | Налоговые ставки | Любая |
| PUT | `/api/tax-settings` | Сохранить ставки | EDITOR+ |
| GET | `/api/variants` | Список вариантов | Любая |
| POST | `/api/variants` | Создать вариант | EDITOR+ |
| DELETE | `/api/variants/[id]` | Удалить вариант | EDITOR+ |
| GET | `/api/users` | Список пользователей | ADMIN |
| POST | `/api/users` | Создать пользователя | ADMIN |
| PUT | `/api/users/[id]` | Изменить пользователя | ADMIN |
| DELETE | `/api/users/[id]` | Удалить пользователя | ADMIN |
| POST | `/api/bootstrap` | Первичная инициализация | Публичный |
| POST | `/api/seed` | Посев demo-данных | ADMIN |

## Демо-доступ

```
Email:    sale@interkross.pro
Пароль:   admin123
```

## Roadmap

- [x] UI shtatka полностью восстановлен
- [x] Серверная БД (Supabase PostgreSQL)
- [x] NextAuth (3 роли)
- [x] API-роуты (CRUD)
- [x] Деплой на Vercel
- [ ] Подмена ФИО (names-mapper) — локальный файл маппинга
- [ ] Свой домен interkross.pro
- [ ] Multi-tenant SaaS (техдолг)
