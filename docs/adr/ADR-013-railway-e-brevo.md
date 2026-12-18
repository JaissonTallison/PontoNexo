# ADR-013 — Hospedagem no Railway e e-mail pela API do Brevo

- **Situação:** Aceita
- **Data:** 18/12/2026

## Contexto

A primeira publicação precisava de custo baixo, HTTPS com domínio próprio, PostgreSQL gerenciado e publicação a partir do GitHub, sem equipe de infraestrutura.

## Decisão

- **Railway** hospeda a API, o painel e o PostgreSQL, com publicação automática a partir da `main` e rede privada entre os serviços.
- O Railway bloqueia SMTP nos planos de entrada, então o e-mail sai pela **API HTTPS do Brevo**, com domínio autenticado (SPF, DKIM e DMARC). Em desenvolvimento continua o SMTP do Mailpit (`MAIL_PROVIDER=smtp`).

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Nuvem pública com contêineres (AWS, GCP) | Mais controle, mas custo e operação desproporcionais ao volume atual. |
| SMTP de terceiros | Bloqueado na hospedagem escolhida. |

## Consequências

- Clicar em “Deploy” no Railway republica a partir da `main`.
- O backup lógico com cópia externa ainda precisa ser agendado (ver o roteiro).
- Migrar de provedor exige só as variáveis e o banco: a API não depende de serviço proprietário do Railway.
