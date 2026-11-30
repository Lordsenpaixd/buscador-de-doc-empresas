import { NextResponse } from "next/server";
import { cacheHeaders, errorResponse, parseCnpjParam } from "@/lib/api-helpers";
import { consultarCertidoes, provedoresConfigurados } from "@/lib/services/certidoes";
import { consultarEmpresa } from "@/lib/services/cnpj";

/**
 * GET /api/certidoes/:cnpj — CND Federal, CND Estadual, CRF FGTS e CNDT.
 * Usa provedores comerciais (Serpro/InfoSimples) se configurados; senão,
 * devolve links oficiais parametrizados pela UF da sede.
 */
export const maxDuration = 120;

export async function GET(_req: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const parsed = parseCnpjParam((await ctx.params).cnpj);
  if ("error" in parsed) return parsed.error;
  try {
    const { data: empresa } = await consultarEmpresa(parsed.cnpj);
    const r = await consultarCertidoes(empresa);
    return NextResponse.json({ ...r, provedores: provedoresConfigurados() }, { headers: cacheHeaders(60) });
  } catch (err) {
    return errorResponse(err);
  }
}
