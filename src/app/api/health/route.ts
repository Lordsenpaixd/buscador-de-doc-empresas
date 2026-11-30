import { NextResponse } from "next/server";
import { provedoresConfigurados } from "@/lib/services/certidoes";
import { isPortalTransparenciaConfigurado } from "@/lib/services/sancoes/transparencia";

export const dynamic = "force-dynamic";

/** GET /api/health — usado pelo health check do Render/Docker e para diagnóstico. */
export function GET() {
  return NextResponse.json({
    status: "ok",
    versao: process.env.npm_package_version ?? "0.1.0",
    cache: process.env.REDIS_URL ? "redis" : "memoria",
    integracoes: {
      portalTransparencia: isPortalTransparenciaConfigurado(),
      certidoes: provedoresConfigurados(),
    },
    horario: new Date().toISOString(),
  });
}
