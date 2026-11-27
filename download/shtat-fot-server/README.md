# shtat-fot-server

Серверная часть для проекта «Штатное расписание + ФОТ» АО «Интеркросс».

Содержит:
- **Prisma schema** для PostgreSQL (Supabase или Docker) — `prisma/schema.prisma`
- **NextAuth v4** конфигурацию с Credentials provider, bcrypt, JWT-стратегией — `src/lib/auth.ts`
- **API-роуты** для всех операций: org tree, nodes CRUD, variants, tax-settings, users, seed, bootstrap — `src/app/api/`
- **TanStack Query хуки** (замена Zustand persist) — `src/lib/api-hooks.ts`
- **UI-компоненты** для аутентификации и админки — `src/components/auth/`, `src/components/admin/`
- **Middleware** для защиты `/api/*` — `src/middleware.ts`
- **Docker** конфигурацию для деплоя на VPS — `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `docker-entrypoint.sh`
- **Пошаговую инструкцию** по интеграции в существующий проект — `MIGRATION.md`

## Структура

```
shtat-fot-server/
├── prisma/
│   ├── schema.prisma              # PostgreSQL схема с enums
│   └── seed.ts                    # Стandalone seed (создаёт первого админа)
├── src/
│   ├── app/api/
│   │   ├── auth/[...nextauth]/    # NextAuth handler
│   │   ├── bootstrap/             # Первичная инициализация БД (если пусто)
│   │   ├── org/
│   │   │   ├── tree/              # GET — полное дерево + налоги
│   │   │   └── nodes/[id]/        # POST (create), GET/PUT/DELETE [id]
│   │   ├── variants/[id]/         # GET/POST (список + создать), PUT/DELETE [id]
│   │   ├── tax-settings/          # GET/PUT
│   │   ├── users/[id]/            # GET/POST (admin), PUT/DELETE [id]
│   │   └── seed/                  # POST — посев demo-данных
│   ├── components/
│   │   ├── auth/                  # login-form, user-menu, role-guard
│   │   ├── org/                   # org-tree-view, node-editor (референс)
│   │   ├── admin/                 # users-manager (админка)
│   │   └── providers.tsx          # Session + QueryClient провайдеры
│   ├── lib/
│   │   ├── auth.ts                # NextAuth config
│   │   ├── db.ts                  # Prisma client
│   │   ├── permissions.ts         # role checks (isAdmin, canEdit, canView)
│   │   ├── types.ts               # доменные типы
│   │   ├── next-auth.d.ts         # type augmentation
│   │   ├── api-hooks.ts           # TanStack Query хуки
│   │   └── server/
│   │       ├── org-utils.ts       # buildTree, getTaxParams
│   │       └── audit.ts           # logAction helper
│   └── middleware.ts              # защита /api/*
├── Dockerfile                     # multi-stage build (~150MB)
├── docker-compose.yml             # db + app + nginx
├── docker-entrypoint.sh           # apply schema + seed on startup
├── nginx.conf                     # reverse proxy config
├── next.config.ts                 # фрагмент с output: 'standalone'
├── package.fragment.json          # поля для package.json
├── .env.example                   # шаблон env
├── MIGRATION.md                   # ⭐ пошаговая инструкция интеграции
└── README.md                      # этот файл
```

## Роли

| Роль | Права |
|---|---|
| **ADMIN** | Всё + управление пользователями |
| **EDITOR** | Редактирование ШР, ФОТ, вариантов |
| **VIEWER** | Только просмотр |

## Демо-доступ

После первого посева:
- Email: `sale@interkross.pro`
- Пароль: `admin123`
- **Смените пароль сразу после первого входа!**

## С чего начать

1. Откройте `MIGRATION.md` — там пошаговая инструкция (30 минут на интеграцию)
2. Скопируйте файлы в существующий проект
3. Настройте `.env` (Supabase connection string или локальный PostgreSQL через Docker)
4. `npx prisma db push && npm run db:seed`
5. `npm run dev`

## Деплой

Для production-деплоя на VPS через Docker:

```bash
# На VPS:
git clone <your-repo> /opt/shtat
cd /opt/shtat
cp .env.example .env && nano .env  # заполнить секреты
docker compose build
docker compose up -d
```

Подробности в `MIGRATION.md`, раздел 6.

## Лицензия

Внутреннее использование АО «Интеркросс».
