"use client";

import { useState } from "react";
import { ChevronDown, Download, ExternalLink, FileText, Paperclip, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ItemChecklist } from "@/lib/domain/checklist";
import { GRUPOS, type GrupoId } from "@/lib/domain/documentos";
import { avaliarValidade } from "@/lib/domain/validade";
import { downloadBlob } from "@/lib/download";
import type { DocumentoUpload } from "@/lib/storage/uploads";
import type { Empresa } from "@/lib/types";
import { cn, formatDateBR } from "@/lib/utils";
import { ModoChip, StatusBadge, StatusDot } from "./status-badge";
import { UploadForm } from "./upload-form";

interface Props {
  empresa: Empresa;
  itens: ItemChecklist[];
  uploads: DocumentoUpload[];
  onUploadSaved: (u: DocumentoUpload) => void;
  onUploadRemoved: (id: string) => void;
  onNavigate: (tab: string) => void;
}

const ABA_GERADOR: Record<string, string> = {
  decl_menor: "declaracoes",
  decl_pcd: "declaracoes",
  decl_custos: "declaracoes",
  decl_fatos_impeditivos: "declaracoes",
  oficio_prorrogacao: "renovacao",
  indices_contabeis: "indices",
};

export function ChecklistPanel({ empresa, itens, uploads, onUploadSaved, onUploadRemoved, onNavigate }: Props) {
  const grupos = GRUPOS.filter((g) => itens.some((i) => i.doc.grupo === g.id));
  return (
    <div className="space-y-5">
      <Legenda />
      {grupos.map((g) => (
        <GrupoCard
          key={g.id}
          grupo={g.id}
          empresa={empresa}
          itens={itens.filter((i) => i.doc.grupo === g.id)}
          uploads={uploads}
          onUploadSaved={onUploadSaved}
          onUploadRemoved={onUploadRemoved}
          onNavigate={onNavigate}
        />
      ))}
    </div>
  );
}

function Legenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border bg-card px-4 py-2.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">Como cada item é obtido:</span>
      <span className="flex items-center gap-1.5"><ModoChip modo="API" /> automático via API pública</span>
      <span className="flex items-center gap-1.5"><ModoChip modo="LINK" /> portal com CAPTCHA/certificado — link direto + anexo</span>
      <span className="flex items-center gap-1.5"><ModoChip modo="UPLOAD" /> documento interno</span>
      <span className="flex items-center gap-1.5"><ModoChip modo="GERADO" /> gerado em PDF</span>
    </div>
  );
}

function GrupoCard({ grupo, itens, ...rest }: Omit<Props, "itens"> & { grupo: GrupoId; itens: ItemChecklist[] }) {
  const g = GRUPOS.find((x) => x.id === grupo)!;
  const ok = itens.filter((i) => i.status === "REGULAR").length;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="grid size-6 place-items-center rounded bg-primary/10 text-xs font-bold text-primary">{g.id}</span>
          {g.titulo}
        </CardTitle>
        <CardDescription>
          {g.fundamento} da Lei nº 14.133/2021 • {ok}/{itens.length} regulares
        </CardDescription>
      </CardHeader>
      <CardContent className="divide-y px-0">
        {itens.map((item) => (
          <LinhaItem key={item.doc.id} item={item} {...rest} />
        ))}
      </CardContent>
    </Card>
  );
}

