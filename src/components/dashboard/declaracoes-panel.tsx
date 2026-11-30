"use client";

import { useState } from "react";
import { Download, Eye, FileStack, Loader2, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadPdf } from "@/lib/download";
import { slug } from "@/lib/pdf/common";
import {
  DECLARACOES_IDS,
  gerarDeclaracao,
  gerarDeclaracoesUnificadas,
  MODELOS,
  type DadosDeclaracao,
  type DeclaracaoId,
} from "@/lib/pdf/declaracoes";
import type { Empresa } from "@/lib/types";
import { DadosEditalForm, type DadosEdital } from "./dados-edital-form";

interface Props {
  empresa: Empresa;
  dados: DadosEdital;
  onDadosChange: (d: DadosEdital) => void;
  gerados: Set<string>;
  onGerado: (ids: string[]) => void;
}

export function toDadosDeclaracao(empresa: Empresa, d: DadosEdital): DadosDeclaracao {
  return { empresa, representante: d.representante, orgao: d.orgao, referencia: d.referencia, local: d.local, opcoes: d.opcoes };
}

export function DeclaracoesPanel({ empresa, dados, onDadosChange, gerados, onGerado }: Props) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const incompleto = !dados.representante.nome || !dados.representante.cpf;

  async function run(key: string, fn: () => Promise<void>) {
    setOcupado(key);
    try {
      await fn();
    } catch (err) {
      alert(`Falha ao gerar PDF: ${(err as Error).message}`);
    } finally {
      setOcupado(null);
    }
  }

  const baixar = (id: DeclaracaoId) =>
    run(id, async () => {
      const bytes = await gerarDeclaracao(id, toDadosDeclaracao(empresa, dados));
      downloadPdf(bytes, `${slug(MODELOS[id].titulo).slice(0, 50)}_${empresa.cnpj}.pdf`);
      onGerado([id]);
    });

  const visualizar = (id: DeclaracaoId) =>
    run(`ver-${id}`, async () => {
      const bytes = await gerarDeclaracao(id, toDadosDeclaracao(empresa, dados));
      window.open(URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" })), "_blank");
    });

  const baixarTodas = () =>
    run("todas", async () => {
      const bytes = await gerarDeclaracoesUnificadas(toDadosDeclaracao(empresa, dados));
      downloadPdf(bytes, `Declaracoes_Lei_14133_${empresa.cnpj}.pdf`);
      onGerado(DECLARACOES_IDS);
    });

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ScrollText className="size-5 text-primary" /> Dados para as declarações</CardTitle>
          <CardDescription>Empresa, CNPJ e endereço já vêm preenchidos pela consulta à Receita Federal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <DadosEditalForm empresa={empresa} value={dados} onChange={onDadosChange} />
          <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={dados.opcoes.empregaAprendiz}
                onChange={(e) => onDadosChange({ ...dados, opcoes: { ...dados.opcoes, empregaAprendiz: e.target.checked } })}
              />
              Emprega menor a partir de 14 anos na condição de aprendiz (ressalva na declaração do menor)
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={dados.opcoes.menosDe100Empregados}
                onChange={(e) => onDadosChange({ ...dados, opcoes: { ...dados.opcoes, menosDe100Empregados: e.target.checked } })}
              />
              Possui menos de 100 empregados (não sujeita à cota do art. 93 da Lei nº 8.213/1991)
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Declarações obrigatórias (Lei nº 14.133/2021)</CardTitle>
          <CardDescription>
            Revise a redação exigida no edital. {incompleto && <span className="text-amber-700 dark:text-amber-300">Informe nome e CPF do representante para evitar campos em branco.</span>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {DECLARACOES_IDS.map((id, n) => (
            <div key={id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-snug">
                  {n + 1}. {MODELOS[id].titulo.charAt(0) + MODELOS[id].titulo.slice(1).toLowerCase()}
                </p>
                <p className="text-xs text-muted-foreground">
                  {MODELOS[id].fundamento}
                  {gerados.has(id) && <span className="ml-2 font-medium text-emerald-600">✓ gerada</span>}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => visualizar(id)} disabled={!!ocupado}>
                  {ocupado === `ver-${id}` ? <Loader2 className="animate-spin" /> : <Eye />} Ver
                </Button>
                <Button variant="outline" size="sm" onClick={() => baixar(id)} disabled={!!ocupado}>
                  {ocupado === id ? <Loader2 className="animate-spin" /> : <Download />} PDF
                </Button>
              </div>
            </div>
          ))}
          <Button className="w-full" size="lg" onClick={baixarTodas} disabled={!!ocupado}>
            {ocupado === "todas" ? <Loader2 className="animate-spin" /> : <FileStack />} Baixar todas em um único PDF
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
