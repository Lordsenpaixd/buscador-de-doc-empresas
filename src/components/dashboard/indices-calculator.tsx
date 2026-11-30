"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator, Info, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { calcularIndices, type DadosBalanco, type ResultadoIndices } from "@/lib/domain/indices";
import { gravarPreferencia, lerPreferencia } from "@/lib/storage/uploads";
import { formatBRL, parseBRL } from "@/lib/utils";

type Campo = keyof DadosBalanco;

const CAMPOS: { id: Campo; label: string; sigla: string; ajuda: string }[] = [
  { id: "ativoCirculante", label: "Ativo Circulante", sigla: "AC", ajuda: "Caixa, bancos, aplicações, clientes, estoques…" },
  { id: "realizavelLongoPrazo", label: "Realizável a Longo Prazo", sigla: "RLP", ajuda: "Parte do Ativo Não Circulante" },
  { id: "ativoTotal", label: "Ativo Total", sigla: "AT", ajuda: "Circulante + Não Circulante" },
  { id: "passivoCirculante", label: "Passivo Circulante", sigla: "PC", ajuda: "Obrigações em até 12 meses" },
  { id: "passivoNaoCirculante", label: "Passivo Não Circulante", sigla: "PNC", ajuda: "Exigível a longo prazo" },
  { id: "patrimonioLiquido", label: "Patrimônio Líquido", sigla: "PL", ajuda: "Capital + reservas ± lucros/prejuízos" },
];

type Exercicio = { ano: string } & Record<Campo, string>;

interface Estado {
  exercicios: [Exercicio, Exercicio];
  valorEstimado: string;
  minimo: string;
}

const vazio = (ano: number): Exercicio => ({
  ano: String(ano),
  ativoCirculante: "", realizavelLongoPrazo: "", ativoTotal: "",
  passivoCirculante: "", passivoNaoCirculante: "", patrimonioLiquido: "",
});

function toDados(e: Exercicio): DadosBalanco | null {
  const preenchido = CAMPOS.filter((c) => c.id !== "realizavelLongoPrazo" && c.id !== "passivoNaoCirculante").every((c) => e[c.id].trim() !== "");
  if (!preenchido) return null;
  return Object.fromEntries(CAMPOS.map((c) => [c.id, parseBRL(e[c.id])])) as unknown as DadosBalanco;
}

