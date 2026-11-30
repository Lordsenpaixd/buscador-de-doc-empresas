import { CheckCircle2, ExternalLink, Loader2, OctagonAlert, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ModoObtencao } from "@/lib/domain/documentos";
import type { StatusDocumento } from "@/lib/types";

const CONFIG: Record<StatusDocumento, { label: string; variant: "success" | "warning" | "danger" | "muted"; Icon: typeof CheckCircle2 }> = {
  REGULAR: { label: "Regular", variant: "success", Icon: CheckCircle2 },
  PENDENTE: { label: "Pendente", variant: "warning", Icon: TriangleAlert },
  IRREGULAR: { label: "Irregular", variant: "danger", Icon: OctagonAlert },
  INDISPONIVEL: { label: "Indisponível via API", variant: "muted", Icon: ExternalLink },
};

export function StatusBadge({ status, loading }: { status: StatusDocumento; loading?: boolean }) {
  if (loading)
    return (
      <Badge variant="muted">
        <Loader2 className="animate-spin" /> Consultando
      </Badge>
    );
  const c = CONFIG[status];
  return (
    <Badge variant={c.variant}>
      <c.Icon /> {c.label}
    </Badge>
  );
}

const MODO: Record<ModoObtencao, { label: string; className: string }> = {
  API: { label: "API", className: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-900" },
  LINK: { label: "Link", className: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-900" },
  UPLOAD: { label: "Upload", className: "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800" },
  GERADO: { label: "Gerado", className: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-900" },
  CALCULO: { label: "Cálculo", className: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-900" },
};

export function ModoChip({ modo, comercial }: { modo: ModoObtencao; comercial?: boolean }) {
  const m = comercial && modo === "LINK" ? { ...MODO.LINK, label: "Link / API*" } : MODO[modo];
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide ${m.className}`}
      title={comercial ? "Automático quando houver chave InfoSimples/Serpro configurada" : undefined}
    >
      {m.label}
    </span>
  );
}

export function StatusDot({ status }: { status: StatusDocumento }) {
  const color = { REGULAR: "bg-emerald-500", PENDENTE: "bg-amber-500", IRREGULAR: "bg-red-500", INDISPONIVEL: "bg-slate-400" }[status];
  return <span className={`inline-block size-2 rounded-full ${color}`} />;
}