function LinhaItem({
  item,
  empresa,
  uploads,
  onUploadSaved,
  onUploadRemoved,
  onNavigate,
}: Omit<Props, "itens"> & { item: ItemChecklist }) {
  const [aberto, setAberto] = useState(false);
  const { doc } = item;
  const meus = uploads.filter((u) => u.documentoId === doc.id);
  const aceitaUpload = doc.modo !== "GERADO" && doc.modo !== "CALCULO";
  const registros = item.consulta?.registros ?? [];
  const obs = doc.observacao?.(empresa);
  const comprovante = item.consulta?.comprovanteUrl;

  return (
    <div className={cn("px-5 py-3.5 transition-colors", aberto && "bg-muted/30")}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <button type="button" onClick={() => setAberto((v) => !v)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <span className="mt-1.5"><StatusDot status={item.status} /></span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium leading-snug">{doc.nome}</span>
              <ModoChip modo={doc.modo} comercial={doc.adapterComercial} />
              {!doc.obrigatorio && <span className="text-[10px] uppercase text-muted-foreground">opcional</span>}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground [overflow-wrap:anywhere]">
              <span className="font-medium">{doc.fundamento}</span> • {item.detalhe}
              {meus.length > 0 && <span className="ml-1 inline-flex items-center gap-0.5"><Paperclip className="size-3" />{meus.length}</span>}
            </span>
          </span>
          <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", aberto && "rotate-180")} />
        </button>

        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-5 md:pl-0">
          <StatusBadge status={item.status} loading={item.carregando} />
          {comprovante && (
            <Button variant="outline" size="sm" asChild>
              <a href={comprovante} target="_blank" rel="noreferrer"><FileText /> Comprovante</a>
            </Button>
          )}
          {item.link && (
            <Button variant={item.status === "INDISPONIVEL" ? "default" : "outline"} size="sm" asChild>
              <a href={item.link} target="_blank" rel="noreferrer">
                <ExternalLink /> {doc.grupo === "E" ? "Consultar" : "Emitir"}
              </a>
            </Button>
          )}
          {ABA_GERADOR[doc.id] && (
            <Button variant="outline" size="sm" onClick={() => onNavigate(ABA_GERADOR[doc.id])}>
              <Wand2 /> {doc.modo === "CALCULO" ? "Calcular" : "Gerar"}
            </Button>
          )}
          {aceitaUpload && !aberto && (
            <Button variant="ghost" size="sm" onClick={() => setAberto(true)}>
              <Paperclip /> Anexar
            </Button>
          )}
        </div>
      </div>

      {aberto && (
        <div className="mt-3 space-y-3 pl-5">
          <p className="text-xs text-muted-foreground">{doc.descricao}</p>
          {obs && <p className="[overflow-wrap:anywhere] rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">{obs}</p>}
          {item.consulta && (
            <p className="text-[11px] text-muted-foreground">
              Fonte: {item.consulta.fonte} • consultado em {new Date(item.consulta.consultadoEm).toLocaleString("pt-BR")}
            </p>
          )}

          {doc.id === "contrato_social" && empresa.qsa.length > 0 && (
            <div className="rounded-md border bg-card p-3 text-xs">
              <p className="mb-1.5 font-medium">QSA na Receita Federal — confira com o contrato social:</p>
              <ul className="space-y-0.5">
                {empresa.qsa.map((s) => (
                  <li key={s.nome + s.qualificacao}>
                    <span className="font-medium">{s.nome}</span> — {s.qualificacao}
                    {s.dataEntrada && <span className="text-muted-foreground"> (desde {formatDateBR(s.dataEntrada)})</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {registros.length > 0 && (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-xs">
                <thead className="bg-muted text-left">
                  <tr>
                    <th className="px-3 py-2">Sanção</th>
                    <th className="px-3 py-2">Órgão sancionador</th>
                    <th className="px-3 py-2">Início</th>
                    <th className="px-3 py-2">Fim</th>
                    <th className="px-3 py-2">Processo</th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-3 py-2">{r.tipoSancao}</td>
                      <td className="px-3 py-2">{r.orgaoSancionador}</td>
                      <td className="px-3 py-2">{formatDateBR(r.dataInicio)}</td>
                      <td className="px-3 py-2">{r.dataFim ? formatDateBR(r.dataFim) : "Indeterminado"}</td>
                      <td className="px-3 py-2">{r.processo ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {meus.length > 0 && (
            <ul className="space-y-1.5">
              {meus.map((u) => {
                const v = avaliarValidade(u.dataValidade);
                return (
                  <li key={u.id} className="flex flex-wrap items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs">
                    <StatusDot status={v.status} />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {u.nomeArquivo}
                      {u.categoria && <span className="ml-1 font-normal text-muted-foreground">• {u.categoria}</span>}
                    </span>
                    <span className="text-muted-foreground">{v.texto}</span>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => downloadBlob(u.blob, u.nomeArquivo)} title="Baixar">
                      <Download />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => onUploadRemoved(u.id)} title="Remover">
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}

          {aceitaUpload && <UploadForm cnpj={empresa.cnpj} doc={doc} onSaved={onUploadSaved} />}
        </div>
      )}
    </div>
  );
}
