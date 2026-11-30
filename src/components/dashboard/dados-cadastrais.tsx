"use client";

import { useState } from "react";
import { Download, ExternalLink, Loader2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCnpj } from "@/lib/cnpj";
import { PORTAIS_FEDERAIS } from "@/lib/domain/portais";
import { downloadPdf } from "@/lib/download";
import { gerarCartaoCnpj } from "@/lib/pdf/cartao-cnpj";
import { enderecoCompleto } from "@/lib/pdf/common";
import type { Empresa } from "@/lib/types";
import { formatBRL, formatDateBR } from "@/lib/utils";

export function DadosCadastrais({ empresa: e, consultadoEm }: { empresa: Empresa; consultadoEm: string }) {
  const [gerando, setGerando] = useState(false);
  const campos: [string, React.ReactNode][] = [
    ["CNPJ", <span key="c" className="font-mono">{formatCnpj(e.cnpj)}</span>],
    ["Razão social", e.razaoSocial],
    ["Nome fantasia", e.nomeFantasia ?? "—"],
    ["Natureza jurídica", e.naturezaJuridica],
    ["Porte", e.porte ?? "—"],
    ["Capital social", formatBRL(e.capitalSocial)],
    ["Abertura", formatDateBR(e.dataAbertura)],
    ["Situação", `${e.situacaoCadastral} desde ${formatDateBR(e.dataSituacaoCadastral)}${e.motivoSituacao ? ` (${e.motivoSituacao})` : ""}`],
    ["Endereço", enderecoCompleto(e)],
    ["Contato", [e.telefone, e.email].filter(Boolean).join(" • ") || "—"],
    ["Simples / MEI", `${e.optanteSimples == null ? "n/d" : e.optanteSimples ? "Optante" : "Não optante"}${e.optanteMei ? " • MEI" : ""}`],
    ["Inscrição estadual", e.inscricoesEstaduais.length ? e.inscricoesEstaduais.map((i) => `${i.numero} (${i.uf}${i.ativa ? "" : " — inativa"})`).join(", ") : "Não localizada via API"],
  ];

  return (
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Dados cadastrais (RFB)</CardTitle>
          <CardDescription>Fonte: {e.fonte} • consultado em {new Date(consultadoEm).toLocaleString("pt-BR")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {campos.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{k}</dt>
                <dd className="text-sm break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={async () => {
                setGerando(true);
                try {
                  downloadPdf(await gerarCartaoCnpj(e, consultadoEm), `Cartao_CNPJ_espelho_${e.cnpj}.pdf`);
                } finally {
                  setGerando(false);
                }
              }}
              disabled={gerando}
            >
              {gerando ? <Loader2 className="animate-spin" /> : <Download />} Espelho do Cartão CNPJ (PDF)
            </Button>
            <Button variant="outline" asChild>
              <a href={PORTAIS_FEDERAIS.cartaoCnpj(e.cnpj)} target="_blank" rel="noreferrer"><ExternalLink /> Comprovante oficial (RFB)</a>
            </Button>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Atividades econômicas (CNAE)</h3>
            <p className="text-sm"><Badge variant="default" className="mr-2">Principal</Badge>{e.cnaePrincipal.codigo} — {e.cnaePrincipal.descricao}</p>
            {e.cnaesSecundarios.length > 0 && (
              <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-2 text-xs text-muted-foreground">
                {e.cnaesSecundarios.map((c) => (
                  <li key={c.codigo}><span className="font-mono text-foreground">{c.codigo}</span> — {c.descricao}</li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">Dica: o CNAE deve ser compatível com o objeto licitado — verifique antes de participar.</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="size-5 text-primary" /> Quadro de Sócios e Administradores</CardTitle>
          <CardDescription>{e.qsa.length} registro(s). Os administradores assinam proposta, declarações e contrato.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {e.qsa.length === 0 && <p className="text-sm text-muted-foreground">QSA não informado (comum em EI/MEI).</p>}
          {e.qsa.map((s) => (
            <div key={s.nome + s.qualificacao} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{s.nome}</p>
                {s.administrador && <Badge variant="success">Administra</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                {s.qualificacao}
                {s.cpfCnpjMascarado && ` • ${s.cpfCnpjMascarado}`}
                {s.dataEntrada && ` • desde ${formatDateBR(s.dataEntrada)}`}
                {s.faixaEtaria && ` • ${s.faixaEtaria}`}
              </p>
              {s.representanteLegal && <p className="text-xs">Representante legal: {s.representanteLegal}</p>}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
