// Дополнение типов NextAuth — добавляем role в Session.user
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
