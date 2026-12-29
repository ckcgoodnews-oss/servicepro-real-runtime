import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isPagesBuild = process.env.NEXT_OUTPUT === 'export';
const appRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: isPagesBuild ? 'export' : 'standalone',
  outputFileTracingRoot: appRoot,
  // Refresh static asset URLs on release, including long-lived browser caches.
  ...(isPagesBuild ? {deploymentId:process.env.CF_VERSION_METADATA_ID || process.env.CF_PAGES_COMMIT_SHA || process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || 'reviews-2026-12'} : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: isPagesBuild,
  images: { unoptimized: isPagesBuild }
};

export default nextConfig;
