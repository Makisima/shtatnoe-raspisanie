# Dockerfile для Next.js 16 standalone build
# Используется multi-stage build: финальный образ ~150MB

# ─── Stage 1: deps ───
FROM node:20-alpine AS deps
WORKDIR /app

# Копируем package-файлы
COPY package.json package-lock.json* bun.lock* ./
COPY prisma ./prisma

# Устанавливаем зависимости (с prisma client)
RUN npm ci --include=dev || npm install

# Генерируем prisma client
RUN npx prisma generate

# ─── Stage 2: builder ───
FROM node:20-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Env для build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXTAUTH_URL="https://shtat.intercross.example.ru"
ENV NEXTAUTH_SECRET="placeholder-replaced-at-runtime"

# Build Next.js (standalone output)
RUN npm run build

# ─── Stage 3: runner ───
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Создаём непривилегированного пользователя
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Копируем standalone-сборку
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Копируем prisma для migrations при старте
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# docker-entrypoint для применения миграций
COPY --chown=nextjs:nodejs docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/auth/csrf >/dev/null 2>&1 || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]
