import type { NextConfig } from "next";

/**
 * Dois modos de build:
 *  - padrão (`npm run build`): app com servidor (API Routes + cache + chaves secretas).
 *  - Docker (`BUILD_STANDALONE=true npm run build`): servidor standalone em .next/standalone.
 *  - GitHub Pages (`npm run build:pages`): export estático em /out, sem servidor.
 *    Os arquivos `route.ts` (API Routes) ficam de fora via `pageExtensions`,
 *    e o navegador consulta as APIs públicas diretamente (src/lib/client-api.ts).
 */
const isPages = process.env.GITHUB_PAGES === "true";
/** Docker: gera .next/standalone (servidor Node mínimo, sem node_modules completo). */
const isStandalone = process.env.BUILD_STANDALONE === "true";
const basePath = isPages ? (process.env.PAGES_BASE_PATH ?? "/buscador-de-doc-empresas") : "";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // ioredis só é usado no servidor e apenas quando REDIS_URL está definido.
  serverExternalPackages: ["ioredis"],
  ...(isStandalone && !isPages && { output: "standalone" as const }),
  ...(!isPages && {
    async headers() {
      return [
        {
          source: "/:path*",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ],
        },
      ];
    },
  }),
  ...(isPages && {
    output: "export",
    basePath,
    trailingSlash: true,
    images: { unoptimized: true },
    pageExtensions: ["tsx"],
  }),
  env: {
    NEXT_PUBLIC_STATIC_EXPORT: isPages ? "1" : "",
    // Opcional no build do Pages: URL da instância com servidor (ex.: https://doclicita.onrender.com)
    NEXT_PUBLIC_API_URL: isPages ? (process.env.NEXT_PUBLIC_API_URL ?? "") : "",
  },
};

export default nextConfig;
