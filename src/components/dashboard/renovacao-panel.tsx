"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Download, Loader2, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ItemChecklist } from "@/lib/domain/checklist";
import { ROTEIRO_RENOVACAO } from "@/lib/domain/documentos";
import { downloadPdf } from "@/lib/download";
import { gerarOficio, type TipoOficio } from "@/lib/pdf/oficio";
import { gravarPreferencia, lerPreferencia } from "@/lib/storage/uploads";
import type { Empresa } from "@/lib/types";
import { diffDays, formatDateBR, todayISO } from "@/lib/utils";
import { DadosEditalForm, type DadosEdital } from "./dados-edital-form";
import { StatusBadge } from "./status-badge";

interface DadosInstrumento {
  tipo: TipoOficio;
  numeroOficio: string;
  numeroInstrumento: string;
  objeto: string;
  destinatario: string;
  vigenciaAtualFim: string;
  mesesProrrogacao: string;
  ressalvarReajuste: boolean;
  marcados: Record<string, boolean>;
}

const INICIAL: DadosInstrumento = {
  tipo: "PRORROGACAO_ARP",
  numeroOficio: "001",
  numeroInstrumento: "",
  objeto: "",
  destinatario: "",
  vigenciaAtualFim: "",
  mesesProrrogacao: "12",
  ressalvarReajuste: true,
  marcados: {},
};

interface Props {
  empresa: Empresa;
  dados: DadosEdital;
  onDadosChange: (d: DadosEdital) => void;
  checklist: ItemChecklist[];
  onGerado: () => void;
}

