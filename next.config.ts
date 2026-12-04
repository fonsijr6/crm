import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    serverActions: {
      // Las fotos se reducen en el móvil antes de subirlas (~300 KB), pero dejamos
      // margen para las que no se pueden reducir. Vercel admite hasta 4,5 MB por petición.
      bodySizeLimit: "4.5mb",
    },
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
