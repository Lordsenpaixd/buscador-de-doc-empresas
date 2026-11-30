import { NextResponse } from "next/server";
import { cacheHeaders, errorResponse, parseCnpjParam } from "@/lib/api-helpers";
import { consultarEmpresa } from "@/lib/services/cnpj";

/** GET /api/cnpj/:cnpj — dados cadastrais + QSA + IE (BrasilAPI → ReceitaWS, enriquecido via CNPJ.ws). */
export async function GET(_req: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const parsed = parseCnpjParam((await ctx.params).cnpj);
  if ("error" in parsed) return parsed.error;
  try {
    const r = await consultarEmpresa(parsed.cnpj);
    return NextResponse.json(r, { headers: cacheHeaders(300) });
  } catch (err) {
    return errorResponse(err);
  }
}
