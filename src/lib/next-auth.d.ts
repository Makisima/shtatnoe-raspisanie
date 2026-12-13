// Дополнение типов NextAuth — ВАЖНО: import "next-auth" делает файл модулем,
// что превращает declare module в AUGMENTATION (не замену).
// Без import TypeScript затирает все экспорты next-auth.
import "next-auth"

declare module 'next-auth' {
  interface Session {
    user: {
      id?: string
      email: string
      name?: string | null
      role?: 'ADMIN' | 'EDITOR' | 'VIEWER'
    }
  }

  interface User {
    id: string
    email: string
    name?: string | null
    role: string
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userId?: string
    role?: string
  }
}
