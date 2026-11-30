import { NextResponse } from "next/server";
import { cacheHeaders, errorResponse, parseCnpjParam, verificarLimite } from "@/lib/api-helpers";
import { LIMITES } from "@/lib/rate-limit";
import { consultarEmpresa } from "@/lib/services/cnpj";

/** GET /api/cnpj/:cnpj — dados cadastrais + QSA + IE (BrasilAPI → ReceitaWS, enriquecido via CNPJ.ws). */
export async function GET(req: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const parsed = parseCnpjParam((await ctx.params).cnpj);
  if ("error" in parsed) return parsed.error;
  const bloqueado = await verificarLimite(req, "cnpj", LIMITES.cnpj);
  if (bloqueado) return bloqueado;
  try {
    const r = await consultarEmpresa(parsed.cnpj);
    return NextResponse.json(r, { headers: cacheHeaders(300) });
  } catch (err) {
    return errorResponse(err);
  }
}
