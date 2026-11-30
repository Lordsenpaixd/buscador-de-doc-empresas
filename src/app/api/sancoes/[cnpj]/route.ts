import { NextResponse } from "next/server";
import { cacheHeaders, errorResponse, parseCnpjParam } from "@/lib/api-helpers";
import { consultarSancoes } from "@/lib/services/sancoes";

/** GET /api/sancoes/:cnpj — CEIS, CNEP (CGU), TCU inidôneos, CNJ improbidade, CADIN. */
export async function GET(_req: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const parsed = parseCnpjParam((await ctx.params).cnpj);
  if ("error" in parsed) return parsed.error;
  try {
    const r = await consultarSancoes(parsed.cnpj);
    return NextResponse.json(r, { headers: cacheHeaders(120) });
  } catch (err) {
    return errorResponse(err);
  }
}
