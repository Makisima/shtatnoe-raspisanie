import { withAuth } from 'next-auth/middleware'

// Защищаем только /api/org, /api/variants, /api/tax-settings, /api/users,
// /api/seed, /api/interactions
// Публичные: /, /api/auth/*, статика
export default withAuth({
  pages: { signIn: '/' },
  callbacks: {
    authorized: ({ token, req }) => {
      const path = req.nextUrl.pathname
      // Публичные роуты
      if (path === '/' || path.startsWith('/api/auth')) return true
      // Защищённые API — нужен токен
      if (
        path.startsWith('/api/org') ||
        path.startsWith('/api/variants') ||
        path.startsWith('/api/tax-settings') ||
        path.startsWith('/api/users') ||
        path.startsWith('/api/seed') ||
        path.startsWith('/api/interactions')
      ) {
        return !!token
      }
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
    '/api/interactions/:path*',
  ],
}
