import { CONTRACT_REGIME_LABEL, formatCpf, type ContractRegime, type CompensationRegime } from '@pontonexo/shared';
import { dataBR, esc } from '../tratamento/espelho-html.js';
import { LOGO_HORIZONTAL_SVG } from '../tratamento/marca.js';

export const ACORDO_CSS = `
  .acordo { font-size: 10pt; line-height: 1.55; }
  .acordo h3 { font-size: 9.5pt; color: #000f4b; margin: 14px 0 4px; text-transform: uppercase; letter-spacing: .4px; }
  .acordo p { margin: 4px 0; text-align: justify; }
  .acordo ol { margin: 4px 0; padding-left: 20px; }
  .acordo li { margin: 2px 0; text-align: justify; }
  .escolha { margin-top: 4px; }
  .testemunhas { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 30px; page-break-inside: avoid; }
  .testemunhas div { border-top: 1px solid #0f1c2a; padding-top: 4px; font-size: 8pt; }
  .aviso { margin-top: 14px; padding: 6px 8px; border: 1px solid #bcccdc; border-radius: 6px; font-size: 7.5pt; color: #52606d; }
`;

export interface AcordoEntrada {
  employer: { name: string; cpf: string; address: string | null };
  employee: { fullName: string; cpf: string; jobRole: string | null };
  contract: {
    startDate: string;
    regime: ContractRegime;
    weeklyMinutes: number;
    compensation: CompensationRegime;
    breakReductionAgreement: boolean;
    travelAgreement: boolean;
    writtenAgreementRef: string | null;
  };
  systemVersion: string;
}

/** O contrato tem algum acordo escrito previsto na LC 150/2015? */
export function temAcordo(c: AcordoEntrada['contract']): boolean {
  return c.compensation === 'lc150_bank' || c.regime === 'shift_12x36' || c.breakReductionAgreement || c.travelAgreement;
}

/**
 * Acordo escrito entre empregador e empregado doméstico com as cláusulas que o contrato prevê:
 * compensação de horas (art. 2º, §§ 4º a 6º), 12 × 36 (art. 10), viagem (art. 11) e redução do intervalo (art. 13).
 * É um modelo preenchido com os dados do cadastro, para imprimir, conferir e assinar.
 */
