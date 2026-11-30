import { NextResponse, type NextRequest } from "next/server";

/**
 * CORS para /api/* — permite que o front-end estático (GitHub Pages) use esta
 * API hospedada (Vercel/Render/Docker) e, assim, as consultas com chaves
 * secretas (Portal da Transparência, InfoSimples, Serpro) sem expô-las.
 *
 * ALLOWED_ORIGINS: lista separada por vírgula. Padrão: o GitHub Pages do projeto.
 * Requisições same-origin não são afetadas.
 */
const ORIGENS = (process.env.ALLOWED_ORIGINS ?? "https://lordsenpaixd.github.io")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin || !(ORIGENS.includes("*") || ORIGENS.includes(origin))) return {};
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes("*") ? "*" : origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function proxy(request: NextRequest) {
  const headers = corsHeaders(request.headers.get("origin"));
  if (request.method === "OPTIONS") return new NextResponse(null, { status: 204, headers });
  const res = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
