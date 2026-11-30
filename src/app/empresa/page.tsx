import { Suspense } from "react";
import { EmpresaLoader, EmpresaSkeleton } from "@/components/dashboard/empresa-loader";

/**
 * /empresa?cnpj=00000000000000
 * Usa query string (e não /empresa/[cnpj]) para funcionar também no build
 * estático do GitHub Pages, onde não há como pré-gerar uma página por CNPJ.
 */
export default function EmpresaPage() {
  return (
    <Suspense fallback={<EmpresaSkeleton />}>
      <EmpresaLoader />
    </Suspense>
  );
}
