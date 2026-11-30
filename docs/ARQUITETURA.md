# DocLicita — Arquitetura

## 1. Visão geral

```
┌──────────────────────────── Navegador (React / Next.js App Router) ────────────────────────────┐
│  /  (busca CNPJ)  ──►  /empresa?cnpj=…  (client-api: API Routes ou navegador, c/ cache)        │
│                              │                                                                  │
│                              ▼                                                                  │
│                    EmpresaDashboard (Client)                                                    │
│     ├─ fetch /api/sancoes/[cnpj]    ─┐   (paralelo, progressivo)                                │
│     ├─ fetch /api/certidoes/[cnpj]  ─┤                                                          │
│     ├─ IndexedDB (uploads + validade)│                                                          │
│     ├─ montarChecklist()  ◄──────────┘  função pura: API + uploads + gerados + índices          │
│     ├─ pdf-lib: declarações, ofícios, espelho do Cartão CNPJ, relatório                         │
│     └─ jszip: Dossiê .ZIP por pastas (Arts. 66–69, 91)                                          │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
                               │ HTTP
┌──────────────────────────── Servidor (Next.js Route Handlers / Node) ──────────────────────────┐
│  lib/cache.ts  — LRU em memória ou Redis (REDIS_URL) + request coalescing + TTL adaptativo      │
│                                                                                                 │
│  services/cnpj        BrasilAPI ──(falha)──► ReceitaWS      + CNPJ.ws (Inscrição Estadual)      │
│  services/sancoes     TCU Certidão Consolidada (TCU, CNJ, CEIS, CNEP)  — sem chave              │
│                       Portal da Transparência /ceis /cnep              — com chave (detalhado)  │
│  services/certidoes   Adapter: Serpro ─► InfoSimples ─► fallback = link oficial por UF          │
│  domain/portais.ts    Links oficiais: RFB, PGFN, Caixa, TST, SEFAZ×27, TJ×27, prefeitura       │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Modos de implantação

| | Servidor (`npm run build`) | Estático / GitHub Pages (`npm run build:pages`) |
|---|---|---|
| Consultas | API Routes `/api/*` + cache memória/Redis | Navegador → APIs públicas, cache em `localStorage` |
| ReceitaWS (fallback) | fetch | JSONP (a API não libera CORS) |
| CEIS/CNEP | Portal da Transparência (chave) ou TCU | TCU (certidão consolidada) |
| Certidões CND/FGTS/CNDT | Serpro / InfoSimples ou links | Links oficiais por UF |

A troca é feita em `src/lib/client-api.ts`. Os núcleos `services/*/core.ts` não têm dependência de servidor e rodam nos dois modos. Os `route.ts` ficam fora do export estático via `pageExtensions`.

## 2. Estrutura de pastas

```
src/
├─ app/
│  ├─ page.tsx                         # Busca por CNPJ (landing)
│  ├─ empresa/page.tsx                 # Dashboard: /empresa?cnpj=… (funciona no export estático)
│  └─ api/
│     ├─ cnpj/[cnpj]/route.ts          # GET cadastro + QSA + IE
│     ├─ sancoes/[cnpj]/route.ts       # GET CEIS, CNEP, TCU, CNJ, CADIN
│     └─ certidoes/[cnpj]/route.ts     # GET CND Federal, Estadual, FGTS, CNDT
├─ components/
│  ├─ ui/                              # shadcn/ui (button, card, badge, tabs, …)
│  ├─ busca/cnpj-search-form.tsx       # Máscara, validação de DV, recentes
│  └─ dashboard/
│     ├─ empresa-dashboard.tsx         # Orquestrador (estado, abas, dossiê)
│     ├─ company-header.tsx            # Cabeçalho + KPIs + botão ZIP
│     ├─ checklist-panel.tsx           # Checklist A–F com badges, links e anexos
│     ├─ upload-form.tsx               # Upload com emissão/validade/categoria
│     ├─ indices-calculator.tsx        # LG / LC / SG / PL mínimo (2 exercícios)
│     ├─ declaracoes-panel.tsx         # 4 declarações em PDF
│     ├─ renovacao-panel.tsx           # Arts. 84/107: roteiro + ofício
│     ├─ dados-cadastrais.tsx          # Cadastro, CNAEs, QSA, espelho do cartão
│     └─ status-badge.tsx              # Verde / amarelo / vermelho / cinza
└─ lib/
   ├─ cnpj.ts                          # Validação (inclui CNPJ alfanumérico 2026)
   ├─ http.ts                          # fetch com timeout/retry
   ├─ cache.ts                         # Memória/Redis
   ├─ types.ts                         # Empresa, ResultadoConsulta, StatusDocumento…
   ├─ domain/
   │  ├─ documentos.ts                 # CATÁLOGO A–F (fonte única de verdade)
   │  ├─ portais.ts                    # URLs oficiais por UF
   │  ├─ checklist.ts                  # Regras de status (função pura, testada)
   │  ├─ indices.ts                    # Cálculo dos índices contábeis
   │  └─ validade.ts                   # Regras de vencimento
   ├─ services/{cnpj,sancoes,certidoes}/   # Adapters de APIs externas
   ├─ pdf/                             # builder (pdf-lib) + declarações, ofício, cartão, relatório
   ├─ storage/uploads.ts               # IndexedDB (MVP) — trocar por S3 + Prisma
   └─ dossie.ts                        # Geração do ZIP
