import { Building2, FileArchive, Gavel, Link2, ShieldCheck, Upload } from "lucide-react";
import { CnpjSearchForm } from "@/components/busca/cnpj-search-form";

const RECURSOS = [
  { icon: Building2, titulo: "Cadastro automático", texto: "Razão social, CNAEs, endereço, capital social, QSA e inscrição estadual direto da base da RFB." },
  { icon: ShieldCheck, titulo: "Sanções em tempo real", texto: "CEIS, CNEP, TCU (inidôneos) e CNJ (improbidade) consultados automaticamente." },
  { icon: Link2, titulo: "Links de emissão parametrizados", texto: "CND Federal, FGTS, CNDT, SEFAZ e TJ da UF da sede — sem procurar portal por portal." },
  { icon: Upload, titulo: "Controle de validade", texto: "Anexe contrato social, balanços e atestados com alertas de vencimento." },
  { icon: Gavel, titulo: "Declarações e ofícios", texto: "Declarações do Art. 63 e ofícios de prorrogação (Arts. 84 e 107) em PDF, preenchidos." },
  { icon: FileArchive, titulo: "Dossiê em 1 clique", texto: "ZIP organizado por pastas conforme os Arts. 66 a 69 e 91 da Lei 14.133/2021." },
];

export default function HomePage() {
  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-gradient-to-b from-primary/10 via-primary/5 to-transparent" />
      <section className="mx-auto max-w-3xl px-4 pt-16 pb-10 text-center sm:pt-24">
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-600" /> Habilitação • Contratos • Atas de Registro de Preços
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">
          Toda a documentação de habilitação a partir do <span className="text-primary">CNPJ</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-muted-foreground sm:text-lg">
          Checklist automático de habilitação jurídica, fiscal, trabalhista, econômico-financeira e técnica, com consultas de
          sanções e dossiê pronto para licitações, aditivos e prorrogações de ARP.
        </p>
        <div className="mx-auto mt-8 max-w-xl">
          <CnpjSearchForm autoFocus />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-20 sm:grid-cols-2 lg:grid-cols-3">
        {RECURSOS.map((r) => (
          <div key={r.titulo} className="rounded-xl border bg-card p-5 shadow-sm">
            <r.icon className="size-5 text-primary" />
            <h3 className="mt-3 font-semibold">{r.titulo}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{r.texto}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
