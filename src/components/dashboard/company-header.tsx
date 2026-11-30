"use client";

import { Building2, CalendarDays, FileArchive, Loader2, MapPin, RefreshCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatCnpj } from "@/lib/cnpj";
import type { resumoChecklist } from "@/lib/domain/checklist";
import type { Empresa } from "@/lib/types";
import { formatDateBR } from "@/lib/utils";

interface Props {
  empresa: Empresa;
  consultadoEm: string;
  resumo: ReturnType<typeof resumoChecklist>;
  onDossie: () => void;
  gerandoDossie: boolean;
  onRecarregar: () => void;
}

export function CompanyHeader({ empresa: e, consultadoEm, resumo, onDossie, gerandoDossie, onRecarregar }: Props) {
  const ativa = e.situacaoCadastral.toUpperCase() === "ATIVA";
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden py-0">
        <div className="h-1.5 bg-gradient-to-r from-primary via-sky-500 to-emerald-500" />
        <CardContent className="flex flex-col gap-5 py-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={ativa ? "success" : "danger"}>{e.situacaoCadastral}</Badge>
              <Badge variant="outline">{e.matriz ? "Matriz" : "Filial"}</Badge>
              {e.porte && <Badge variant="secondary">{e.porte}</Badge>}
              {e.optanteSimples && <Badge variant="secondary">Simples Nacional</Badge>}
              {e.optanteMei && <Badge variant="secondary">MEI</Badge>}
            </div>
            <h1 className="text-xl font-bold leading-tight tracking-tight sm:text-2xl">{e.razaoSocial}</h1>
            {e.nomeFantasia && <p className="text-sm text-muted-foreground">{e.nomeFantasia}</p>}
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5 font-mono text-foreground">
                <Building2 className="size-4" /> {formatCnpj(e.cnpj)}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="size-4" /> {e.endereco.municipio}/{e.endereco.uf}
              </span>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4" /> Aberta em {formatDateBR(e.dataAbertura)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              CNAE {e.cnaePrincipal.codigo} — {e.cnaePrincipal.descricao}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col lg:items-stretch">
            <Button size="lg" onClick={onDossie} disabled={gerandoDossie}>
              {gerandoDossie ? <Loader2 className="animate-spin" /> : <FileArchive />}
              {gerandoDossie ? "Gerando dossiê…" : "Gerar Dossiê Completo (.ZIP)"}
            </Button>
            <Button variant="outline" onClick={onRecarregar}>
              <RefreshCcw /> Atualizar consultas
            </Button>
            <p className="text-center text-[11px] text-muted-foreground">
              Fonte: {e.fonte} • {new Date(consultadoEm).toLocaleString("pt-BR")}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Card className="col-span-2 gap-2 py-4 md:col-span-1">
          <CardContent className="space-y-2 px-4">
            <p className="text-xs font-medium text-muted-foreground">Prontidão</p>
            <p className="text-2xl font-bold">{resumo.percentual}%</p>
            <Progress value={resumo.percentual} indicatorClassName={resumo.irregulares ? "bg-red-500" : "bg-emerald-500"} />
          </CardContent>
        </Card>
        {[
          { label: "Regulares", value: resumo.regulares, cls: "text-emerald-600" },
          { label: "Pendentes", value: resumo.pendentes, cls: "text-amber-600" },
          { label: "Irregulares", value: resumo.irregulares, cls: "text-red-600" },
          { label: "Via link oficial", value: resumo.indisponiveis, cls: "text-slate-500" },
        ].map((k) => (
          <Card key={k.label} className="gap-1 py-4">
            <CardContent className="px-4">
              <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
              <p className={`text-2xl font-bold ${k.cls}`}>{k.value}</p>
              <p className="text-[11px] text-muted-foreground">de {resumo.total} itens</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