prisma/schema.prisma                   # Modelo de dados para a fase multiusuário
tests/                                 # node:test via tsx
```

## 3. Fluxo de dados

1. Usuário digita o CNPJ → validação local de DV (numérico e alfanumérico).
2. `/empresa?cnpj=` chama `obterEmpresa()` (client-api) → `/api/cnpj` (servidor, com cache) ou direto no navegador → BrasilAPI → fallback ReceitaWS → enriquece IE (CNPJ.ws, best-effort 4s).
3. O cliente renderiza o dashboard imediatamente e dispara em paralelo `/api/sancoes` e `/api/certidoes`; itens aparecem como "Consultando…" até a resposta.
4. `montarChecklist()` combina: resultado de API (prevalece quando conclusivo; IRREGULAR nunca é mascarado por upload) → upload com validade → link oficial → pendente.
5. Geradores (PDF) e o ZIP rodam 100% no navegador — nenhum documento da empresa trafega para o servidor no MVP.

## 4. Estratégia anti rate-limit

| Fonte | Limite público | Mitigação |
|---|---|---|
| BrasilAPI | ~3 req/s (proxy p/ RFB) | cache 24h + coalescing + fallback ReceitaWS |
| ReceitaWS | 3 req/min (free) | só como fallback |
| CNPJ.ws | 3 req/min | best-effort, timeout 4s, falha silenciosa |
| Portal da Transparência | 90 req/min | cache 6h, paginação limitada (5×15) |
| TCU Certidões | não documentado | cache 6h; TTL de 5 min se houve falha parcial |

## 5. Status

| Status | Cor | Significado |
|---|---|---|
| REGULAR | verde | Nada consta / certidão válida / documento enviado e vigente |
| PENDENTE | amarelo | Falta enviar/gerar, ou vence em ≤ 15 dias |
| IRREGULAR | vermelho | Consta sanção, certidão positiva, documento vencido, CNPJ inativo |
| INDISPONIVEL | cinza | Sem API pública — usar link oficial e anexar o PDF |

## 6. Próximas etapas sugeridas

- Persistência multiusuário (Prisma + PostgreSQL + S3) e autenticação (Auth.js / gov.br).
- Job diário (cron) que reconsulta sanções e dispara alertas de vencimento por e-mail/WhatsApp.
- Exportação DOCX dos ofícios (`docx`), leitura OCR da validade das certidões anexadas.
- Integração com PNCP (contratos/atas da empresa) para preencher o módulo F automaticamente.
- Health-check periódico das URLs de `domain/portais.ts`.
