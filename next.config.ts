import type { NextConfig } from "next";

/**
 * Dois modos de build:
 *  - padrão (`npm run build`): app com servidor (API Routes + cache + chaves secretas).
 *  - GitHub Pages (`npm run build:pages`): export estático em /out, sem servidor.
 *    Os arquivos `route.ts` (API Routes) ficam de fora via `pageExtensions`,
 *    e o navegador consulta as APIs públicas diretamente (src/lib/client-api.ts).
 */
const isPages = process.env.GITHUB_PAGES === "true";
const basePath = isPages ? (process.env.PAGES_BASE_PATH ?? "/buscador-de-doc-empresas") : "";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // ioredis só é usado no servidor e apenas quando REDIS_URL está definido.
  serverExternalPackages: ["ioredis"],
  ...(isPages && {
    output: "export",
    basePath,
    trailingSlash: true,
    images: { unoptimized: true },
    pageExtensions: ["tsx"],
  }),
  env: {
    NEXT_PUBLIC_STATIC_EXPORT: isPages ? "1" : "",
  },
};

export default nextConfig;
