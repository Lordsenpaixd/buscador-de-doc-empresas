# DocLicita

Buscador e centralizador de documentação de habilitação para **licitações, renovação de contratos e prorrogação de Atas de Registro de Preços**, conforme a **Lei nº 14.133/2021**. O usuário digita só o CNPJ.

**O que ele faz:**
- **Cadastro automático** (BrasilAPI → ReceitaWS, com IE via CNPJ.ws): razão social, CNAEs, endereço, capital, QSA.
- **Sanções** CEIS, CNEP, TCU e CNJ via API (certidão consolidada do TCU, sem chave; ou Portal da Transparência, com chave). CADIN aparece como link.
- **Certidões** CND Federal, CND Estadual, CRF/FGTS e CNDT: são automáticas com chave Serpro ou InfoSimples. Sem chave, o sistema mostra o **link oficial** do portal, ajustado à UF da sede (SEFAZ e TJ dos 27 estados).
- **Upload** de contrato social, balanços, atestados etc., com validade e alertas de vencimento.
- **Índices contábeis** (LG, LC, SG e PL mínimo de 10%) para 2 exercícios.
- **Declarações em PDF** dos Arts. 63 e 68, preenchidas com os dados da empresa.
- **Ofícios em PDF** de prorrogação de ARP (Art. 84), de Termo Aditivo (Art. 107) e de aceite de ata.
- **Dossiê .ZIP** com pastas por grupo de habilitação, relatório de status e LEIA-ME com as pendências.

## No ar

- **App (GitHub Pages):** https://lordsenpaixd.github.io/buscador-de-doc-empresas/
- **API / versão com servidor (Vercel):** https://doclicita-sigma.vercel.app (health check em [`/api/health`](https://doclicita-sigma.vercel.app/api/health))

O site do Pages usa a API da Vercel. Se ela estiver fora do ar, ele consulta as fontes direto do navegador.

## Rodando

```bash
npm install
cp .env.example .env.local   # opcional — tudo funciona sem chaves
npm run dev                  # http://localhost:3000
npm test                     # testes unitários
npm run build         # versão com servidor (API Routes + cache)
npm run build:pages   # export estático em ./out (GitHub Pages)
```

## Deploy da versão com servidor

[![Deploy na Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FLordsenpaixd%2Fbuscador-de-doc-empresas&project-name=doclicita)
[![Deploy no Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Lordsenpaixd/buscador-de-doc-empresas)

Também roda com Docker: `docker compose up -d --build` sobe o app e um Redis. O passo a passo, as variáveis e como ligar o GitHub Pages a esse servidor estão em [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Versão online (GitHub Pages)

O workflow `.github/workflows/pages.yml` gera um **build estático** (`npm run build:pages`) e publica em
`https://<usuario>.github.io/buscador-de-doc-empresas/` a cada push.

> Configuração necessária (uma vez): **Settings → Pages → Build and deployment → Source: GitHub Actions**.

No Pages não existe servidor, então as APIs públicas (BrasilAPI, ReceitaWS via JSONP, CNPJ.ws e a certidão do TCU) são chamadas direto do navegador, com cache em `localStorage`. As chaves secretas (Portal da Transparência, InfoSimples, Serpro) **não** são usadas nesse modo. Por isso as certidões aparecem como links oficiais, e CEIS/CNEP vêm da certidão consolidada do TCU. Para ter tudo automático, publique a versão com servidor e defina a variável `API_URL` no repositório. O Pages passa a usar essa API e, se ela cair, volta para as consultas direto do navegador ([`docs/DEPLOY.md`](docs/DEPLOY.md)).

## Variáveis de ambiente (todas opcionais)

| Variável | Efeito |
|---|---|
| `PORTAL_TRANSPARENCIA_API_KEY` | CEIS/CNEP pela API da CGU, com detalhamento de cada sanção |
| `INFOSIMPLES_TOKEN` | CND Federal, CRF FGTS e CNDT automáticos |
| `INFOSIMPLES_SERVICOS_ESTADUAIS` | JSON `{"SP":"slug-do-servico"}` para a CND estadual |
| `SERPRO_CONSUMER_KEY` / `SERPRO_CONSUMER_SECRET` | CND Federal via Serpro |
| `REDIS_URL` | Cache e limite de requisições compartilhados (padrão: memória) |
| `ALLOWED_ORIGINS` | Origens autorizadas a usar a API via CORS (padrão: o GitHub Pages) |

A arquitetura completa está em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) e o modelo de dados em [`prisma/schema.prisma`](prisma/schema.prisma).

> **Aviso:** o espelho do Cartão CNPJ é só informativo. Confira as certidões nos portais oficiais e use a redação de declaração que o edital pedir.
