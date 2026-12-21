import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@seatly/shared'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'images.pexels.com' },
      { protocol: 'https', hostname: 'api.qrserver.com' },
      { protocol: 'https', hostname: '*.ufs.sh' },
      { protocol: 'https', hostname: '*.ufs.io' },
    ],
  },
}

export default nextConfig
