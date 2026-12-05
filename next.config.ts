import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
} as NextConfig

export default nextConfig
