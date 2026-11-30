import { formatCnpj } from "@/lib/cnpj";
import type { Empresa } from "@/lib/types";

export interface Representante {
  nome: string;
  cpf: string;
  cargo: string;
  rg?: string;
}

export function formatCpf(cpf: string): string {
  const d = (cpf ?? "").replace(/\D/g, "");
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatCep(cep: string): string {
  const d = (cep ?? "").replace(/\D/g, "");
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : cep;
}

export function enderecoCompleto(e: Empresa): string {
  const a = e.endereco;
  return [
    `${a.logradouro}, ${a.numero}`,
    a.complemento,
    a.bairro,
    `${a.municipio}/${a.uf}`,
    `CEP ${formatCep(a.cep)}`,
  ].filter(Boolean).join(", ");
}

/** Qualificação padrão usada no preâmbulo de declarações e ofícios. */
export function qualificacao(e: Empresa, r: Representante): string {
  const rg = r.rg ? `, RG nº ${r.rg}` : "";
  return (
    `A empresa ${e.razaoSocial.toUpperCase()}, inscrita no CNPJ sob o nº ${formatCnpj(e.cnpj)}, ` +
    `com sede na ${enderecoCompleto(e)}, neste ato representada por seu(sua) ${r.cargo || "representante legal"}, ` +
    `${r.nome || "_______________________"}, portador(a) do CPF nº ${r.cpf ? formatCpf(r.cpf) : "___.___.___-__"}${rg},`
  );
}

export function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
}
