# Instalação, execução e operação

## Requisitos
Node 24, pnpm 11, Docker, ImageMagick (só para a marca).

## Primeira execução
```bash
pnpm install
pnpm chaves:gerar          # cria .env a partir do .env.example e gera as chaves (nunca versione o .env)
pnpm infra:up              # PostgreSQL 17 (:5572) e Mailpit (:5575 SMTP, :5576 web)
pnpm build:shared
pnpm db:migrate            # migrações (papel dono)
pnpm db:seed               # dados FICTÍCIOS; senha PontoNexo2026
pnpm dev                   # API :5570 (/api/docs) e web :5571
```
Usuários do seed: `titular@` (empregadora, painel), `maria@` e `jose@pontonexo.local` (funcionários, aplicativo). Os antigos `gestor@` e `contador@` ficam desativados pela migração `0011`.
O app do funcionário roda com `pnpm dev:mobile` (Expo Go; ver `docs/07-teste-em-celular.md`).
`pnpm --filter @pontonexo/api db:reset` recria o banco de desenvolvimento (só local).

## Variáveis de ambiente
Ver `.env.example` (comentado). Em produção: `NODE_ENV=production`, `COOKIE_SECURE=true` (obrigatório), `TRUST_PROXY=true` atrás de proxy, `WEB_ORIGIN` com o domínio HTTPS, SMTP real, chaves geradas por `pnpm chaves:gerar` guardadas num cofre.

## Acesso, e-mail e lembretes
- **Entrar:** só e-mail e senha. O login por SMS e por biometria foi retirado (19/10/2026).
- **E-mail:** o Railway bloqueia SMTP (portas 25/465/587) nos planos Hobby e de teste, então a produção usa a **API do Brevo** por HTTPS: `MAIL_PROVIDER=brevo`, `BREVO_API_KEY` e `MAIL_FROM` com um remetente confirmado no Brevo. Em desenvolvimento, `MAIL_PROVIDER=smtp` com o Mailpit (`localhost:5576`). Qualquer envio tem limite de 15 s: se falhar, a tela mostra "Não foi possível enviar o e-mail agora" (na recuperação de senha a falha fica só no log, para não revelar se o e-mail tem conta).
- **Lembretes (Web Push):** chaves `VAPID_*` geradas por `pnpm chaves:gerar`; a tarefa roda a cada 5 min e avisa 15 min após o início/fim previsto. Desligar com `REMINDERS_ENABLED=false`. Desde 17/12/2026 o funcionário usa o aplicativo, que ainda não recebe esses lembretes (ver `docs/07-teste-em-celular.md`, seção 4).
- **Avisos ao empregador:** pedido de ajuste do funcionário gera notificação para o empregador, se ele ligou os avisos em Minha conta. O **resumo diário por e-mail** sai a partir das 8h (fuso do empregador), uma vez por dia e só quando há pendência; desliga junto com `JOBS_ENABLED=false`.
- **Mapa dos locais:** usa tiles de `tile.openstreetmap.org` e busca no Nominatim (liberados no CSP de `next.config.ts`). Para volume alto, troque por um provedor de mapas próprio, conforme a política de uso do OpenStreetMap.
- O APK de produção precisa da API em **HTTPS** (`EXPO_PUBLIC_API_URL`, ver `docs/07-teste-em-celular.md`). `NEXT_PUBLIC_APK_URL` (web) mostra o botão de baixar o app para quem entra no navegador com acesso de funcionário.

## Banco
- Dois papéis: dono (migrações) e `pontonexo_app` (aplicação, sujeito a RLS, sem UPDATE/DELETE em registros). Em produção, crie `pontonexo_app` com LOGIN e senha antes de migrar.
- Migrações em `apps/api/drizzle/` (0001 = segurança: gatilhos, RLS, funções).

## Verificação (rodar uma por vez)
```bash
node scripts/verificar-codigo.mjs
pnpm typecheck
pnpm test                       # 27 unitários (shared) + 72 integração (API, banco real recriado)
pnpm test:e2e                   # 7 testes; requer API e web no ar com seed; PW_CHROMIUM=<binário> se o navegador do Playwright não estiver baixado
scripts/testar-restauracao.sh   # backup cifrado → restauração em banco novo → compara contagens e cadeia de hash
```

## Produção
A produção atual (Railway, domínios, e-mail e app) está em [08-implantacao.md](08-implantacao.md). As recomendações abaixo valem para qualquer hospedagem.

### Recomendações
- HTTPS no proxy (Caddy/Nginx) com HSTS; API e web atrás do mesmo domínio (`/api` → API).
- `chrony` ativo no host, apontando para a.ntp.br/b.ntp.br; o painel mostra as medições.
- Backup diário: `scripts/backup.sh` via cron, cópia fora do servidor, teste de restauração mensal com `scripts/testar-restauracao.sh`.
- Monitorar `GET /api/health/ready` (banco e relógio).
- Logs em JSON (`NODE_ENV=production`), sem dados pessoais.
