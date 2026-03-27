/** @type {import('next').NextConfig} */
const nextConfig = {
  // Avoid bundling pdf-parse through webpack; its index.js has a dev-only path that
  // reads test fixtures when `module.parent` is falsy.
  serverExternalPackages: ['pdf-parse'],
};

export default nextConfig;
