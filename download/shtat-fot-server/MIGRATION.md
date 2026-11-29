# Миграция «Штатное расписание + ФОТ» с localStorage на серверную БД

Это пошаговое руководство по интеграции серверной части (PostgreSQL + NextAuth + API-роуты) в ваш существующий Next.js 16 проект.

Все необходимые файлы находятся в этой папке (`shtat-fot-server/`).

> **NEW: Если нужно быстро показать работающую версию руководителю — начните с [Раздела 0: Быстрый демо-деплой за 30 минут](#0-быстрый-демо-деплой-за-30-минут-без-миграции)**. Полная миграция описана в разделах 1-9.

---

## Содержание

0. [⚡ Быстрый демо-деплой за 30 минут (без миграции)](#0-быстрый-демо-деплой-за-30-минут-без-миграции)
1. [Что вы получите](#1-что-вы-получите)
2. [Архитектура решения](#2-архитектура-решения)
3. [Быстрый старт (30 минут)](#3-быстрый-старт-30-минут)
4. [Интеграция в существующий проект](#4-интеграция-в-существующий-проект)
5. [Адаптация компонентов (Zustand → TanStack Query)](#5-адаптация-компонентов-zustand--tanstack-query)
6. [Деплой на VPS через Docker](#6-деплой-на-vps-через-docker)
7. [Использование Supabase вместо локального PostgreSQL](#7-использование-supabase-вместо-локального-postgresql)
8. [Безопасность и продакшн-чеклист](#8-безопасность-и-продакшн-чеклист)
9. [Устранение проблем](#9-устранение-проблем)

---

## 0. Быстрый демо-деплой за 30 минут (без миграции)

**Цель:** показать руководителю работающее приложение онлайн как можно быстрее. Без настройки PostgreSQL, NextAuth, Docker — только Next.js + Vercel.

**Что будет работать онлайн:**
- ✅ Полный UI (org-chart, department-card, position-card, employee-card, variants-manager и т.д.)
- ✅ Все функции редактирования и моделирования
- ✅ localStorage (данные в браузере каждого пользователя)
- ✅ Анонимизированные ФИО (модифицированные seed-data уже в проекте)
- ❌ Не будет: авторизации, многопользовательского режима, серверной БД
- ❌ Не будет: подмены ФИО через локальный файл (это отдельный этап)

Это нормально для **демо** — руководитель увидит интерфейс, функции, скорость работы. Полная миграция — отдельный следующий этап.

### 0.1. Проверить локальный запуск (5 минут)

В PowerShell в папке проекта:

```powershell
cd C:\Users\Hp\Desktop\Shtatnoe_raspisanie

# Проверить версии
node -v   # должно быть v22.x.x (у вас v22.23.5 ✓)
npm -v    # должно быть 10.x.x (у вас 10.9.9 ✓)

# Проверить .env — должен быть путём к SQLite
Get-Content .env
# Ожидаемое содержание:
# DATABASE_URL="file:./db/custom.db"

# Установить зависимости (если ещё не установлены)
npm install

# Сгенерировать Prisma Client
npx prisma generate

# Запустить dev-сервер
npm run dev
```

Откройте в браузере http://localhost:3000 — приложение должно работать.

### 0.2. Подготовить проект к публикации на GitHub (5 минут)

Если проект ещё не в git:

```powershell
cd C:\Users\Hp\Desktop\Shtatnoe_raspisanie

# Инициализировать git (если ещё не)
git init
git add .
git commit -m "Initial commit: Shtatnoe_raspisanie"
```

**Важно для безопасности:**

Проверьте файл `.gitignore` — туда должны входить:
```
node_modules/
.next/
.env
db/
*.db
dev.log
```

Если `.gitignore` нет — создайте и добавьте эти строки. **Особенно важно не закоммитить `.env`** (там может быть DATABASE_URL с паролями).

Также убедитесь, что в git НЕ попадают:
- `names-mapping.json` (файл с реальными ФИО)
- `names-mapping.xlsx`
- Любые файлы с реальными ФИО сотрудников

### 0.3. Залить проект на GitHub (5 минут)

1. Зайдите на https://github.com (зарегистрируйтесь, если нет аккаунта)
2. Нажмите **New repository**
3. Назовите: `shtatnoe-raspisanie`
4. Выберите **Private** (приватный — не публичный, это ваше приложение)
5. Не ставьте галочки "Add README / .gitignore / license"
6. Нажмите **Create repository**

На странице репозитория скопируйте URL вида:
`https://github.com/your-username/shtatnoe-raspisanie.git`

В PowerShell:

```powershell
cd C:\Users\Hp\Desktop\Shtatnoe_raspisanie

# Привязать remote (замените URL на свой!)
git remote add origin https://github.com/your-username/shtatnoe-raspisanie.git

# Переименовать ветку в main (если была master)
git branch -M main

# Залить
git push -u origin main
```

Если попросит логин — используйте Personal Access Token (GitHub → Settings → Developer settings → Personal access tokens → Generate new token).

### 0.4. Задеплоить на Vercel (10 минут)

1. Зайдите на https://vercel.com
2. Нажмите **Sign Up** → выберите **Continue with GitHub** (авторизоваться через GitHub)
3. После входа: **Add New Project**
4. В списке репозиториев найдите `shtatnoe-raspisanie` → **Import**
5. Vercel автоматически определит Next.js — настройки менять не нужно
6. В разделе **Environment Variables** добавьте (если есть в проекте):
   ```
   DATABASE_URL = "file:./db/custom.db"
   ```
   (Хотя на Vercel SQLite не работает — нужно будет использовать external DB, см. ниже)
7. Нажмите **Deploy**

Vercel соберёт проект за 2-5 минут. В конце получите URL вида:
```
https://shtatnoe-raspisanie-xxxx.vercel.app
```

Это и есть ссылка для руководителя!

### 0.5. Решить вопрос с БД на Vercel (5 минут)

**Проблема:** Vercel — serverless-платформа, **нет постоянной файловой системы**. SQLite (`file:./db/custom.db`) не будет работать на Vercel.

Но для **демо** это не проблема, потому что ваше приложение хранит данные в **localStorage браузера**, а не в БД. Prisma в вашем коде сейчас используется только для seed-данных (которые загружаются в localStorage).

**Вариант A (быстро, для демо):** отключить Prisma на Vercel
- В `next.config.ts` отключить серверные запросы к Prisma в production
- Или закомментировать seed-логику, которая обращается к Prisma при запуске

**Вариант B (правильно):** использовать Supabase free tier как внешнюю БД
1. Зарегистрируйтесь на https://supabase.com (бесплатно, 500 МБ)
2. Создайте новый проект
3. В Settings → Database скопируйте connection string
4. На Vercel в Environment Variables добавьте:
   ```
   DATABASE_URL = postgresql://postgres.xxxx:password@aws-0-region.pooler.supabase.com:6543/postgres?schema=public&pgbouncer=true
   ```
5. Redeploy на Vercel

**Рекомендую для демо:** Вариант A. Если приложение просто не использует Prisma в production — оно работает с localStorage, руководитель видит UI и функции. Миграция на Supabase — это уже этап 1 (полная миграция).

### 0.6. Что показать руководителю

После деплоя откройте URL Vercel и покажите:

1. **Главная страница** — графическая схема штатного расписания (org-chart с zoom/drag)
2. **Карточка подразделения** — табы «Карточка / Положение об отделе»
3. **Карточка должности** — оклад, должностная инструкция
4. **Карточка сотрудника** — ставка, статус
5. **Варианты** — сохранение и загрузка вариантов ШР
6. **Расчёт ФОТ** — налоги, страховые взносы с редактируемыми ставками
7. **8 цветовых схем** — переключение тем
8. **Экспорт в JSON**

Руководитель увидит полностью функциональное приложение. Многопользовательский режим и серверная БД — это уже следующий этап (описан в разделах 1-9 ниже).

### 0.7. Дорожная карта после демо

После того как руководитель одобрит демо, переходите к:

| Этап | Что | Время | Где описано |
|---|---|---|---|
| 0 ✅ | Демо на Vercel | 30 мин | этот раздел |
| 1 | Миграция на PostgreSQL (Supabase) | 1-2 часа | разделы 1-5 |
| 2 | Авторизация NextAuth | 1 час | раздел 3 |
| 3 | Подмена ФИО (names-mapper) | 30 мин | `/download/names-anonymizer/INTEGRATION.md` |
| 4 | Свой домен `shtat.interkross.pro` | 1 час | раздел 6.5 (TLS) |
| 5 | Деплой на VPS (если Vercel не подойдёт) | 2-3 часа | раздел 6 |
| 6 (техдолг) | Multi-tenant SaaS | 7-10 дней | в работе |

---

## 1. Что вы получите

После миграции:

| Было (localStorage) | Станет (сервер) |
|---|---|
| `Zustand + persist` в `src/lib/store.ts` | PostgreSQL через Prisma, API-роуты, TanStack Query |
| Один пользователь на машине | Многопользовательский режим, NextAuth (email + пароль, bcrypt) |
| Данные в `localStorage["org-fot-store-v2"]` | Данные в PostgreSQL (Supabase или Docker) |
| `seed-data.ts` загружается в память | `seed-data.ts` загружается в БД через `/api/seed` |
| Ручной экспорт вариантов | Варианты в таблице `Variant`, автор и timestamp у каждого |
| Нет аудита | AuditLog: кто, что, когда изменил |

**Роли:**
- **ADMIN** — полный доступ + управление пользователями
- **EDITOR** — редактирование ШР, ФОТ, вариантов
- **VIEWER** — только просмотр

---

## 2. Архитектура решения

```
┌────────────────────────────────────────────────────────────┐
│                    Browser (пользователь)                   │
│  Компоненты: org-chart, department-card, employee-card...   │
│  useSession() (NextAuth)  +  useOrgTree() (TanStack Query)  │
└────────────────────────────────────────────────────────────┘
                              │ HTTPS
                              ▼
┌────────────────────────────────────────────────────────────┐
│                Nginx (TLS termination, gzip)                │
└────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌────────────────────────────────────────────────────────────┐
│              Next.js 16 (standalone server)                 │
│  /api/auth/*      — NextAuth (credentials, JWT)            │
│  /api/org/*       — CRUD оргструктуры                      │
│  /api/variants/*  — варианты расписаний                   │
│  /api/tax-settings — налоговые ставки                      │
│  /api/users/*     — управление пользователями (admin)      │
│  /api/seed, /api/bootstrap — инициализация                 │
│  middleware.ts    — защита /api/* (требуется токен)        │
└────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌────────────────────────────────────────────────────────────┐
│              PostgreSQL 16 (Supabase или Docker)            │
│  tables: User, OrgNode, Variant, TaxSettings, AuditLog     │
└────────────────────────────────────────────────────────────┘
```

**Схема данных** (см. `prisma/schema.prisma`):

- `User` (id, email, name, passwordHash, role, isActive)
- `OrgNode` (id, type=company|department|position|employee, parentId→Cascade, salary на position, rate/status на employee)
- `Variant` (id, name, payload: JSON-снимок всего дерева + taxParams + themeId)
- `TaxSettings` (singleton id='default', payload: JSON)
- `AuditLog` (id, userId, action, entity, entityId, details, createdAt)

Ключевое: оклад хранится на `position`, сотрудник наследует его от своей должности — точно как в вашем текущем `tree-utils.ts:rollupNode`. Вакансия = `OrgNode(type=employee, isVacancy=true)`.

---

## 3. Быстрый старт (30 минут)

### 3.1 Установка зависимостей

В вашем существующем проекте:

```bash
cd "C:\Users\W\Documents\Завод Рязань\Shtatnoe_raspisanie"

# Устанавливаем новые зависимости
npm install next-auth @prisma/client bcryptjs @tanstack/react-query
npm install -D prisma @types/bcryptjs tsx
```

### 3.2 Копирование файлов

Скопируйте из `shtat-fot-server/` в корень вашего проекта:

| Источник | Назначение |
|---|---|
| `prisma/schema.prisma` | `prisma/schema.prisma` (заменяет текущую) |
| `prisma/seed.ts` | `prisma/seed.ts` |
| `src/lib/auth.ts` | `src/lib/auth.ts` |
| `src/lib/db.ts` | `src/lib/db.ts` |
| `src/lib/permissions.ts` | `src/lib/permissions.ts` |
| `src/lib/types.ts` | `src/lib/types.ts` (заменяет или дополняет ваш) |
| `src/lib/next-auth.d.ts` | `src/lib/next-auth.d.ts` |
| `src/lib/api-hooks.ts` | `src/lib/api-hooks.ts` |
| `src/lib/server/org-utils.ts` | `src/lib/server/org-utils.ts` |
| `src/lib/server/audit.ts` | `src/lib/server/audit.ts` |
| `src/middleware.ts` | `src/middleware.ts` |
| `src/app/api/**` | `src/app/api/**` (все роуты) |
| `src/components/providers.tsx` | `src/components/providers.tsx` |
| `src/components/auth/**` | `src/components/auth/**` |

### 3.3 Настройка package.json

Добавьте в `scripts`:

```json
{
  "scripts": {
    "db:push": "prisma db push",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:seed": "tsx prisma/seed.ts"
  },
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  }
}
```

### 3.4 Настройка .env

Создайте `.env` в корне:

```bash
# Локальный PostgreSQL через Docker (см. раздел 6 для prod)
DATABASE_URL="postgresql://shtat:dev-password@localhost:5432/shtat_fot?schema=public"

NEXTAUTH_SECRET="сгенерируйте-openssl-rand-base64-32"
NEXTAUTH_URL="http://localhost:3000"
```

### 3.5 Применение схемы к БД

```bash
# Создаём таблицы
npx prisma db push

# Генерируем Prisma Client
npx prisma generate

# Создаём первого админа
npm run db:seed
```

### 3.6 Подключение провайдеров в layout

В `src/app/layout.tsx` оберните children в `<Providers>`:

```tsx
import { Providers } from "@/components/providers"

// ...
<body className="...">
  <Providers>{children}</Providers>
</body>
```

### 3.7 Запуск

```bash
npm run dev
```

Откройте http://localhost:3000 — вы должны увидеть форму входа.
Войдите как `sale@interkross.pro` / `admin123`.
**Сразу смените пароль** через админку пользователей.

---

## 4. Интеграция в существующий проект

### 4.1 Что менять НЕ нужно

- `src/lib/taxes.ts` — чистая функция расчёта ФОТ, работает с типом `TaxParams`
- `src/lib/tree-utils.ts` — `getChildren`, `rollupNode`, `getPlannedRate` — работают с `OrgNode` типом, который совместим с `OrgNodeData` из нового `types.ts`
- `src/lib/seed-data.ts`, `seed-data-2025.ts`, `real-salaries.ts`, `charters.ts` — используются для посева БД
- `src/lib/themes.ts`, `applyTheme()` — UI-only
- Все компоненты UI (`org-chart.tsx`, `department-card.tsx`, etc.) — они работают с типами, нужно лишь поменять источник данных

### 4.2 Что нужно переделать

#### `src/lib/store.ts` (Zustand)

Замените серверные части на TanStack Query. UI-only состояние (zoom, scroll, collapsed, themeId, viewMode) оставьте в Zustand:

```ts
// src/lib/store.ts — упрощённая версия после миграции
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UIState {
  // UI-only (остаются в localStorage)
  collapsedInChartIds: string[]
  chartZoom: number
  chartScroll: { x: number; y: number }
  viewMode: 'chart' | 'tree'
  currentThemeId: string
  currentVariantId: string | null
  isDirty: boolean
  // Действия
  toggleCollapse: (id: string) => void
  setChartZoom: (z: number) => void
  setChartScroll: (x: number, y: number) => void
  setViewMode: (m: 'chart' | 'tree') => void
  setThemeId: (id: string) => void
  setCurrentVariantId: (id: string | null) => void
  setDirty: (d: boolean) => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      collapsedInChartIds: [],
      chartZoom: 1,
      chartScroll: { x: 0, y: 0 },
      viewMode: 'chart',
      currentThemeId: 'default',
      currentVariantId: null,
      isDirty: false,
      // ... implement actions
    }),
    { name: 'org-fot-ui-v1' } // отдельный ключ, не конфликтует со старым
  )
)
```

Серверные данные (nodes, taxParams, variants) получайте через хуки из `src/lib/api-hooks.ts`.

#### `src/lib/types.ts`

Если у вас уже есть `types.ts` с `OrgNode`, `SavedVariant`, `TaxParams`, `ViewMode`, `PositionOverride` — оставьте ваши типы, но убедитесь что `OrgNode` совместим с `OrgNodeData` из нового файла (поля `type`, `parentId`, `name`, `salary`, `plannedRate`, `rate`, `isVacancy`). При необходимости переименуйте в `OrgNodeData` или создайте alias:

```ts
// В существующем types.ts добавьте:
export type { OrgNodeData, TaxParams, VariantSummary, VariantDetail } from './types-new'
// Либо просто используйте новый types.ts целиком
```

### 4.3 Маршрутизация и защита

Файл `src/middleware.ts` защищает все `/api/*` роуты (кроме `/api/auth/*` и `/api/bootstrap`). Не нужно менять что-либо в существующих страницах — middleware работает на уровне Next.js.

Если у вас есть страницы кроме `/` (например, `/instructions`, `/variants`), и вы хотите их защитить — добавьте их в matcher:

```ts
// src/middleware.ts
export const config = {
  matcher: [
    '/api/org/:path*',
    '/api/variants/:path*',
    '/api/tax-settings/:path*',
    '/api/users/:path*',
    '/api/seed/:path*',
    // Добавьте защищаемые страницы:
    // '/instructions/:path*',
    // '/variants/:path*',
  ],
}
```

---

## 5. Адаптация компонентов (Zustand → TanStack Query)

### Паттерн: чтение

**Было:**
```tsx
// department-card.tsx (пример)
import { useStore } from '@/lib/store'

export function DepartmentCard({ node }: { node: OrgNode }) {
  const nodes = useStore((s) => s.nodes)
  const taxParams = useStore((s) => s.taxParams)
  // ...
}
```

**Стало:**
```tsx
import { useOrgTree } from '@/lib/api-hooks'

export function DepartmentCard({ node }: { node: OrgNodeData }) {
  const { data, isLoading } = useOrgTree()
  // data.tree — массив корневых узлов
  // data.taxParams — актуальные ставки
  if (isLoading) return <Skeleton />
  // ...
}
```

### Паттерн: запись

**Было:**
```tsx
const updateNode = useStore((s) => s.updateNode)
updateNode(node.id, { name: 'Новое название' })
```

**Стало:**
```tsx
import { useUpdateNode } from '@/lib/api-hooks'

const updateNode = useUpdateNode()
updateNode.mutate({ id: node.id, name: 'Новое название' })
// TanStack Query автоматически инвалидейтит ['org-tree'] и дерево перерисуется
```

### Паттерн: что осталось в Zustand

Только UI-only состояние:

```tsx
import { useUIStore } from '@/lib/store'

const collapsed = useUIStore((s) => s.collapsedInChartIds.includes(node.id))
const toggleCollapse = useUIStore((s) => s.toggleCollapse)
```

### Паттерн: варианты

**Было:**
```tsx
const savedVariants = useStore((s) => s.savedVariants)
const saveVariant = useStore((s) => s.saveVariant)
saveVariant({ name: 'ШР 2025-Q1', nodes, taxParams })
```

**Стало:**
```tsx
import { useVariants, useCreateVariant } from '@/lib/api-hooks'

const { data: variants } = useVariants()
const createVariant = useCreateVariant()
// payload не обязательный — если не передать, сохранится текущее состояние из БД
createVariant.mutate({ name: 'ШР 2025-Q1', description: 'План на I квартал' })

// Или с явным payload:
createVariant.mutate({
  name: 'Сценарий: +5 отделов',
  payload: { nodes: customTree, taxParams }
})
```

### Конкретные правки в компонентах

| Компонент | Что менять |
|---|---|
| `company-header.tsx` | Заменить `useStore(s => s.taxParams)` на `useTaxSettings()`. Кнопки «Налоги», «Варианты» — использовать `useVariants()`, `useCreateVariant()` |
| `org-chart.tsx` | `useStore(s => s.nodes)` → `useOrgTree().data.tree`. Zoom/scroll оставить в `useUIStore` |
| `org-tree.tsx` | То же самое. Контекстное меню: «Добавить» → `useCreateNode`, «Удалить» → `useDeleteNode`, «Редактировать» → `useUpdateNode` |
| `department-card.tsx` | `useStore(s => s.nodes)` → `useOrgTree()`. Поля `fullCharter` — `useUpdateNode().mutate({ id, fullCharter })` |
| `position-card.tsx` | `salary`, `plannedRate`, `instructionFull` — через `useUpdateNode` |
| `employee-card.tsx` | Олад readonly из должности (как раньше). `rate`, `status`, `isVacancy` — через `useUpdateNode` |
| `variants-manager.tsx` | Полностью на `useVariants()`, `useCreateVariant()`, `useDeleteVariant()` |
| `tax-settings-dialog.tsx` | `useTaxSettings()` для чтения, `useUpdateTaxSettings()` для записи |
| `view-mode-toggle.tsx` | `useUIStore` (без изменений) |
| `settings-dialog.tsx` | `useUIStore` для themeId (без изменений) |
| `interactions-panel.tsx` | Если interactions server-side — добавить таблицу `Interaction` в схему; пока можно оставить в localStorage через `useUIStore` |

### Готовые референсные компоненты

В `src/components/auth/`, `src/components/org/`, `src/components/admin/` этой папки — рабочие примеры:
- `login-form.tsx` — форма входа
- `user-menu.tsx` — шапка с юзером и кнопкой выхода
- `role-guard.tsx` — `<CanEdit>` и `<IsAdmin>` обёртки
- `org-tree-view.tsx` — простой tree view с CRUD
- `node-editor.tsx` — диалог редактирования любого типа узла
- `users-manager.tsx` — админка управления пользователями

Используйте их как референс или как заготовку.

---

## 6. Деплой на VPS через Docker

### 6.1 Подготовка VPS

```bash
# На VPS (Ubuntu 22+):
ssh user@your-vps

# Установите Docker и Docker Compose
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# выйдите и зайдите снова

# Создайте директорию
mkdir -p /opt/shtat && cd /opt/shtat
```

### 6.2 Копирование файлов

Скопируйте на VPS содержимое этой папки (`shtat-fot-server/`):

```bash
# Локально:
scp -r shtat-fot-server/* user@your-vps:/opt/shtat/
scp -r shtat-fot-server/.env.example user@your-vps:/opt/shtat/.env

# Или через git: запушьте проект, на VPS — git clone
```

Также скопируйте ваш `src/` (со всеми компонентами), `public/`, `package.json`, `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `components.json`.

Структура на VPS:
```
/opt/shtat/
├── Dockerfile
├── docker-compose.yml
├── docker-entrypoint.sh
├── nginx.conf
├── .env
├── package.json
├── next.config.ts        (с output: 'standalone')
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.mjs
├── components.json
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── public/
└── src/
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx
    │   └── api/
    ├── components/
    ├── lib/
    ├── middleware.ts
    └── hooks/
```

### 6.3 Настройка .env

```bash
cd /opt/shtat
cp .env.example .env
nano .env
```

Заполните:
```bash
POSTGRES_DB=shtat_fot
POSTGRES_USER=shtat
POSTGRES_PASSWORD=<сильный-пароль-30+символов>

DATABASE_URL=postgresql://shtat:<пароль>@db:5432/shtat_fot?schema=public

NEXTAUTH_SECRET=<openssl-rand-base64-32>
NEXTAUTH_URL=https://shtat.interkross.pro
SEED_ADMIN_EMAIL=sale@interkross.pro
SEED_ADMIN_PASSWORD=<сильный-пароль-для-админа>

WEB_PORT=80
```

Сгенерировать NEXTAUTH_SECRET:
```bash
openssl rand -base64 32
```

### 6.4 Сборка и запуск

```bash
docker compose build
docker compose up -d

# Проверка
docker compose ps
docker compose logs -f app    # должно быть "✓ Ready"
```

Приложение будет доступно на `http://your-vps-ip/`.

### 6.5 Настройка TLS (Let's Encrypt)

Вариант A — отдельный reverse-proxy (рекомендуется для нескольких сервисов на VPS):

```bash
# Установите Caddy — он сам получает сертификаты
sudo apt install caddy
# /etc/caddy/Caddyfile:
#   shtat.interkross.pro {
#     reverse_proxy localhost:8080
#   }
sudo systemctl reload caddy
```

Тогда в `.env` оставьте `WEB_PORT=8080`, и Caddy будет терминировать TLS.

Вариант B — TLS прямо в Nginx (раскомментируйте строки в `nginx.conf`):

```bash
# Установите certbot
sudo apt install certbot
sudo certbot certonly --standalone -d shtat.interkross.pro

# Смонтируйте сертификаты в docker-compose:
# volumes:
#   - /etc/letsencrypt/live/shtat.interkross.pro:/etc/nginx/certs:ro
#   - /etc/letsencrypt/archive/shtat.interkross.pro:/etc/nginx/certs-archive:ro
```

### 6.6 Backup

Регулярный backup БД:

```bash
# /opt/shtat/backup.sh
#!/bin/bash
set -e
DATE=$(date +%Y%m%d_%H%M%S)
docker compose -f /opt/shtat/docker-compose.yml exec -T db \
  pg_dump -U shtat shtat_fot | gzip > /opt/shtat/backups/shtat_$DATE.sql.gz
# Хранить backups 30 дней
find /opt/shtat/backups -type f -mtime +30 -delete
```

В crontab:
```cron
0 3 * * * /opt/shtat/backup.sh
```

---

## 7. Использование Supabase вместо локального PostgreSQL

Если предпочитаете managed PostgreSQL:

### 7.1 Создание проекта

1. Зарегистрируйтесь на https://supabase.com
2. Создайте новый проект (free tier: 500MB DB, 2GB bandwidth — достаточно для ШР)
3. В разделе Settings → Database найдите:
   - **Connection string (pooler)** — для приложения (порт 6543, с pgBouncer)
   - **Connection string (direct)** — для миграций (порт 5432)

### 7.2 Настройка .env

```bash
# Supabase connection string (pooler, для приложения)
DATABASE_URL="postgresql://postgres.xxxx:password@aws-0-region.pooler.supabase.com:6543/postgres?schema=public&pgbouncer=true"

# Прямой connection string (для prisma migrate)
DIRECT_DATABASE_URL="postgresql://postgres.xxxx:password@aws-0-region.supabase.com:5432/postgres"

NEXTAUTH_SECRET="<openssl-rand-base64-32>"
NEXTAUTH_URL="https://shtat.interkross.pro"
```

### 7.3 Раскомментируйте directUrl в schema.prisma

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_DATABASE_URL")  // раскомментируйте
}
```

### 7.4 Применение схемы

```bash
npx prisma migrate deploy   # для Supabase лучше migrate вместо db push
npx prisma generate
npm run db:seed
```

### 7.5 Деплой

Если используете Supabase для БД, то в `docker-compose.yml` удалите сервис `db` и обновите `DATABASE_URL` в `.env` на connection string Supabase:

```yaml
# docker-compose.yml — версия без локального DB
services:
  app:
    build: .
    environment:
      DATABASE_URL: "postgresql://postgres.xxxx:password@aws-0-region.pooler.supabase.com:6543/postgres?schema=public&pgbouncer=true"
      # ...
  web:
    image: nginx:alpine
    # ...
```

---

## 8. Безопасность и продакшн-чеклист

- [ ] **Сменить пароль admin** — сразу после первого входа войти как `sale@interkross.pro / admin123`, открыть «Пользователи», нажать «Сменить пароль»
- [ ] **NEXTAUTH_SECRET** — уникальный для каждого окружения, не коммитить в git
- [ ] **POSTGRES_PASSWORD** — 30+ символов, случайный
- [ ] **HTTPS обязательно** — без TLS куки сессии перехватываются. Используйте Caddy/Certbot
- [ ] **Бэкапы БД** — настройте `pg_dump` в cron (раздел 6.6)
- [ ] **Logs** — `docker compose logs -f app` для мониторинга; для prod настройте log rotation
- [ ] **Rate limiting** — для production добавьте `next-rate-limit` или Nginx limit_req на `/api/auth/callback/credentials`
- [ ] **HTTPS-only cookies** — NextAuth v4 ставит Secure flag автоматически при `NEXTAUTH_URL=https://...`
- [ ] **CORS** — если API используется с других доменов, настройте CORS в middleware
- [ ] **Регулярные обновления** — `npm audit`, обновляйте Next.js и NextAuth

### Управление пользователями

- ADMIN может: создавать/блокировать/удалять пользователей, менять роли, сбрасывать пароли
- Защита от самоудаления: нельзя удалить/заблокировать самого себя
- Защита от потери админа: нельзя понизить последнего активного ADMIN
- Все действия логируются в `AuditLog` (entity, action, entityId, timestamp)

---

## 9. Устранение проблем

### Prisma: "Database connection error"

```bash
# Проверьте connection string
psql "$DATABASE_URL" -c "SELECT 1"

# Для Supabase — проверьте, что IP не в blocklist
# Settings → Database → Network restrictions
```

### NextAuth: "JWT_SESSION_ERROR"

Если видите ошибку `token.X is not a function` — это конфликт имён полей в JWT callback. Используйте bracket-access notation:

```ts
// ПЛОХО (может конфликтовать):
token.id = user.id

// ХОРОШО:
token['userId'] = user.id
```

См. `src/lib/auth.ts` — там уже используется правильный синтаксис.

### Next.js 16: "middleware is deprecated"

Next.js 16 переименовал `middleware.ts` в `proxy.ts`. Если видите предупреждение, просто переименуйте файл:

```bash
mv src/middleware.ts src/proxy.ts
```

Логика остаётся той же.

### Prisma: "P1003: Database does not exist"

```bash
# Создайте БД вручную (для Supabase это делается через UI)
createdb -h localhost -U shtat shtat_fot

# Или через psql:
psql -h localhost -U postgres -c "CREATE DATABASE shtat_fot OWNER shtat;"
```

### Ошибка "Cannot find module 'bcryptjs'"

```bash
npm install bcryptjs @types/bcryptjs
# Если нативные сборки не работают на alpine — используйте bcryptjs (pure JS)
```

### "useSession returns null" после логина

- Проверьте, что `<Providers>` оборачивает приложение в `layout.tsx`
- Проверьте, что `NEXTAUTH_URL` совпадает с реальным URL (с портом)
- Проверьте, что `NEXTAUTH_SECRET` задан

### Docker: "port is already allocated"

```bash
# Измените WEB_PORT в .env на другой (например 8081)
# Или остановите конфликтующий сервис:
docker ps | grep :80
```

---

## Что дальше

После миграции вы можете:

1. **Импорт ШР 2025 из БД**: адаптируйте `seed-data-2025.ts` — функция `seedData2025()` уже возвращает массив узлов. Создайте эндпоинт `/api/seed/2025` который вызывает `prisma.orgNode.createMany()` с этим массивом
2. **Глобальный поиск**: добавьте `/api/search?q=...` который ищет по `OrgNode.name` ILIKE
3. **История изменений**: расширьте `AuditLog`, чтобы показывать дифф изменений
4. **Уведомления о конфликтных правках**: WebSocket-сервис через Socket.io для real-time оповещений «другой пользователь редактирует...»

Обратитесь к `PROJECT_CONTEXT.md` из вашего оригинального проекта — там описаны все компоненты, которые нужно адаптировать по паттернам из раздела 5.