export function RenovacaoPanel({ empresa, dados, onDadosChange, checklist, onGerado }: Props) {
  const [inst, setInst] = useState<DadosInstrumento>(INICIAL);
  const [carregado, setCarregado] = useState(false);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    setInst(lerPreferencia(empresa.cnpj, "renovacao", INICIAL));
    setCarregado(true);
  }, [empresa.cnpj]);
  useEffect(() => {
    if (carregado) gravarPreferencia(empresa.cnpj, "renovacao", inst);
  }, [inst, carregado, empresa.cnpj]);

  const set = <K extends keyof DadosInstrumento>(k: K, v: DadosInstrumento[K]) => setInst((s) => ({ ...s, [k]: v }));
  const roteiro = ROTEIRO_RENOVACAO[inst.tipo === "ADITIVO" ? "ADITIVO" : "PRORROGACAO_ARP"];
  const diasParaFim = inst.vigenciaAtualFim ? diffDays(todayISO(), inst.vigenciaAtualFim) : null;
  const habilitacao = checklist.filter((i) => i.doc.grupo === "B" || i.doc.grupo === "E");

  async function gerar() {
    setGerando(true);
    try {
      const bytes = await gerarOficio({
        tipo: inst.tipo,
        empresa,
        representante: dados.representante,
        numeroOficio: inst.numeroOficio,
        orgao: dados.orgao || "________________________",
        destinatario: inst.destinatario,
        numeroInstrumento: inst.numeroInstrumento || "____/____",
        processo: dados.referencia || "procedimento licitatório nº ____/____",
        objeto: inst.objeto || "________________________",
        vigenciaAtualFim: inst.vigenciaAtualFim || undefined,
        mesesProrrogacao: Number(inst.mesesProrrogacao) || 12,
        ressalvarReajuste: inst.ressalvarReajuste,
        local: dados.local,
      });
      downloadPdf(bytes, `Oficio_${inst.tipo}_${empresa.cnpj}.pdf`);
      onGerado();
    } catch (err) {
      alert(`Falha ao gerar ofício: ${(err as Error).message}`);
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><RefreshCw className="size-5 text-primary" /> Ofício de manifestação de interesse</CardTitle>
          <CardDescription>Gerado em PDF com os dados da empresa. Arts. 84 (ARP) e 107 (contratos contínuos).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tipo">Tipo de documento</Label>
              <NativeSelect id="tipo" value={inst.tipo} onChange={(e) => set("tipo", e.target.value as TipoOficio)}>
                <option value="PRORROGACAO_ARP">Prorrogação de Ata de Registro de Preços (Art. 84)</option>
                <option value="ADITIVO">Prorrogação de Contrato — Termo Aditivo (Art. 107)</option>
                <option value="ACEITE_ARP">Aceite / assinatura de Ata de Registro de Preços</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="numInst">Nº da {inst.tipo === "ADITIVO" ? "Contrato" : "Ata"}</Label>
              <Input id="numInst" placeholder="012/2025" value={inst.numeroInstrumento} onChange={(e) => set("numeroInstrumento", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="numOf">Nº do ofício</Label>
              <Input id="numOf" value={inst.numeroOficio} onChange={(e) => set("numeroOficio", e.target.value)} />
            </div>
            {inst.tipo !== "ACEITE_ARP" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="vig">Fim da vigência atual</Label>
                  <Input id="vig" type="date" value={inst.vigenciaAtualFim} onChange={(e) => set("vigenciaAtualFim", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="meses">Prorrogar por (meses)</Label>
                  <Input id="meses" inputMode="numeric" value={inst.mesesProrrogacao} onChange={(e) => set("mesesProrrogacao", e.target.value)} />
                </div>
              </>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="objeto">Objeto</Label>
              <Textarea id="objeto" placeholder="registro de preços para eventual aquisição de …" value={inst.objeto} onChange={(e) => set("objeto", e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="dest">A/C (opcional)</Label>
              <Input id="dest" placeholder="Gestor(a) do contrato / Setor de Compras" value={inst.destinatario} onChange={(e) => set("destinatario", e.target.value)} />
            </div>
            {inst.tipo === "ADITIVO" && (
              <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input type="checkbox" className="mt-0.5" checked={inst.ressalvarReajuste} onChange={(e) => set("ressalvarReajuste", e.target.checked)} />
                Ressalvar direito a reajuste/repactuação (evita preclusão ao assinar o aditivo)
              </label>
            )}
          </div>

          <div className="border-t pt-4">
            <DadosEditalForm
              empresa={empresa}
              value={dados}
              onChange={onDadosChange}
              labelReferencia="Processo de origem (licitação)"
              placeholderReferencia="Pregão Eletrônico nº 90012/2025"
            />
          </div>

          <Button size="lg" className="w-full" onClick={gerar} disabled={gerando}>
            {gerando ? <Loader2 className="animate-spin" /> : <Download />} Gerar ofício em PDF
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {diasParaFim != null && inst.tipo !== "ACEITE_ARP" && (
          <Alert variant={diasParaFim < 0 ? "destructive" : diasParaFim <= 60 ? "warning" : "info"}>
            <CalendarClock />
            <AlertTitle>
              {diasParaFim < 0 ? `Vigência encerrada há ${-diasParaFim} dia(s)` : `${diasParaFim} dia(s) para o fim da vigência`}
            </AlertTitle>
            <AlertDescription>
              <p>
                Término em {formatDateBR(inst.vigenciaAtualFim)}.{" "}
                {diasParaFim < 0
                  ? "Instrumento extinto não pode ser prorrogado — será necessária nova contratação."
                  : "Protocole a manifestação com antecedência: a prorrogação deve ser formalizada ANTES do término."}
              </p>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{roteiro.titulo}</CardTitle>
            <CardDescription>{roteiro.fundamento} — roteiro de conferência</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {roteiro.itens.map((t, i) => {
              const k = `${inst.tipo}-${i}`;
              return (
                <label key={k} className="flex items-start gap-2.5 rounded-md p-1.5 text-sm hover:bg-muted/50">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={!!inst.marcados[k]}
                    onChange={(e) => set("marcados", { ...inst.marcados, [k]: e.target.checked })}
                  />
                  <span className={inst.marcados[k] ? "text-muted-foreground line-through" : undefined}>{t}</span>
                </label>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Manutenção das condições de habilitação</CardTitle>
            <CardDescription>Art. 92, XVI e Art. 91, §4º — situação atual</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {habilitacao.map((i) => (
              <div key={i.doc.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate" title={i.doc.nome}>{i.doc.nome}</span>
                <StatusBadge status={i.status} loading={i.carregando} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
