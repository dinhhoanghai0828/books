import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

// Khi chay dev (cong 3000) chuyen /api/v1 sang backend. Len server thi nginx dieu huong nen khong can
export default function nextConfig(phase) {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return {};
  return {
    async rewrites() {
      return [{ source: '/api/v1/:path*', destination: 'http://localhost:8080/api/v1/:path*' }];
    },
  };
}
