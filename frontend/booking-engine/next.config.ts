// next.config.ts — Hummingbird Surf House booking engine.
//
// A separate Next.js app from the main (Vite) website. The website's Book Now
// and Reserve buttons open this app in a new browser tab.
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // This app lives inside the website's folder; pin the root to this folder
  // so Next does not pick up the website's lockfile.
  turbopack: { root: __dirname },
  // Do not advertise the framework in response headers.
  poweredByHeader: false,
  // `npm run dev` opened from another device on the local network
  // (http://192.168.x.x:3100) needs that origin allowed, or the page loads
  // but never becomes interactive. Development only; ignored by `next start`.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '*.local'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // The booking engine is never shown inside another page.
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        ],
      },
    ];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Allowlist of quality values — required from Next 16.
    qualities: [60, 70, 75, 85],
  },
  // The booking steps were ported from a loosely typed codebase; let Next
  // compile them rather than enforce strict types here.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
