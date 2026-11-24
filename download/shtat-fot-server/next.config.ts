// next.config.ts — должен содержать output: 'standalone' для Docker-деплоя
// Это минимальная версия. В вашем существующем next.config.ts просто добавьте поле output.

import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  // Разрешаем dev origins для превью (если нужно)
  // allowedDevOrigins: ['https://preview-*.space-z.ai'],
  // experimental: {
  //   serverActions: { bodySizeLimit: '25mb' },
  // },
}

export default nextConfig