export function acordoCorpo(a: AcordoEntrada): string {
  const c = a.contract;
  const horas = c.weeklyMinutes / 60;
  const clausulas: Array<{ titulo: string; texto: string }> = [];

  if (c.compensation === 'lc150_bank') {
    clausulas.push({
      titulo: 'Compensação de horas (LC 150/2015, art. 2º, §§ 4º a 6º)',
      texto: `<p>Fica instituído o regime de compensação de horas: o excesso de horas trabalhadas em um dia poderá ser compensado com a diminuição em outro dia, dispensado o acréscimo de salário nos limites abaixo.</p>
      <ol>
        <li>As primeiras 40 (quarenta) horas mensais excedentes ao horário normal serão pagas como horas extraordinárias, com adicional de no mínimo 50% (cinquenta por cento), salvo se compensadas dentro do próprio mês.</li>
        <li>Dessas 40 horas poderão ser deduzidas, sem o correspondente pagamento, as horas não trabalhadas no mês em função de redução do horário normal ou de dia útil não trabalhado.</li>
        <li>O saldo de horas que exceder as 40 primeiras horas mensais será compensado no prazo máximo de 1 (um) ano.</li>
        <li>Na rescisão do contrato sem a compensação integral, as horas extras não compensadas serão pagas com base no valor do salário na data da rescisão.</li>
        <li>O saldo de horas é apurado pelo registro de ponto e informado ao empregado no espelho de ponto mensal.</li>
      </ol>`,
    });
  }
  if (c.regime === 'shift_12x36') {
    clausulas.push({
      titulo: 'Jornada 12 × 36 (LC 150/2015, art. 10)',
      texto: `<p>As partes ajustam o horário de trabalho de 12 (doze) horas seguidas por 36 (trinta e seis) horas ininterruptas de descanso, observados ou indenizados os intervalos para repouso e alimentação.</p>
      <p>A remuneração mensal pactuada abrange os pagamentos devidos pelo descanso semanal remunerado e pelo descanso em feriados, e consideram-se compensados os feriados e as prorrogações de trabalho noturno, quando houver.</p>`,
    });
  }
  if (c.breakReductionAgreement) {
    clausulas.push({
      titulo: 'Intervalo para repouso e alimentação (LC 150/2015, art. 13)',
      texto: `<p>O intervalo para repouso e alimentação, de no mínimo 1 (uma) hora e no máximo 2 (duas) horas, fica reduzido para 30 (trinta) minutos por este acordo prévio e escrito, a ser registrado no ponto (saída e volta do intervalo).</p>`,
    });
  }
  if (c.travelAgreement) {
    clausulas.push({
      titulo: 'Acompanhamento do empregador em viagem (LC 150/2015, art. 11)',
      texto: `<p>O empregado poderá acompanhar o empregador em viagem, condição que depende deste acordo escrito.</p>
      <ol>
        <li>Serão consideradas apenas as horas efetivamente trabalhadas no período da viagem, registradas no ponto, podendo as horas extraordinárias ser compensadas em outro dia, observado o art. 2º da LC 150/2015.</li>
        <li>A remuneração-hora do serviço em viagem será, no mínimo, 25% (vinte e cinco por cento) superior ao valor do salário-hora normal.</li>
        <li>Forma escolhida para esse acréscimo: <span class="escolha">( ) pagamento em folha &nbsp;&nbsp; ( ) conversão em acréscimo no banco de horas</span>.</li>
      </ol>`,
    });
  }

  const corpo = clausulas.map((x, i) => `<h3>Cláusula ${i + 1}ª · ${esc(x.titulo)}</h3>${x.texto}`).join('');
  const n = clausulas.length;

  return `
  <div class="topo">
    <img class="logo" src="${LOGO_HORIZONTAL_SVG}" alt="PontoNexo" />
    <div class="doc">
      <div class="titulo">ACORDO ESCRITO</div>
      <div class="sub">Empregador e empregado doméstico · LC 150/2015</div>
    </div>
  </div>

  <div class="acordo">
    <h3>Partes</h3>
    <p><b>EMPREGADOR:</b> ${esc(a.employer.name)}, CPF ${esc(formatCpf(a.employer.cpf))}${a.employer.address ? `, residente em ${esc(a.employer.address)}` : ', residente no endereço do local de trabalho'}.</p>
    <p><b>EMPREGADO:</b> ${esc(a.employee.fullName)}, CPF ${esc(formatCpf(a.employee.cpf))}${a.employee.jobRole ? `, na função de ${esc(a.employee.jobRole)}` : ''}, admitido em ${dataBR(c.startDate)}.</p>
    <p>Contrato: ${esc(CONTRACT_REGIME_LABEL[c.regime])}, jornada semanal de ${Number.isInteger(horas) ? horas : horas.toFixed(1)} horas. As partes celebram o presente acordo escrito, nos termos da Lei Complementar nº 150/2015, mediante as cláusulas seguintes.</p>
    ${corpo}
    <h3>Cláusula ${n + 1}ª · Registro e vigência</h3>
    <p>As horas trabalhadas serão registradas no ponto eletrônico (LC 150/2015, art. 12), e cada marcação gera comprovante ao empregado. Este acordo vale a partir da assinatura, por prazo indeterminado, e pode ser alterado ou encerrado por novo acordo escrito entre as partes.</p>
    ${c.writtenAgreementRef ? `<p class="muted">Referência anotada no cadastro: ${esc(c.writtenAgreementRef)}</p>` : ''}

    <p style="margin-top:18px">E, por estarem de acordo, assinam em 2 (duas) vias de igual teor.</p>
    <p class="declara">Local e data: ______________________________________________</p>
  </div>

  <div class="assin">
    <div>${esc(a.employer.name)}<br /><span class="muted">Empregador · CPF ${esc(formatCpf(a.employer.cpf))}</span></div>
    <div>${esc(a.employee.fullName)}<br /><span class="muted">Empregado · CPF ${esc(formatCpf(a.employee.cpf))}</span></div>
  </div>
  <div class="testemunhas">
    <div>Testemunha 1 · nome e CPF</div>
    <div>Testemunha 2 · nome e CPF</div>
  </div>

  <p class="aviso">Modelo preenchido pelo PontoNexo ${esc(a.systemVersion)} com os dados do cadastro e o texto da LC 150/2015. Confira os dados e, se tiver dúvida, revise com um contador ou advogado antes de assinar. Guarde uma via assinada com cada parte.</p>`;
}
