"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Calculator, ClipboardCheck, RefreshCw, ScrollText, ShieldAlert, TriangleAlert } from "lucide-react";
import { registrarRecente } from "@/components/busca/cnpj-search-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { NativeSelect } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { montarChecklist, resumoChecklist } from "@/lib/domain/checklist";
import type { Finalidade } from "@/lib/domain/documentos";
import type { ResultadoIndices } from "@/lib/domain/indices";
import { API_REMOTA, MODO_ESTATICO, obterCertidoes, obterSancoes } from "@/lib/client-api";
import { downloadBlob } from "@/lib/download";
import { gravarPreferencia, lerPreferencia, listarUploads, removerUpload, type DocumentoUpload } from "@/lib/storage/uploads";
import type { Empresa, ResultadoConsulta } from "@/lib/types";
import { ChecklistPanel } from "./checklist-panel";
import { CompanyHeader } from "./company-header";
import { DadosCadastrais } from "./dados-cadastrais";
import { dadosEditalIniciais, type DadosEdital } from "./dados-edital-form";
import { DeclaracoesPanel, toDadosDeclaracao } from "./declaracoes-panel";
import { IndicesCalculator } from "./indices-calculator";
import { RenovacaoPanel } from "./renovacao-panel";

interface Props {
  empresa: Empresa;
  consultadoEm: string;
}

const FINALIDADES: { id: Finalidade; label: string }[] = [
  { id: "LICITACAO", label: "Participação em licitação" },
  { id: "ADITIVO", label: "Renovação de contrato (Termo Aditivo — Art. 107)" },
  { id: "PRORROGACAO_ARP", label: "Prorrogação de Ata de Registro de Preços (Art. 84)" },
];

