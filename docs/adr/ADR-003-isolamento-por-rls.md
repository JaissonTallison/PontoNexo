# ADR-003 — Isolamento por empregador com RLS e dois papéis de banco

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

Vários empregadores usam o mesmo banco. Um erro de filtro numa consulta não pode expor a jornada de outra casa, e a aplicação não pode alterar registros já feitos.

## Decisão

- Toda tabela com `employer_id` tem **Row-Level Security**. A API define o empregador da transação (`tenant.run`) e o banco filtra.
- Dois papéis: o **dono**, usado só nas migrações, e o **`pontonexo_app`**, usado pela API, sujeito a RLS e **sem `UPDATE` nem `DELETE`** nas tabelas de registro.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Filtro só no código | Uma consulta esquecida vaza dados; o banco não ajuda a provar o isolamento. |
| Um banco por empregador | Custo e operação desproporcionais para casas com um ou dois funcionários. |

## Consequências

- O isolamento vale mesmo com erro na consulta.
- Produção precisa do papel `pontonexo_app` com senha antes da primeira migração.
- Os testes de integração conferem o isolamento e as permissões.
