# Conformidade trabalhista — análise e pendências

Data: 19/10/2026. **Este documento não é parecer jurídico.** O sistema não deve ser declarado apto ao uso oficial antes da validação por advogado trabalhista.

## O que a lei exige (texto conferido)

Fonte: LC 150/2015, texto atualizado da Câmara dos Deputados (inclui a Lei 15.455/2026, que não trata de jornada).

| Dispositivo | Regra | Como o sistema trata |
|---|---|---|
| art. 12 | Registro do horário "por qualquer meio manual, mecânico ou eletrônico, desde que idôneo" | Registro eletrônico com hora do servidor, NSR, hash encadeado, imutabilidade no banco e comprovante assinado |
| art. 2º | 8 h/dia, 44 h/semana (limite semanal reduzido pela EC 141/2026, ver abaixo); extra ≥ 50%; § 4º–5º compensação: 40 primeiras horas pagas, saldo em até 1 ano; § 8º domingo/feriado não compensado em dobro | Espelho calcula previsto, excedente, faltas, domingos/feriados e compensação de referência |
| art. 3º | Tempo parcial até 25 h | Validação no contrato |
| art. 10 | 12×36 por acordo escrito; feriados compensados | Escala de ciclo; feriado não gera excedente; exige referência ao acordo |
| art. 11 | Viagem com acordo escrito | Local tipo "viagem" sem cerca; acordo no contrato |
| art. 13 | Intervalo 1–2 h; 30 min com acordo; quem reside pode dividir em 2 períodos ≥ 1 h até 4 h; § 2º anotação obrigatória, vedada pré-assinalação | Intervalos são marcados (nunca pré-assinalados); ocorrências de intervalo apontadas |
| art. 14 | Noturno 22 h–5 h, hora de 52 min 30 s, adicional ≥ 20% | Horas noturnas e acréscimo da hora reduzida (fator 8/7) |
| art. 15 | 11 h entre jornadas | Ocorrência quando menor |
| art. 16 | DSR 24 h, feriados | Feriados nacionais por lei federal + cadastro local |
| art. 19 | CLT subsidiária | Limite de 2 h extras/dia (CLT 59) e intervalo acima de 6 h (CLT 71) usados como referência — **validar** |
| arts. 42–43 | Guarda enquanto não prescrever (5 anos, até 2 após o fim) | Retenção de 1.825 dias para registros; eliminação manual documentada |

## EC 141/2026: fim da escala 6x1 (conferido em 17/12/2026)

Fontes: texto da emenda no Planalto (DOU de 16/10/2026) e matérias de 15 e 16/12/2026 sobre a decisão do STF (ADIs 8.041, 8.042, 8.051 e 8.052). O acórdão ainda não foi publicado.

| Regra | Como o sistema trata |
|---|---|
| Jornada normal de até 8 h/dia e, por semana, **44 h até 15/12/2026, 42 h de 16/12/2026 a 15/12/2027 e 40 h a partir de 16/12/2027** (art. 6º da EC). Vale para domésticos (CF, art. 7º, § 1º; Decreto 13.173/2026). | `weeklyLimitHours(data)`. Contrato em vigor não aceita horas semanais acima do limite de hoje; contrato já encerrado segue o limite da data de início. O painel mostra o limite no campo. |
| **2 dias de repouso semanal remunerado** desde 16/12/2026, um deles de preferência no domingo; folgas seguidas ou alternadas (Portaria MTE 2.041/2026). | Horário semanal com mais de 5 dias de trabalho é recusado ("a semana precisa de 2 dias de folga"). |
| Sem redução de salário; quem já trabalha 40 h ou menos não tem redução, mas ganha a 2ª folga. | Fora do sistema (folha de pagamento). |
| 12x36 continua permitida, com média mensal dentro do limite. | Escala de ciclo continua aceita. |
| Divisor da hora: 220 (44 h), 210 (42 h), 200 (40 h). | Fora do sistema (folha). O espelho conta horas, não valores. |

**Pendências:** (1) durante a transição, o STF admite 8h24 em 5 dias sem adicional automático; o MTE diz que o excedente sem acordo é hora extra. O sistema calcula excedente pela jornada prevista do horário cadastrado, então o empregador decide cadastrando 8 h ou 8h24. **Validar com advogado.** (2) Contratos de 44 h assinados antes de 16/12/2026 precisam ser ajustados pelo empregador; o sistema não altera contrato existente sozinho.

## Portaria MTP 671/2021 e REP-P

Fonte: Perguntas e Respostas do MTE (gov.br) sobre a Portaria 671.