export function EmpresaDashboard({ empresa, consultadoEm }: Props) {
  const cnpj = empresa.cnpj;
  const [tab, setTab] = useState("checklist");
  const [finalidade, setFinalidade] = useState<Finalidade>("LICITACAO");
  const [sancoes, setSancoes] = useState<ResultadoConsulta[] | null>(null);
  const [certidoes, setCertidoes] = useState<ResultadoConsulta[] | null>(null);
  const [provedores, setProvedores] = useState<string[]>([]);
  const [erros, setErros] = useState<string[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [uploads, setUploads] = useState<DocumentoUpload[]>([]);
  const [gerados, setGerados] = useState<Set<string>>(new Set());
  const [indices, setIndices] = useState<ResultadoIndices | null>(null);
  const [dadosEdital, setDadosEdital] = useState<DadosEdital>(() => dadosEditalIniciais(empresa));
  const [gerandoDossie, setGerandoDossie] = useState(false);
  const [prefsCarregadas, setPrefsCarregadas] = useState(false);

  // ── Consultas às APIs (paralelas e independentes) ──
  const consultar = useCallback(async (forcar = false) => {
    setCarregando(true);
    setErros([]);
    const [s, c] = await Promise.allSettled([obterSancoes(cnpj, forcar), obterCertidoes(empresa)]);
    if (s.status === "fulfilled") setSancoes(s.value.data);
    if (c.status === "fulfilled") {
      setCertidoes(c.value.data);
      setProvedores(c.value.provedores ?? []);
    }
    setErros(
      [s, c].flatMap((r, i) => (r.status === "rejected" ? [`${i === 0 ? "Sanções" : "Certidões"}: ${(r.reason as Error).message}`] : [])),
    );
    setCarregando(false);
  }, [cnpj, empresa]);

  useEffect(() => {
    consultar();
    registrarRecente({ cnpj, nome: empresa.nomeFantasia ?? empresa.razaoSocial });
    listarUploads(cnpj).then(setUploads).catch(() => setUploads([]));
    setFinalidade(lerPreferencia(cnpj, "finalidade", { v: "LICITACAO" as Finalidade }).v);
    setGerados(new Set(lerPreferencia(cnpj, "gerados", { ids: [] as string[] }).ids));
    setDadosEdital(lerPreferencia(cnpj, "edital", dadosEditalIniciais(empresa)));
    setPrefsCarregadas(true);
  }, [cnpj, consultar, empresa]);

  useEffect(() => {
    if (!prefsCarregadas) return;
    gravarPreferencia(cnpj, "finalidade", { v: finalidade });
    gravarPreferencia(cnpj, "gerados", { ids: [...gerados] });
    gravarPreferencia(cnpj, "edital", dadosEdital);
  }, [cnpj, finalidade, gerados, dadosEdital, prefsCarregadas]);

  const consultas = useMemo(
    () => Object.fromEntries([...(sancoes ?? []), ...(certidoes ?? [])].map((r) => [r.documentoId, r])),
    [sancoes, certidoes],
  );

  const checklist = useMemo(
    () =>
      montarChecklist({
        empresa,
        consultas,
        consultasCarregando: carregando,
        uploads,
        gerados,
        indices,
        finalidade,
      }),
    [empresa, consultas, carregando, uploads, gerados, indices, finalidade],
  );
  const resumo = useMemo(() => resumoChecklist(checklist), [checklist]);

  const marcarGerados = useCallback((ids: string[]) => setGerados((g) => new Set([...g, ...ids])), []);

  async function gerarDossie() {
    setGerandoDossie(true);
    try {
      const { gerarDossieZip, nomeDossie } = await import("@/lib/dossie"); // jszip só é carregado quando necessário
      const temRepresentante = Boolean(dadosEdital.representante.nome);
      const blob = await gerarDossieZip({
        empresa,
        consultadoEm,
        checklist,
        uploads,
        indices,
        declaracoes: temRepresentante ? toDadosDeclaracao(empresa, dadosEdital) : null,
      });
      downloadBlob(blob, nomeDossie(empresa));
      if (temRepresentante) marcarGerados(checklist.filter((i) => i.doc.id.startsWith("decl_")).map((i) => i.doc.id));
    } catch (err) {
      alert(`Falha ao gerar o dossiê: ${(err as Error).message}`);
    } finally {
      setGerandoDossie(false);
    }
  }

  const irregularesSancao = checklist.filter((i) => i.doc.grupo === "E" && i.status === "IRREGULAR");

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <CompanyHeader
        empresa={empresa}
        consultadoEm={consultadoEm}
        resumo={resumo}
        onDossie={gerarDossie}
        gerandoDossie={gerandoDossie}
        onRecarregar={() => consultar(true)}
      />

      {empresa.situacaoCadastral.toUpperCase() !== "ATIVA" && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>Situação cadastral {empresa.situacaoCadastral}</AlertTitle>
          <AlertDescription>Empresas com CNPJ não ativo não podem ser habilitadas nem ter contratos/atas prorrogados.</AlertDescription>
        </Alert>
      )}
      {irregularesSancao.length > 0 && (
        <Alert variant="destructive">
          <ShieldAlert />
          <AlertTitle>Registro(s) impeditivo(s) em cadastros de sanções</AlertTitle>
          <AlertDescription>
            {irregularesSancao.map((i) => (
              <p key={i.doc.id}>
                <strong>{i.doc.nome.split(" — ")[0]}:</strong> {i.detalhe}
              </p>
            ))}
            <p>Verifique a abrangência e a vigência da sanção (Art. 156) antes de participar ou contratar.</p>
          </AlertDescription>
        </Alert>
      )}
      {erros.length > 0 && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>Algumas consultas falharam</AlertTitle>
          <AlertDescription>{erros.map((e) => <p key={e}>{e}</p>)}</AlertDescription>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabsList>
            <TabsTrigger value="checklist"><ClipboardCheck /> Checklist</TabsTrigger>
            <TabsTrigger value="indices"><Calculator /> Índices Contábeis</TabsTrigger>
            <TabsTrigger value="declaracoes"><ScrollText /> Declarações</TabsTrigger>
            <TabsTrigger value="renovacao"><RefreshCw /> Renovação / ARP</TabsTrigger>
            <TabsTrigger value="cadastro"><Building2 /> Dados Cadastrais</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <label htmlFor="finalidade" className="shrink-0 text-xs font-medium text-muted-foreground">Finalidade:</label>
            <NativeSelect id="finalidade" value={finalidade} onChange={(e) => setFinalidade(e.target.value as Finalidade)} className="h-8 text-xs lg:w-80">
              {FINALIDADES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </NativeSelect>
          </div>
        </div>

        <TabsContent value="checklist" className="space-y-3">
          {MODO_ESTATICO && API_REMOTA && (
            <p className="text-xs text-muted-foreground">
              Versão estática conectada à API <code>{new URL(API_REMOTA).host}</code>. Documentos anexados ficam somente neste navegador.
            </p>
          )}
          {MODO_ESTATICO && !API_REMOTA && (
            <p className="text-xs text-muted-foreground">
              Versão estática (GitHub Pages): as consultas são feitas direto do seu navegador às APIs públicas e os documentos anexados
              ficam somente neste navegador. Certidões com chave comercial exigem a versão com servidor.
            </p>
          )}
          {(!MODO_ESTATICO || API_REMOTA) && !carregando && provedores.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Sem chave InfoSimples/Serpro configurada: CND Federal, FGTS, CNDT e CND Estadual aparecem como <em>Indisponível via API</em> com
              link direto para emissão no portal oficial (configure em <code>.env.local</code> para automatizar).
            </p>
          )}
          <ChecklistPanel
            empresa={empresa}
            itens={checklist}
            uploads={uploads}
            onUploadSaved={(u) => setUploads((l) => [u, ...l])}
            onUploadRemoved={async (id) => {
              await removerUpload(id);
              setUploads((l) => l.filter((x) => x.id !== id));
            }}
            onNavigate={setTab}
          />
        </TabsContent>

        <TabsContent value="indices" forceMount className="data-[state=inactive]:hidden">
          <IndicesCalculator cnpj={cnpj} onResult={setIndices} />
        </TabsContent>

        <TabsContent value="declaracoes">
          <DeclaracoesPanel empresa={empresa} dados={dadosEdital} onDadosChange={setDadosEdital} gerados={gerados} onGerado={marcarGerados} />
        </TabsContent>

        <TabsContent value="renovacao">
          <RenovacaoPanel
            empresa={empresa}
            dados={dadosEdital}
            onDadosChange={setDadosEdital}
            checklist={checklist}
            onGerado={() => marcarGerados(["oficio_prorrogacao"])}
          />
        </TabsContent>

        <TabsContent value="cadastro">
          <DadosCadastrais empresa={empresa} consultadoEm={consultadoEm} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
