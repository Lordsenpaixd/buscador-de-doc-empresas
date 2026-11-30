import { NextResponse } from "next/server";
import { isValidCnpj, sanitizeCnpj } from "@/lib/cnpj";
import { ipDaRequisicao, rateLimit } from "@/lib/rate-limit";
import { CnpjNaoEncontradoError } from "@/lib/services/cnpj";

export function parseCnpjParam(raw: string): { cnpj: string } | { error: NextResponse } {
  const cnpj = sanitizeCnpj(decodeURIComponent(raw));
  if (!isValidCnpj(cnpj)) {
    return { error: NextResponse.json({ error: "CNPJ inválido. Verifique os dígitos informados." }, { status: 400 }) };
  }
  return { cnpj };
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof CnpjNaoEncontradoError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  console.error("[api]", err);
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Erro inesperado ao consultar as bases públicas." },
    { status: 502 },
  );
}

/** Cache HTTP no navegador/CDN em cima do cache de servidor. */
export const cacheHeaders = (seconds: number) => ({
  "Cache-Control": `private, max-age=${seconds}, stale-while-revalidate=${seconds * 2}`,
});

/** Retorna uma resposta 429 se o IP excedeu o limite da rota; senão, null. */
export async function verificarLimite(req: Request, rota: string, limite: number): Promise<NextResponse | null> {
  const r = await rateLimit(`${rota}:${ipDaRequisicao(req)}`, limite);
  if (r.ok) return null;
  return NextResponse.json(
    { error: `Muitas consultas em sequência. Aguarde ${r.resetEmSeg}s e tente novamente.` },
    { status: 429, headers: { "Retry-After": String(r.resetEmSeg), "X-RateLimit-Limit": String(r.limite) } },
  );
}