- REP-P exige **certificado de registro de programa no INPI**, atestado técnico e termo de responsabilidade assinados com certificado ICP-Brasil.
- AFD e AEJ: assinatura **CAdES** destacada (.p7s); "somente o REP pode gerar o AFD para efeitos fiscais e legais".
- Comprovante em PDF com assinatura **PAdES**; extração de comprovantes das últimas 48 h no mínimo.
- Tratamento: só acrescenta informação ou indica marcação indevida; a empresa não pode inserir marcação.
- **Ponto em aberto:** o texto da FAQ não diz se a Portaria 671 (que regulamenta o art. 74 da CLT) obriga o empregador doméstico, cujo registro está no art. 12 da LC 150 com aplicação apenas subsidiária da CLT. **Precisa de parecer jurídico.**

## Situação do PontoNexo

| Item | Situação |
|---|---|
| Registro idôneo (LC 150, art. 12) | Implementado; idoneidade depende de validação jurídica |
| REP-P certificado | **Não é.** Sem registro INPI, sem atestado técnico. Não declaramos conformidade com a Portaria 671 |
| AFD / AEJ | **Não gerados.** Exportações CSV/JSON são de conferência, não substituem AFD/AEJ |
| Comprovante | Gerado a cada marcação, com NSR, empregador, trabalhador, data/hora, local, hash e assinatura Ed25519 do sistema. **Não é PAdES/ICP-Brasil.** Disponível ao funcionário a qualquer tempo e imprimível em PDF pelo navegador |
| Tratamento | Inclusão, desconsideração e abono, sem alterar originais; regra das duas partes (empregador não insere marcação sem aceite do funcionário) |
| Espelho de ponto | Um só documento para funcionário (app) e empregador (painel), dia, semana ou mês, com os itens do art. 84 da Portaria 671: identificação do empregador (nome, CPF, local de prestação) e do trabalhador (nome, CPF, função, admissão), horário contratual, emissão e período, marcações registradas com NSR, marcações tratadas com tipo e motivo, duração da jornada com a hora noturna reduzida (LC 150, art. 14), totais, declaração e assinaturas. **Validar com contador ou advogado** se o empregador precisa de algum campo a mais (ex.: matrícula do eSocial) |
| Local da marcação | O empregador escolhe: **também fora, com justificativa (padrão)** ou só dentro da área (raio que ele define). Ao ativar a restrição, o painel mostra o aviso de risco jurídico (registro fiel da jornada, LC 150 art. 12) e pede confirmação. Recusa fora da área não impede o registro da jornada: o funcionário pede o ajuste em Pedidos e o empregador aprova (regra das duas partes). **Validar com advogado** se a recusa automática é adequada a cada caso (trabalho externo, viagem); para esses casos existem os locais do tipo externo e viagem |
| Marcação sem internet | Vale a **hora do toque**, estimada com o relógio do servidor (diferença medida pelo app quando online), dentro de limites (depois da marcação anterior, até 72 h). O comprovante mostra também a hora em que o servidor recebeu; o empregador vê a ocorrência "feita sem internet". Evita que a jornada real seja deslocada para a hora em que a internet voltou |
| Hora oficial | Relógio do servidor + monitor SNTP (NTP.br) com incidente em caso de defasagem. Sincronização com a Hora Legal Brasileira depende do NTP do host |

## Integração com REP-P de terceiros (não implementada)

Desenho previsto: o módulo `registrador` é o único ponto que grava marcações. Para operar com um REP-P certificado:

1. O REP-P certificado passa a ser o registrador (gera NSR, comprovante PAdES e AFD).
2. O PontoNexo recebe as marcações por API do fornecedor (adaptador `RegistradorExterno`, a escrever) e atua como programa de tratamento: escalas, correções, espelho, fechamento.
3. O webhook genérico (`integrations`) já exporta eventos assinados com HMAC para sistemas externos.

Nenhum fornecedor foi escolhido; nada está simulado como se existisse.

## Pendências para uso oficial

1. Parecer jurídico sobre aplicabilidade da Portaria 671 ao empregador doméstico e sobre a idoneidade do meio adotado.
2. Se exigido REP-P: contratar fornecedor certificado e escrever o adaptador; ou registrar o programa no INPI e cumprir o Anexo IX (AFD/AEJ, CAdES/PAdES, atestado técnico).
3. Validar com contador as regras de cálculo marcadas como referência (compensação, limites, intervalo acima de 6 h, Súmula 60 do TST sobre prorrogação noturna — não implementada).
4. Revisar com o encarregado (DPO) o aviso de privacidade (`packages/shared/src/dominio/privacidade.ts`).

## Início do registro no sistema (20/10/2026)
Dias de trabalho **antes da primeira marcação** do funcionário (original ou incluída por ajuste aprovado) aparecem como "Antes do início do ponto": sem jornada prevista, sem falta e sem horas negativas. Motivo: quem implanta o sistema com o funcionário já trabalhando não tem registro desses dias, e ausência de registro não é prova de falta. A partir da primeira marcação, dia de trabalho sem registro volta a contar como falta normalmente. Se houve falta real antes disso, o empregador registra pelo ajuste "Justificar ausência" ou fora do sistema.
