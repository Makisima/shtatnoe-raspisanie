#!/bin/sh
# docker-entrypoint.sh — применяется до старта Next.js
set -e

# Применяем схему к PostgreSQL (idempotent: создаёт таблицы если их нет)
echo "▶ Applying Prisma schema to database..."
npx prisma db push --accept-data-loss

# Если БД пустая — выполняем посев
USER_COUNT=$(node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.user.count().then(c => { console.log(c); p.\$disconnect(); }).catch(e => { console.log(0); process.exit(0); });
" 2>/dev/null || echo "0")

if [ "$USER_COUNT" = "0" ]; then
  echo "▶ Database empty — seeding initial admin + demo data..."
  npx prisma db seed || node -e "
    const { PrismaClient } = require('@prisma/client');
    const bcrypt = require('bcryptjs');
    const p = new PrismaClient();
    (async () => {
      const h = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'admin123', 10);
      await p.user.create({ data: { email: process.env.SEED_ADMIN_EMAIL || 'sale@intercross.pro', name: 'Администратор', role: 'ADMIN', passwordHash: h } });
      console.log('✓ admin created');
      await p.\$disconnect();
    })();
  "
else
  echo "▶ Database has $USER_COUNT users, skipping seed."
fi

echo "▶ Starting Next.js..."
exec "$@"