export function IndicesCalculator({ cnpj, onResult }: { cnpj: string; onResult: (r: ResultadoIndices | null) => void }) {
  const anoBase = new Date().getFullYear() - 1;
  const inicial: Estado = { exercicios: [vazio(anoBase), vazio(anoBase - 1)], valorEstimado: "", minimo: "1,00" };
  const [estado, setEstado] = useState<Estado>(inicial);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    setEstado(lerPreferencia(cnpj, "balanco", inicial));
    setCarregado(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cnpj]);

  useEffect(() => {
    if (carregado) gravarPreferencia(cnpj, "balanco", estado);
  }, [cnpj, estado, carregado]);

  const resultados = useMemo(
    () =>
      estado.exercicios.map((ex) => {
        const d = toDados(ex);
        return d
          ? calcularIndices(d, { minimo: parseBRL(estado.minimo) || 1, valorEstimado: parseBRL(estado.valorEstimado) || null })
          : null;
      }),
    [estado],
  );

  // O exercício mais recente é o que vale para a habilitação.
  useEffect(() => onResult(resultados[0]), [resultados, onResult]);

  const setCampo = (idx: 0 | 1, campo: keyof Exercicio, valor: string) =>
    setEstado((s) => {
      const ex = [...s.exercicios] as Estado["exercicios"];
      ex[idx] = { ...ex[idx], [campo]: valor };
      return { ...s, exercicios: ex };
    });

  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Calculator className="size-5 text-primary" /> Dados do Balanço Patrimonial</CardTitle>
          <CardDescription>Valores em R$ conforme o Balanço dos 2 últimos exercícios sociais (Art. 69, I). Aceita “1.234.567,89”.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="valorEstimado">Valor estimado da contratação (opcional)</Label>
              <Input id="valorEstimado" inputMode="decimal" placeholder="R$ 0,00" value={estado.valorEstimado} onChange={(e) => setEstado((s) => ({ ...s, valorEstimado: e.target.value }))} />
              <p className="text-[11px] text-muted-foreground">Usado para o PL mínimo de 10% (Art. 69, §4º).</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="minimo">Índice mínimo exigido no edital</Label>
              <Input id="minimo" inputMode="decimal" value={estado.minimo} onChange={(e) => setEstado((s) => ({ ...s, minimo: e.target.value }))} />
              <p className="text-[11px] text-muted-foreground">Usualmente “maior ou igual a 1,00”.</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Conta</th>
                  {[0, 1].map((i) => (
                    <th key={i} className="pb-2 pl-2 font-medium">
                      <span className="flex items-center gap-1">
                        Exercício
                        <Input
                          aria-label={`Ano do exercício ${i + 1}`}
                          className="h-7 w-20 px-2 text-xs"
                          value={estado.exercicios[i].ano}
                          onChange={(e) => setCampo(i as 0 | 1, "ano", e.target.value)}
                        />
                        {i === 0 && <Badge variant="secondary" className="text-[10px]">atual</Badge>}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CAMPOS.map((c) => (
                  <tr key={c.id} className="border-t">
                    <td className="py-2 pr-2">
                      <span className="font-medium">{c.label}</span> <span className="text-xs text-muted-foreground">({c.sigla})</span>
                      <span className="block text-[11px] text-muted-foreground">{c.ajuda}</span>
                    </td>
                    {[0, 1].map((i) => (
                      <td key={i} className="py-2 pl-2">
                        <Input
                          inputMode="decimal"
                          placeholder="0,00"
                          aria-label={`${c.label} ${estado.exercicios[i].ano}`}
                          value={estado.exercicios[i][c.id]}
                          onChange={(e) => setCampo(i as 0 | 1, c.id, e.target.value)}
                          className="text-right font-mono"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {resultados.map((r, i) => (
          <ResultadoCard key={i} ano={estado.exercicios[i].ano} resultado={r} principal={i === 0} />
        ))}
        <Alert variant="info">
          <Info />
          <AlertTitle>Fórmulas (IN SEGES/MP nº 3/2018)</AlertTitle>
          <AlertDescription>
            <p>LG = (AC + RLP) ÷ (PC + PNC) • LC = AC ÷ PC • SG = AT ÷ (PC + PNC)</p>
            <p>O edital deve justificar os índices exigidos e vedar índices não usuais (Art. 69, §5º).</p>
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}

function ResultadoCard({ ano, resultado, principal }: { ano: string; resultado: ResultadoIndices | null; principal: boolean }) {
  return (
    <Card className={principal ? "border-primary/40" : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          Exercício {ano}
          {resultado?.habilitado === true && <Badge variant="success">Atende</Badge>}
          {resultado?.habilitado === false && <Badge variant="danger">Não atende</Badge>}
          {!resultado && <Badge variant="muted">Aguardando dados</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {(resultado?.indices ?? [
            { id: "LG", nome: "Liquidez Geral", valor: null, atende: null },
            { id: "LC", nome: "Liquidez Corrente", valor: null, atende: null },
            { id: "SG", nome: "Solvência Geral", valor: null, atende: null },
          ]).map((i) => (
            <div
              key={i.id}
              className={`rounded-lg border p-3 text-center ${
                i.atende === true ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950" : i.atende === false ? "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950" : "bg-muted/40"
              }`}
            >
              <p className="text-[11px] font-medium text-muted-foreground">{i.nome}</p>
              <p className="font-mono text-2xl font-bold">
                {i.valor == null ? (resultado && i.atende ? "∞" : "—") : i.valor.toFixed(2).replace(".", ",")}
              </p>
            </div>
          ))}
        </div>
        {resultado && (
          <p className="text-xs text-muted-foreground">
            Patrimônio Líquido: <span className="font-medium text-foreground">{formatBRL(resultado.patrimonioLiquido.apresentado)}</span>
            {resultado.patrimonioLiquido.exigido != null && (
              <>
                {" "}• mínimo (10%): {formatBRL(resultado.patrimonioLiquido.exigido)}{" "}
                <Badge variant={resultado.patrimonioLiquido.atende ? "success" : "danger"} className="ml-1">
                  {resultado.patrimonioLiquido.atende ? "atende" : "não atende"}
                </Badge>
              </>
            )}
          </p>
        )}
        {resultado?.alertas.map((a) => (
          <p key={a} className="flex gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> {a}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}
