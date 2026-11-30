"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import { CnpjSearchForm } from "@/components/busca/cnpj-search-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConsultaError, obterEmpresa } from "@/lib/client-api";
import { formatCnpj, isValidCnpj, sanitizeCnpj } from "@/lib/cnpj";
import type { Empresa } from "@/lib/types";
import { EmpresaDashboard } from "./empresa-dashboard";

type Estado =
  | { tipo: "carregando" }
  | { tipo: "erro"; titulo: string; mensagem: string }
  | { tipo: "ok"; empresa: Empresa; consultadoEm: string };

export function EmpresaSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Consultando a Receita Federal (BrasilAPI)…
      </div>
      <div className="h-36 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export function EmpresaLoader() {
  const cnpj = sanitizeCnpj(useSearchParams().get("cnpj") ?? "");
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });

  useEffect(() => {
    if (!isValidCnpj(cnpj)) {
      setEstado({ tipo: "erro", titulo: "CNPJ inválido", mensagem: "Os dígitos verificadores não conferem. Revise o número informado." });
      return;
    }
    let ativo = true;
    setEstado({ tipo: "carregando" });
    document.title = `CNPJ ${formatCnpj(cnpj)} · DocLicita`;
    obterEmpresa(cnpj)
      .then((r) => ativo && setEstado({ tipo: "ok", empresa: r.data, consultadoEm: r.fetchedAt }))
      .catch((err: ConsultaError) =>
        ativo &&
        setEstado({
          tipo: "erro",
          titulo: err.naoEncontrado ? "CNPJ não encontrado" : "Bases públicas indisponíveis",
          mensagem: err.message || "Falha ao consultar BrasilAPI/ReceitaWS. Tente novamente em instantes.",
        }),
      );
    return () => {
      ativo = false;
    };
  }, [cnpj]);

  if (estado.tipo === "carregando") return <EmpresaSkeleton />;
  if (estado.tipo === "ok") return <EmpresaDashboard key={cnpj} empresa={estado.empresa} consultadoEm={estado.consultadoEm} />;

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-16">
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>{estado.titulo}</AlertTitle>
        <AlertDescription>{estado.mensagem}</AlertDescription>
      </Alert>
      <CnpjSearchForm key={cnpj} defaultValue={cnpj} />
      <Button variant="ghost" asChild>
        <Link href="/"><ArrowLeft /> Voltar ao início</Link>
      </Button>
    </div>
  );
}
