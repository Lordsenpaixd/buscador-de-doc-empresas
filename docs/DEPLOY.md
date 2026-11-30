# Deploy do DocLicita (versão com servidor)

A versão com servidor habilita o que o GitHub Pages não consegue fazer sozinho:

- **chaves secretas** (Portal da Transparência, InfoSimples, Serpro), que ficam só no servidor;
- **cache compartilhado** (memória ou Redis) e **limite de requisições por IP**, que protegem as cotas das APIs, inclusive as pagas;
- **API pública com CORS**: o front-end do GitHub Pages pode usar esta API.

Opções de hospedagem:

| Opção | Custo | Observações |
|---|---|---|
| **Vercel** | Hobby gratuito (uso não comercial) | Mais simples. Região São Paulo (`gru1`) já configurada em `vercel.json`. |
| **Render** | Plano gratuito | Blueprint pronto (`render.yaml`) com app + Redis. No plano free o servidor "dorme" e demora ~50s para acordar. |
| **Docker** (VPS, Railway, Fly.io, Cloud Run…) | Varia | `Dockerfile` + `docker-compose.yml` com Redis. |

---

## Vercel

> **Já configurado:** projeto `doclicita` em https://doclicita-sigma.vercel.app, ligado ao GitHub.
> Todo push na branch `claude/keen-franklin-5me251` publica em produção automaticamente; as outras branches viram previews.

Para configurar do zero em outra conta:

1. Acesse <https://vercel.com/new> e importe o repositório `Lordsenpaixd/buscador-de-doc-empresas`.
2. O framework (Next.js) é detectado sozinho. Não mude os comandos.
3. Em **Environment Variables**, adicione as chaves que tiver (todas opcionais, veja a tabela no fim).
4. Clique em **Deploy**. Health check: `https://SEU-PROJETO.vercel.app/api/health`.

> Redis na Vercel: crie um banco Redis no Marketplace (ex.: Upstash) e copie a URL `rediss://…` para `REDIS_URL`. Sem Redis, o cache fica em memória por instância e funciona do mesmo jeito.

## Render (Blueprint)

1. Acesse <https://dashboard.render.com/blueprints> → **New Blueprint Instance**, ou use o botão do README.
2. Selecione o repositório. O Render lê o `render.yaml` e cria:
   - `doclicita`: o web service Node (build `npm ci && npm run build`, start `npm start`);
   - `doclicita-cache`: o Redis (Key Value), já ligado via `REDIS_URL`.
3. Preencha as chaves pedidas (ou deixe em branco) e confirme.
4. Health check: `https://doclicita.onrender.com/api/health` (o nome pode variar).

## Docker

```bash
cp .env.example .env.local          # preencha as chaves (opcional)
docker compose up -d --build        # app + Redis em http://localhost:3000
```

Só a imagem:

```bash
docker build -t doclicita .
docker run -p 3000:3000 --env-file .env.local doclicita
```

A imagem roda os testes no build, usa o output `standalone` do Next.js, roda como usuário sem privilégios e tem `HEALTHCHECK` em `/api/health`.

---

## Ligar o GitHub Pages ao servidor

Com o servidor no ar, o site do Pages pode usar essa API e passa a ter tudo automático:

1. No repositório: **Settings → Secrets and variables → Actions → Variables → New repository variable**
   - Nome: `API_URL`
   - Valor: a URL do servidor, sem barra no final (ex.: `https://doclicita.onrender.com`)
2. No servidor, confira se `ALLOWED_ORIGINS` contém `https://lordsenpaixd.github.io` (é o padrão).
3. Rode de novo o workflow **Deploy GitHub Pages** (Actions → Run workflow) ou faça um push.

Se o servidor estiver fora do ar ou demorar mais de 25s (por exemplo, acordando no plano free do Render), o Pages volta sozinho para as consultas diretas do navegador.

---

## Variáveis de ambiente

| Variável | Padrão | Função |
|---|---|---|
| `PORTAL_TRANSPARENCIA_API_KEY` | — | CEIS/CNEP detalhados pela API da CGU ([cadastro gratuito](https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email)) |
| `INFOSIMPLES_TOKEN` | — | CND Federal, CRF FGTS e CNDT automáticos (**pago por consulta**) |
| `INFOSIMPLES_SERVICOS_ESTADUAIS` | `{}` | JSON `{"SP":"slug"}` para a CND estadual via InfoSimples |
| `SERPRO_CONSUMER_KEY` / `SERPRO_CONSUMER_SECRET` | — | CND Federal via Serpro (**pago**) |
| `REDIS_URL` | — | Cache e limite de requisições compartilhados entre instâncias |
| `ALLOWED_ORIGINS` | `https://lordsenpaixd.github.io` | Origens autorizadas (CORS) a chamar `/api/*`. Separe por vírgula. `*` libera todas. |
| `RATE_LIMIT_CNPJ` / `RATE_LIMIT_SANCOES` / `RATE_LIMIT_CERTIDOES` | 30 / 20 / 10 | Requisições por minuto por IP |
| `CACHE_TTL_CNPJ` / `CACHE_TTL_SANCOES` | 86400 / 21600 | TTL do cache, em segundos |

## Endpoints

| Rota | Descrição |
|---|---|
| `GET /api/health` | Status, tipo de cache e integrações configuradas (sem expor chaves) |
| `GET /api/cnpj/:cnpj` | Cadastro, QSA e IE |
| `GET /api/sancoes/:cnpj` | CEIS, CNEP, TCU, CNJ, CADIN |
| `GET /api/certidoes/:cnpj` | CND Federal, Estadual, FGTS, CNDT |

## Antes de colocar em produção

- Com InfoSimples/Serpro configurados, cada consulta de certidão **gera custo**. Mantenha `RATE_LIMIT_CERTIDOES` baixo e o cache ligado. Se o uso for aberto ao público, adicione autenticação.
- Os documentos anexados ainda ficam no navegador de cada usuário. Para guardá-los no servidor, o próximo passo é o banco (Prisma, `prisma/schema.prisma`) com storage S3/R2.
