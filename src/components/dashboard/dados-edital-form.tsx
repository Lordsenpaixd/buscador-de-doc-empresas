"use client";

import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Representante } from "@/lib/pdf/common";
import type { Empresa } from "@/lib/types";

export interface DadosEdital {
  representante: Representante;
  orgao: string;
  referencia: string;
  local: string;
  opcoes: { empregaAprendiz: boolean; menosDe100Empregados: boolean };
}

export function dadosEditalIniciais(e: Empresa): DadosEdital {
  const adm = e.qsa.find((s) => s.administrador) ?? e.qsa[0];
  return {
    representante: { nome: adm?.nome ?? "", cpf: "", cargo: adm?.qualificacao ?? "Representante Legal", rg: "" },
    orgao: "",
    referencia: "",
    local: `${e.endereco.municipio}/${e.endereco.uf}`,
    opcoes: { empregaAprendiz: false, menosDe100Empregados: false },
  };
}

/** Formulário compartilhado (representante + órgão + referência) usado por declarações e ofícios. */
export function DadosEditalForm({
  empresa,
  value,
  onChange,
  labelReferencia = "Referência (modalidade, nº do edital e processo)",
  placeholderReferencia = "Pregão Eletrônico nº 90012/2026 — Processo nº 23000.000123/2026-00",
}: {
  empresa: Empresa;
  value: DadosEdital;
  onChange: (v: DadosEdital) => void;
  labelReferencia?: string;
  placeholderReferencia?: string;
}) {
  const set = <K extends keyof DadosEdital>(k: K, v: DadosEdital[K]) => onChange({ ...value, [k]: v });
  const setRep = <K extends keyof Representante>(k: K, v: string) => onChange({ ...value, representante: { ...value.representante, [k]: v } });

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {empresa.qsa.length > 0 && (
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="qsa">Preencher representante a partir do QSA</Label>
          <NativeSelect
            id="qsa"
            value=""
            onChange={(e) => {
              const s = empresa.qsa[Number(e.target.value)];
              if (s) onChange({ ...value, representante: { ...value.representante, nome: s.nome, cargo: s.qualificacao } });
            }}
          >
            <option value="">Selecione um sócio/administrador…</option>
            {empresa.qsa.map((s, i) => (
              <option key={i} value={i}>
                {s.nome} — {s.qualificacao}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="rep-nome">Nome do representante legal</Label>
        <Input id="rep-nome" value={value.representante.nome} onChange={(e) => setRep("nome", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rep-cargo">Cargo / qualificação</Label>
        <Input id="rep-cargo" value={value.representante.cargo} onChange={(e) => setRep("cargo", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rep-cpf">CPF <span className="text-[11px] font-normal text-muted-foreground">(a RFB divulga mascarado)</span></Label>
        <Input id="rep-cpf" inputMode="numeric" placeholder="000.000.000-00" value={value.representante.cpf} onChange={(e) => setRep("cpf", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rep-rg">RG (opcional)</Label>
        <Input id="rep-rg" value={value.representante.rg ?? ""} onChange={(e) => setRep("rg", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="local">Local (cidade/UF)</Label>
        <Input id="local" value={value.local} onChange={(e) => set("local", e.target.value)} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="orgao">Órgão / entidade destinatária</Label>
        <Input id="orgao" placeholder="Ex.: Prefeitura Municipal de …  /  Universidade Federal de …" value={value.orgao} onChange={(e) => set("orgao", e.target.value)} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="referencia">{labelReferencia}</Label>
        <Input id="referencia" placeholder={placeholderReferencia} value={value.referencia} onChange={(e) => set("referencia", e.target.value)} />
      </div>
    </div>
  );
}
