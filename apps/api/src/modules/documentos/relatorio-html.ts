import { ALERT_LABEL, formatLocalDateTime, GEO_STATUS_LABEL, PUNCH_TYPE_LABEL, TREATMENT_KIND_LABEL, type PunchView } from '@pontonexo/shared';
import { dataBR, esc, type EspelhoPeriodo } from '../tratamento/espelho-html.js';
import { LOGO_HORIZONTAL_SVG } from '../tratamento/marca.js';

/** Página em paisagem: a tabela de marcações tem muitas colunas. */
export const RELATORIO_CSS = `
  @page { size: A4 landscape; margin: 10mm; }
  .rel td { font-size: 7.5pt; }
  .rel .nsr { font-family: "Courier New", monospace; font-size: 7.5pt; white-space: nowrap; }
  .rel tr.desc td { color: #829ab1; text-decoration: line-through; }
  .rel tr.desc td.sit { text-decoration: none; color: #b45309; font-weight: 700; }
  .ok { color: #0f766e; font-weight: 700; }
  .ruim { color: #b42318; font-weight: 700; }
`;

export interface RelatorioEntrada {
  espelho: EspelhoPeriodo;
  punches: PunchView[];
  integrity: { valid: boolean; checked: number };
}

function localizacao(p: PunchView): string {
  const partes = [GEO_STATUS_LABEL[p.geoStatus]];
  if (p.distanceM !== null) partes.push(`${p.distanceM < 1000 ? `${p.distanceM} m` : `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: p.distanceM < 10_000 ? 1 : 0 }).format(p.distanceM / 1000)} km`} do local`);
  if (p.accuracyM !== null) partes.push(`precisão ${Math.round(p.accuracyM)} m`);
  return partes.join(' · ');
}

/**
 * Relatório de marcações de um funcionário: todas as marcações originais do período, na ordem do NSR, com hora,
 * local, distância, origem, situação (válida ou desconsiderada) e ocorrências; depois as marcações incluídas por ajuste.
 * Serve para conferência, fiscalização ou perícia (a cadeia de hash é verificada na emissão).
 */
export function relatorioCorpo({ espelho: e, punches, integrity }: RelatorioEntrada): string {
  const t = e.base;
  const tz = t.timezone;
  const periodo = e.from === e.to ? dataBR(e.from) : `${dataBR(e.from)} a ${dataBR(e.to)}`;
  const campo = (rotulo: string, valor: string) => `<div class="campo"><span>${rotulo}</span><b>${valor}</b></div>`;
  const ordenadas = [...punches].sort((a, b) => a.nsr - b.nsr);

  const linhas = ordenadas
    .map((p) => {
      const ocorr = p.alerts.map((a) => `${ALERT_LABEL[a.code]}${a.detail ? ` (${a.detail})` : ''}`);
      if (p.justification) ocorr.unshift(`Justificativa: "${p.justification}"`);
      const origem = p.origin === 'online' ? 'Online' : `Sem internet${p.receivedAt ? `, recebida ${formatLocalDateTime(p.receivedAt, tz)}` : ''}`;
      return `<tr class="${p.disregarded ? 'desc' : ''}">
        <td class="nsr">${String(p.nsr).padStart(9, '0')}</td>
        <td class="nowrap">${formatLocalDateTime(p.serverTime, tz, true)}</td>
        <td>${esc(PUNCH_TYPE_LABEL[p.type])}</td>
        <td>${esc(p.locationName ?? 'Outro local')}</td>
        <td>${esc(localizacao(p))}</td>
        <td>${esc(origem)}</td>
        <td class="sit nowrap">${p.disregarded ? 'Desconsiderada (D)' : 'Válida'}</td>
        <td class="mono">${esc(p.receiptCode)}</td>
        <td class="obs">${esc(ocorr.join('; '))}</td>
      </tr>`;
    })
    .join('');

  const inclusoes = e.treatments.filter((x) => x.kind !== 'disregard');
  const tratadas = inclusoes.length
    ? `<table class="lista"><thead><tr><th>Tipo</th><th>Marcação ou data</th><th>Motivo</th><th>Aprovado por</th><th>Em</th></tr></thead><tbody>${inclusoes
        .map(
          (x) => `<tr><td>${esc(TREATMENT_KIND_LABEL[x.kind])}</td><td class="nowrap">${
            x.absenceDate ? dataBR(x.absenceDate) : x.effectiveTime ? `${x.punchType ? esc(PUNCH_TYPE_LABEL[x.punchType]) : ''} ${formatLocalDateTime(x.effectiveTime, tz)}` : '–'
          }</td><td>${esc(x.reason)}</td><td>${esc(x.createdByName)}</td><td class="nowrap">${formatLocalDateTime(x.createdAt, tz)}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : '<p class="muted">Nenhuma marcação incluída ou ausência abonada no período.</p>';

  return `
  <div class="topo">
    <img class="logo" src="${LOGO_HORIZONTAL_SVG}" alt="PontoNexo" />
    <div class="doc">
      <div class="titulo">RELATÓRIO DE MARCAÇÕES</div>
      <div class="sub">Registros originais na ordem do NSR, com localização e origem</div>
    </div>
  </div>
  <div class="meta">
    ${campo('Período', esc(periodo))}
    ${campo('Emitido em', esc(formatLocalDateTime(e.generatedAt, tz, true)))}
    ${campo('Integridade dos registros', integrity.valid ? `<span class="ok">Cadeia verificada (${integrity.checked} registros)</span>` : '<span class="ruim">Falha na verificação: avise o suporte</span>')}
  </div>
  <section>
    <header>Empregador e trabalhador</header>
    <div class="grade g4">
      ${campo('Empregador', esc(t.employer.name))}
      ${campo('CPF do empregador', esc(t.employer.document))}
      ${campo('Trabalhador', esc(t.employee.fullName))}
      ${campo('CPF do trabalhador', esc(t.employee.cpf))}
    </div>
  </section>

  <h2>Marcações registradas (${ordenadas.length})</h2>
  <table class="rel">
    <thead><tr><th>NSR</th><th>Data e hora</th><th>Marcação</th><th>Local</th><th>Localização no momento</th><th>Origem</th><th>Situação</th><th>Comprovante</th><th>Justificativa e ocorrências</th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="9" class="muted">Nenhuma marcação no período.</td></tr>'}</tbody>
  </table>
  <p class="legenda">
    Hora oficial do servidor (fuso ${esc(tz)}). Marcação feita sem internet vale pela hora do toque informada pelo celular; a hora em que o servidor recebeu aparece em "Origem".
    Marcação desconsiderada continua guardada e aparece riscada. O código do comprovante pode ser conferido na página pública de verificação.
  </p>

  <h2>Marcações incluídas e ausências abonadas (ajustes aprovados pelas duas partes)</h2>
  ${tratadas}

  <div class="rodape">
    Registros imutáveis: cada marcação tem número sequencial (NSR), hash encadeado ao registro anterior e comprovante com assinatura eletrônica do sistema.
    Documento gerado pelo PontoNexo ${esc(e.systemVersion)} (LC 150/2015, art. 12; sem certificação REP-P).
  </div>`;
}
