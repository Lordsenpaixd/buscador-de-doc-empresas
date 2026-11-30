import { NextResponse } from "next/server";
import { cacheHeaders, errorResponse, parseCnpjParam, verificarLimite } from "@/lib/api-helpers";
import { LIMITES } from "@/lib/rate-limit";
import { consultarCertidoes, provedoresConfigurados } from "@/lib/services/certidoes";
import { consultarEmpresa } from "@/lib/services/cnpj";

/**
 * GET /api/certidoes/:cnpj — CND Federal, CND Estadual, CRF FGTS e CNDT.
 * Usa provedores comerciais (Serpro/InfoSimples) se configurados; senão,
 * devolve links oficiais parametrizados pela UF da sede.
 */
export const maxDuration = 60;

export async function GET(req: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const parsed = parseCnpjParam((await ctx.params).cnpj);
  if ("error" in parsed) return parsed.error;
  const bloqueado = await verificarLimite(req, "certidoes", LIMITES.certidoes);
  if (bloqueado) return bloqueado;
  try {
    const { data: empresa } = await consultarEmpresa(parsed.cnpj);
    const r = await consultarCertidoes(empresa);
    return NextResponse.json({ ...r, provedores: provedoresConfigurados() }, { headers: cacheHeaders(60) });
  } catch (err) {
    return errorResponse(err);
  }
}
