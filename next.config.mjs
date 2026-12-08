/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Vercel serverless request bodies are capped at ~4.5 MB; direct-to-storage uploads come in a later module.
    serverActions: { bodySizeLimit: '4mb' },
  },
};

export default nextConfig;
