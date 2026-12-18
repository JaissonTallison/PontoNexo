# ADR-002 — NestJS, Drizzle ORM e PostgreSQL

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

O sistema precisa de transações com bloqueio (sequência das marcações), Row-Level Security, gatilhos no banco e consultas por período. Os demais projetos do mesmo responsável já usam NestJS, Drizzle e postgres.js, o que facilita a manutenção.

## Decisão

API em **NestJS 12** com validação nativa por Standard Schema (Zod 4), **PostgreSQL 17** e **Drizzle ORM** sobre postgres.js. As migrações ficam em `apps/api/drizzle/`; a segurança do banco (RLS, gatilhos, permissões) fica em migrações SQL próprias, a partir da `0001_seguranca.sql`.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Prisma | RLS por transação e SQL de segurança ficam menos diretos; o restante do portfólio usa Drizzle. |
| Banco de documentos | A imutabilidade e o isolamento dependem de gatilhos, RLS e transações do PostgreSQL. |
| PostGIS | Ver a ADR-006. |

## Consequências

- SQL explícito e tipado nas partes sensíveis.
- Migração nova é sempre aditiva; produção aplica as pendentes no início da API (`start:prod`).
- Testes de integração usam um banco real, recriado a cada execução.
