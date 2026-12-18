import { DAY_ISSUE_LABEL, formatLocalDateTime, formatLocalTime, isoWeekday, PUNCH_TYPE_LABEL, TREATMENT_KIND_LABEL, type PunchType, type TimesheetView } from '@pontonexo/shared';
import { LOGO_HORIZONTAL_SVG } from './marca.js';

type Dia = TimesheetView['days'][number];

/** Espelho de ponto de um período (pode juntar dias de dois ou três meses). */
export interface EspelhoPeriodo {
  from: string;
  to: string;
  base: TimesheetView;
  days: Dia[];
  treatments: TimesheetView['treatments'];
  closings: NonNullable<TimesheetView['closing']>[];
  generatedAt: Date;
  systemVersion: string;
}

const SEMANA = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const SEMANA_LONGA = ['', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

export const esc = (s: string | null | undefined) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const dataBR = (iso: string) => iso.split('-').reverse().join('/');

/** Duração em HH:MM (padrão de espelho de ponto). */
function hhmm(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
const ouTraco = (seconds: number) => (seconds ? hhmm(seconds) : '–');

/** Horário contratual resumido a partir da jornada prevista de cada dia (ex.: "Seg a Sex: 08:00 às 17:00, intervalo de 60 min"). */
function horarioContratual(days: Dia[]): string {
  const porPadrao = new Map<string, Set<number>>();
  for (const d of days) {
    if (d.expected.kind !== 'workday' || !d.expected.start || !d.expected.end) continue;
    const padrao = `${d.expected.start} às ${d.expected.end}${d.expected.breakMinutes ? `, intervalo de ${d.expected.breakMinutes} min` : ''}`;
    const set = porPadrao.get(padrao) ?? new Set<number>();
    set.add(isoWeekday(d.date));
    porPadrao.set(padrao, set);
  }
  if (!porPadrao.size) return 'Sem jornada prevista no período';
  const partes: string[] = [];
  for (const [padrao, dias] of porPadrao) {
    const ws = [...dias].sort((a, b) => a - b);
    const seguidos = ws.every((w, i) => i === 0 || w === ws[i - 1]! + 1);
    const quando = ws.length > 2 && seguidos ? `${SEMANA[ws[0]!]} a ${SEMANA[ws[ws.length - 1]!]}` : ws.map((w) => SEMANA[w]).join(', ');
    partes.push(`${quando}: ${padrao}`);
  }
  return partes.join(' · ');
}

function previsto(d: Dia): string {
  switch (d.expected.kind) {
    case 'workday':
      return d.expected.start && d.expected.end ? `${d.expected.start}–${d.expected.end}` : hhmm(d.expected.expectedSeconds);
    case 'holiday':
      return 'Feriado';
    case 'rest':
      return 'Folga';
    case 'not_started':
      return 'Antes do início';
    default:
      return '–';
  }
}

function observacoes(d: Dia, tz: string, demais: string[]): string {
  const obs: string[] = [];
  if (d.expected.kind === 'holiday' && d.expected.holidayName) obs.push(d.expected.holidayName);
  if (d.absent) obs.push('Falta');
  if (d.justified) obs.push('Ausência abonada');
  for (const i of d.issues) if (i.code !== 'in_progress') obs.push(DAY_ISSUE_LABEL[i.code]);
  if (d.issues.some((i) => i.code === 'in_progress')) obs.push('Jornada em andamento');
  for (const x of d.disregarded) obs.push(`D: ${PUNCH_TYPE_LABEL[x.type].toLowerCase()} ${formatLocalTime(x.at, tz)} (NSR ${x.nsr}) desconsiderada`);
  for (const p of d.punches) if (p.receivedAt) obs.push(`S: ${PUNCH_TYPE_LABEL[p.type].toLowerCase()} ${formatLocalTime(p.at, tz)} feita sem internet, recebida em ${formatLocalDateTime(p.receivedAt, tz)}`);
  if (demais.length) obs.push(`Demais marcações: ${demais.join(', ')}`);
  return [...new Set(obs)].join('; ');
}

const ENTRADA: ReadonlySet<PunchType> = new Set(['clock_in', 'break_end']);
const COLUNAS_MARCACAO = 4;

/**
 * Distribui as marcações do dia em pares entrada/saída (Ent. 1, Saí. 1, Ent. 2, Saí. 2), como na folha de ponto.
 * Uma saída sem entrada deixa a entrada em branco; o que passar de 4 vai para as observações.
 */
function colunasDoDia(d: Dia, tz: string): { celulas: string[]; demais: string[] } {
  const slots: (string | null)[] = [];
  for (const p of d.punches) {
    const entrada = ENTRADA.has(p.type);
    if (entrada ? slots.length % 2 === 1 : slots.length % 2 === 0) slots.push(null);
    const marca = p.source === 'inclusion' ? '<span class="tag">I</span>' : p.receivedAt ? '<span class="tag">S</span>' : '';
    const nsr = p.nsr !== null ? `<small>NSR ${p.nsr}</small>` : '<small>ajuste</small>';
    slots.push(`<span class="hora">${formatLocalTime(p.at, tz)}${marca}</span>${nsr}`);
  }
  const celulas = Array.from({ length: COLUNAS_MARCACAO }, (_, i) => slots[i] ?? '');
  const demais = slots.length > COLUNAS_MARCACAO ? slots.slice(COLUNAS_MARCACAO).filter((x): x is string => x !== null).map((x) => x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : [];
  return { celulas, demais };
}

/**
 * Espelho de ponto em HTML, pronto para imprimir ou salvar em PDF (A4 retrato).
 * Itens do relatório Espelho de Ponto (Portaria MTP 671/2021, art. 84): identificação do empregador e do
 * trabalhador (nome, CPF, admissão, função), horário contratual, data de emissão e período, marcações
 * registradas e tratadas (com tipo e motivo) e duração das jornadas considerando a hora noturna reduzida.
 */
export function espelhoCorpo(e: EspelhoPeriodo): string {
  const { base: t } = e;
  const tz = t.timezone;
  const dias = e.days;
  const soma = (f: (d: Dia) => number) => dias.reduce((s, d) => s + f(d), 0);
  const totais: [string, string, string?][] = [
    ['Horas previstas', hhmm(soma((d) => d.expected.expectedSeconds))],
    ['Horas trabalhadas', hhmm(soma((d) => d.workedSeconds)), 'pelo relógio'],
    ['Acréscimo hora noturna', hhmm(soma((d) => d.nightBonusSeconds)), '52 min 30 s = 1 h'],
    ['Horas computadas', hhmm(soma((d) => d.computedSeconds)), 'trabalhadas + acréscimo'],
    ['Horas noturnas', hhmm(soma((d) => d.nightSeconds)), '22 h às 5 h, adicional 20%'],
    ['Horas extras', hhmm(soma((d) => d.overtimeSeconds))],
    ['Folga ou feriado trabalhado', hhmm(soma((d) => d.restOrHolidaySeconds))],
    ['Horas a compensar (débito)', hhmm(soma((d) => d.deficitSeconds))],
    ['Faltas', String(dias.filter((d) => d.absent).length), 'dias'],
    ['Ausências abonadas', String(dias.filter((d) => d.justified && d.expected.kind === 'workday').length), 'dias'],
    ['Dias com pendência', String(dias.filter((d) => d.issues.some((i) => i.code !== 'in_progress')).length), 'dias'],
    ['Marcações tratadas', String(e.treatments.length + soma((d) => d.disregarded.length)), 'incluídas ou desconsideradas'],
  ];
  const periodo = e.from === e.to ? `${dataBR(e.from)} (${SEMANA_LONGA[isoWeekday(e.from)]})` : `${dataBR(e.from)} a ${dataBR(e.to)}`;
  const emitido = formatLocalDateTime(e.generatedAt, tz, true);

  const linhas = dias
    .map((d) => {
      const folga = d.expected.kind !== 'workday' && !d.punches.length;
      const { celulas, demais } = colunasDoDia(d, tz);
      const alerta = d.absent || d.issues.some((i) => i.code !== 'in_progress');
      return `<tr class="${folga ? 'folga' : ''}${alerta ? ' alerta' : ''}">
        <td class="nowrap"><b>${dataBR(d.date).slice(0, 5)}</b> ${SEMANA[isoWeekday(d.date)]}</td>
        <td class="nowrap prev">${esc(previsto(d))}</td>
        ${celulas.map((c) => `<td class="mc">${c}</td>`).join('')}
        <td class="num">${ouTraco(d.computedSeconds)}</td>
        <td class="num">${ouTraco(d.nightSeconds)}</td>
        <td class="num">${ouTraco(d.overtimeSeconds + d.restOrHolidaySeconds)}</td>
        <td class="num">${ouTraco(d.deficitSeconds)}</td>
        <td class="obs">${esc(observacoes(d, tz, demais))}</td>
      </tr>`;
    })
    .join('');

  const tratamentos = e.treatments.length
    ? `<table class="lista"><thead><tr><th>Tipo</th><th>Marcação ou data</th><th>Motivo</th><th>Aprovado por</th><th>Em</th></tr></thead><tbody>
      ${e.treatments
        .map(
          (x) => `<tr>
            <td>${esc(TREATMENT_KIND_LABEL[x.kind])}</td>
            <td class="nowrap">${x.absenceDate ? dataBR(x.absenceDate) : x.effectiveTime ? `${x.punchType ? esc(PUNCH_TYPE_LABEL[x.punchType]) : ''} ${formatLocalDateTime(x.effectiveTime, tz)}` : '–'}</td>
            <td>${esc(x.reason)}</td>
            <td>${esc(x.createdByName)}</td>
            <td class="nowrap">${formatLocalDateTime(x.createdAt, tz)}</td>
          </tr>`,
        )
        .join('')}
      </tbody></table>`
    : '<p class="muted">Nenhuma marcação incluída ou desconsiderada no período.</p>';

  const fechamentos = e.closings.length
    ? `<h2>Fechamento do mês</h2><ul class="fech">${e.closings
        .map(
          (c) =>
            `<li><strong>${esc(c.month.split('-').reverse().join('/'))}</strong>: ${c.status === 'closed' ? `fechado por ${esc(c.closedByName)} em ${formatLocalDateTime(c.closedAt, tz)}` : `reaberto (${esc(c.reopenReason)})`}. ${
              c.acknowledgedAt ? `Ciência do trabalhador em ${formatLocalDateTime(c.acknowledgedAt, tz)}${c.acknowledgementNote ? `: "${esc(c.acknowledgementNote)}"` : ''}.` : 'Aguardando ciência do trabalhador.'
            } Código do fechamento: <span class="mono">${esc(c.snapshotHash.slice(0, 16))}</span></li>`,
        )
        .join('')}</ul>`
    : '';

  const campo = (rotulo: string, valor: string) => `<div class="campo"><span>${rotulo}</span><b>${valor}</b></div>`;

  return `
  <div class="topo">
    <img class="logo" src="${LOGO_HORIZONTAL_SVG}" alt="PontoNexo" />
    <div class="doc">
      <div class="titulo">ESPELHO DE PONTO</div>
      <div class="sub">Registro eletrônico de jornada · trabalho doméstico</div>
    </div>
  </div>

  <div class="meta">
    ${campo('Período', esc(periodo))}
    ${campo('Emitido em', esc(emitido))}
    ${campo('Fuso horário', esc(tz))}
  </div>

  <section>
    <header>Empregador doméstico</header>
    <div class="grade g3">
      ${campo('Nome', esc(t.employer.name))}
      ${campo('CPF', esc(t.employer.document))}
      ${campo('Natureza', 'Pessoa física (LC 150/2015)')}
      <div class="campo cheia"><span>Local de prestação do serviço</span><b>${esc(t.employer.address ?? 'Residência do empregador (endereço não cadastrado)')}</b></div>
    </div>
  </section>

  <section>
    <header>Trabalhador</header>
    <div class="grade g4">
      ${campo('Nome', esc(t.employee.fullName))}
      ${campo('CPF', esc(t.employee.cpf))}
      ${campo('Função', esc(t.employee.jobRole ?? 'não informada'))}
      ${campo('Data de admissão', t.contract ? dataBR(t.contract.startDate) : 'não informada')}
    </div>
  </section>

  <section>
    <header>Contrato e horário contratual</header>
    <div class="grade g3">
      ${campo('Regime', t.contract ? esc(t.contract.regime) : 'Sem contrato vigente no período')}
      ${campo('Jornada semanal', t.contract ? `${t.contract.weeklyHours} h` : '–')}
      ${campo('Compensação', t.contract ? esc(t.contract.compensation) : '–')}
      <div class="campo cheia"><span>Horário contratual</span><b>${esc(horarioContratual(t.days))}</b></div>
    </div>
  </section>

  <h2>Marcações por dia</h2>
  <table>
    <thead><tr><th>Data</th><th>Previsto</th><th class="c">Entrada</th><th class="c">Saída</th><th class="c">Entrada</th><th class="c">Saída</th><th class="num">Jornada</th><th class="num">Noturno</th><th class="num">Extra</th><th class="num">Débito</th><th>Observações</th></tr></thead>
    <tbody>${linhas}</tbody>
  </table>
  <p class="legenda">
    Marcações pela hora oficial do servidor, em pares entrada/saída (a saída e a volta do intervalo são a 1ª saída e a 2ª entrada).
    Abaixo de cada horário, o NSR (número sequencial do registro), que identifica o comprovante entregue ao trabalhador.
    <b>I</b> = marcação incluída por ajuste aprovado pelas duas partes · <b>D</b> = marcação desconsiderada (continua guardada) ·
    <b>S</b> = feita sem internet: vale a hora do toque informada pelo celular, e a hora em que o servidor recebeu fica nas observações.
    Jornada = horas trabalhadas com o acréscimo da hora noturna reduzida (LC 150/2015, art. 14). Horas no formato HH:MM.
  </p>

  <h2>Totais do período</h2>
  <section style="margin-top:0">
    <div class="totais">${totais.map(([k, v, nota]) => `<div><b>${esc(v)}</b><span>${esc(k)}</span>${nota ? `<i>${esc(nota)}</i>` : ''}</div>`).join('')}</div>
  </section>

  <h2>Marcações tratadas (ajustes aprovados pelas duas partes)</h2>
  ${tratamentos}
  ${fechamentos}

  <p class="declara">Declaro que conferi as marcações e os totais deste espelho de ponto, referentes ao período de ${esc(periodo)}.</p>
  <p class="declara">Local e data: ______________________________________________</p>
  <div class="assin">
    <div>${esc(t.employer.name)}<br /><span class="muted">Empregador · CPF ${esc(t.employer.document)}</span></div>
    <div>${esc(t.employee.fullName)}<br /><span class="muted">Trabalhador · CPF ${esc(t.employee.cpf)}</span></div>
  </div>

  <div class="rodape">
    <b>Base legal:</b> LC 150/2015, art. 12 (registro obrigatório do horário de trabalho do empregado doméstico) e art. 14 (trabalho noturno das 22 h às 5 h, hora de 52 min 30 s e adicional de no mínimo 20%);
    Portaria MTP 671/2021, art. 84 (itens do espelho de ponto). Documento gerado pelo PontoNexo ${esc(e.systemVersion)}, registro eletrônico de ponto sem certificação REP-P.
    Cada marcação original tem comprovante assinado, conferível pelo NSR no aplicativo ou no painel. As marcações originais nunca são alteradas:
    os ajustes aparecem em "Marcações tratadas".
  </div>
`;
}

/** Estilo A4 do espelho (também usado pelos outros documentos do sistema). */
export const ESPELHO_CSS = `
  @page { size: A4; margin: 12mm 10mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; color: #0f1c2a; font-size: 8.5pt; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .topo { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #000f4b; }
  .logo { height: 40px; width: auto; display: block; }
  .doc { text-align: right; }
  .titulo { font-size: 15pt; font-weight: 800; color: #000f4b; letter-spacing: .4px; }
  .sub { color: #52606d; font-size: 8pt; margin-top: 2px; }
  .meta { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid #bcccdc; border-radius: 6px; margin-top: 8px; }
  .meta .campo { padding: 5px 8px; border-right: 1px solid #d9e2ec; }
  .meta .campo:last-child { border-right: 0; }
  .campo span { display: block; font-size: 6.5pt; font-weight: 700; color: #52606d; text-transform: uppercase; letter-spacing: .5px; }
  .campo b { font-size: 9pt; }
  section { border: 1px solid #bcccdc; border-radius: 6px; margin-top: 8px; }
  section > header { background: #f0f4f8; border-bottom: 1px solid #bcccdc; padding: 4px 8px; font-size: 7pt; font-weight: 700; color: #000f4b; text-transform: uppercase; letter-spacing: .6px; border-radius: 6px 6px 0 0; }
  .grade { display: grid; gap: 0; }
  .g4 { grid-template-columns: 2fr 1fr 1fr 1fr; }
  .g3 { grid-template-columns: 2fr 1fr 1fr; }
  .grade .campo { padding: 5px 8px; border-right: 1px solid #e4e9ee; border-bottom: 1px solid #e4e9ee; }
  .cheia { grid-column: 1 / -1; }
  h2 { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .6px; color: #000f4b; margin: 12px 0 5px; page-break-after: avoid; break-after: avoid; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #000f4b; color: #fff; font-size: 7pt; font-weight: 700; text-align: left; padding: 4px 4px; white-space: nowrap; }
  th.c { text-align: center; }
  td { border-bottom: 1px solid #d9e2ec; padding: 3px 4px; vertical-align: top; }
  tr:nth-child(even) td { background: #f6f8fa; }
  tr.folga td { color: #829ab1; }
  tr.alerta td.obs { color: #b45309; font-weight: 600; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .nowrap { white-space: nowrap; }
  .prev { font-size: 7.5pt; }
  .mc { text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .mc .hora { display: block; font-weight: 700; font-size: 8.5pt; }
  .mc small { display: block; font-size: 5.8pt; color: #829ab1; }
  .tag { display: inline-block; margin-left: 2px; padding: 0 2px; border: 1px solid #1d3a80; border-radius: 2px; font-size: 5.8pt; color: #1d3a80; vertical-align: 1px; }
  .obs { font-size: 7pt; }
  .muted { color: #829ab1; }
  .mono { font-family: "Courier New", monospace; font-size: 7.5pt; }
  .totais { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; }
  .totais div { padding: 5px 8px; border-right: 1px solid #e4e9ee; border-bottom: 1px solid #e4e9ee; }
  .totais b { display: block; font-size: 11pt; color: #000f4b; font-variant-numeric: tabular-nums; }
  .totais span { display: block; font-size: 6.5pt; color: #52606d; text-transform: uppercase; letter-spacing: .4px; font-weight: 700; }
  .totais i { display: block; font-style: normal; font-size: 6.3pt; color: #829ab1; }
  .lista td { font-size: 7.5pt; }
  .fech { margin: 0; padding-left: 16px; }
  .legenda { font-size: 6.8pt; color: #52606d; margin-top: 4px; line-height: 1.45; }
  .declara { margin-top: 12px; font-size: 8pt; page-break-inside: avoid; }
  .assin { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 30px; page-break-inside: avoid; }
  .assin div { border-top: 1px solid #0f1c2a; padding-top: 4px; text-align: center; font-size: 8pt; }
  .rodape { margin-top: 14px; border-top: 1px solid #d9e2ec; padding-top: 5px; font-size: 6.5pt; color: #52606d; line-height: 1.45; }
`;

/** Documento HTML completo, pronto para imprimir ou salvar em PDF, com uma ou mais partes (uma por funcionário). */
export function documentoHtml(titulo: string, partes: string[], cssExtra = ''): string {
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(titulo)}</title>
<style>${ESPELHO_CSS}
  .parte + .parte { page-break-before: always; break-before: page; }
${cssExtra}</style></head>
<body>${partes.map((p) => `<div class="parte">${p}</div>`).join('')}</body></html>`;
}

/** Espelho de ponto de um funcionário e período. */
export function espelhoHtml(e: EspelhoPeriodo): string {
  const periodo = e.from === e.to ? dataBR(e.from) : `${dataBR(e.from)} a ${dataBR(e.to)}`;
  return documentoHtml(`Espelho de ponto · ${e.base.employee.fullName} · ${periodo}`, [espelhoCorpo(e)]);
}
