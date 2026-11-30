import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { CnpjSearchForm } from "@/components/busca/cnpj-search-form";
import { EmpresaDashboard } from "@/components/dashboard/empresa-dashboard";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatCnpj, isValidCnpj, sanitizeCnpj } from "@/lib/cnpj";
import { consultarEmpresa, CnpjNaoEncontradoError } from "@/lib/services/cnpj";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/empresa/[cnpj]">): Promise<Metadata> {
  const { cnpj } = await params;
  return { title: `CNPJ ${formatCnpj(cnpj)}` };
}

function ErroConsulta({ titulo, mensagem, cnpj }: { titulo: string; mensagem: string; cnpj: string }) {
  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-16">
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>{titulo}</AlertTitle>
        <AlertDescription>{mensagem}</AlertDescription>
      </Alert>
      <CnpjSearchForm defaultValue={cnpj} />
      <Button variant="ghost" asChild>
        <Link href="/"><ArrowLeft /> Voltar ao início</Link>
      </Button>
    </div>
  );
}

export default async function EmpresaPage({ params }: PageProps<"/empresa/[cnpj]">) {
  const cnpj = sanitizeCnpj(decodeURIComponent((await params).cnpj));
  if (!isValidCnpj(cnpj)) {
    return <ErroConsulta cnpj={cnpj} titulo="CNPJ inválido" mensagem="Os dígitos verificadores não conferem. Revise o número informado." />;
  }

  try {
    const { data: empresa, fetchedAt } = await consultarEmpresa(cnpj);
    return <EmpresaDashboard empresa={empresa} consultadoEm={fetchedAt} />;
  } catch (err) {
    if (err instanceof CnpjNaoEncontradoError) {
      return <ErroConsulta cnpj={cnpj} titulo="CNPJ não encontrado" mensagem={err.message} />;
    }
    return (
      <ErroConsulta
        cnpj={cnpj}
        titulo="Bases públicas indisponíveis"
        mensagem={(err as Error).message || "Falha ao consultar BrasilAPI/ReceitaWS. Tente novamente em instantes."}
      />
    );
  }
}
