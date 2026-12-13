import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'

export const authOptions: NextAuthOptions = {
  // Используем JWT-стратегию — не требует adapter/БД-сессий, идеально для VPS + Docker
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 дней
  },
  providers: [
    CredentialsProvider({
      name: 'email-password',
      credentials: {
        email:    { label: 'Email',    type: 'email'    },
        password: { label: 'Пароль',   type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const user = await db.user.findUnique({
          where: { email: credentials.email.toLowerCase() },
        })
        if (!user || !user.isActive) return null

        const ok = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!ok) return null

        return {
          id:    user.id,
          email: user.email,
          name:  user.name ?? undefined,
          role:  user.role,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }: { token: any; user: any }) {
      if (user) {
        // Кастомные поля — используем строковые ключи во избежание коллизий
        // со встроенными полями NextAuth JWT (name/email/picture/sub/...)
        token['userId'] = (user as any).id
        token['role']   = (user as any).role
      }
      return token
    },
    async session({ session, token }: { session: any; token: any }) {
      // Передаём userId и role из JWT в session.user
      if (session.user) {
        const u = session.user as Record<string, unknown>
        u['id']   = token['userId'] as string
        u['role'] = token['role'] as string
      }
      return session
    },
  },
  pages: {
    // Не используем встроенную страницу — рисуем свою в основной layout
    signIn: '/',
  },
  secret: process.env.NEXTAUTH_SECRET,
}
