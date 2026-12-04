import { withAuth } from 'next-auth/middleware'

// Защита API-роутов — требуют авторизованный JWT-токен.
// Публичные: / (главная), /api/auth/* (NextAuth), /api/bootstrap (первичная инициализация).
//
// Next.js 16 переименовал middleware → proxy, но middleware.ts всё ещё работает
// (с предупреждением о deprecated). Можно переименовать в proxy.ts если хотите.
//
// Логика авторизации на уровне API-роутов (canView, canEdit, isAdmin) — в src/lib/permissions.ts.
// Здесь только проверка наличия токена. Проверка ролей — в самих роутах.
export default withAuth({
  pages: { signIn: '/' },
  callbacks: {
    authorized: ({ token, req }) => {
      const path = req.nextUrl.pathname

      // Публичные роуты — без авторизации
      if (path === '/' || path.startsWith('/api/auth') || path.startsWith('/api/bootstrap')) {
        return true
      }

      // Защищённые API — нужен токен
      if (
        path.startsWith('/api/org') ||
        path.startsWith('/api/variants') ||
        path.startsWith('/api/tax-settings') ||
        path.startsWith('/api/users') ||
        path.startsWith('/api/seed')
      ) {
        return !!token
      }

      // Всё остальное — публично
      return true
    },
  },
})

export const config = {
  matcher: [
    '/api/org/:path*',
    '/api/variants/:path*',
    '/api/tax-settings/:path*',
    '/api/users/:path*',
    '/api/seed/:path*',
  ],
}
