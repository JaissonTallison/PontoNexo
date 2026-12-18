/**
 * Emenda Constitucional 141/2026 (fim da escala 6x1), publicada em 16/10/2026.
 * Vale também para o trabalho doméstico (CF, art. 7º, § 1º; Decreto 13.173/2026).
 *
 * - Jornada normal: até 8 h por dia; por semana, 44 h até 15/12/2026, 42 h de 16/12/2026
 *   a 15/12/2027 e 40 h a partir de 16/12/2027 (art. 6º da EC).
 * - Repouso semanal remunerado de 2 dias a partir de 16/12/2026, um deles de preferência
 *   no domingo. As folgas podem ser seguidas ou alternadas (Portaria MTE 2.041/2026).
 * - Sem redução de salário. A 12x36 continua permitida (média mensal dentro do limite).
 *
 * Datas no formato ISO (AAAA-MM-DD) do fuso do empregador. Revisão jurídica antes do uso oficial.
 */

export interface WeeklyLimitStage {
  /** primeiro dia em que o limite vale */
  from: string;
  hours: number;
  restDays: number;
  label: string;
}

export const EC141_STAGES: readonly WeeklyLimitStage[] = [
  { from: '0000-01-01', hours: 44, restDays: 1, label: 'Até 15/12/2026: 44 h por semana e 1 folga' },
  { from: '2026-12-16', hours: 42, restDays: 2, label: 'De 16/12/2026 a 15/12/2027: 42 h por semana e 2 folgas (EC 141/2026)' },
  { from: '2027-12-16', hours: 40, restDays: 2, label: 'A partir de 16/12/2027: 40 h por semana e 2 folgas (EC 141/2026)' },
];

export function weeklyLimitStage(date: string): WeeklyLimitStage {
  let stage = EC141_STAGES[0]!;
  for (const s of EC141_STAGES) if (date >= s.from) stage = s;
  return stage;
}

/** Limite de horas normais por semana na data. */
export const weeklyLimitHours = (date: string): number => weeklyLimitStage(date).hours;

/** Dias de folga semanal exigidos na data. */
export const requiredRestDays = (date: string): number => weeklyLimitStage(date).restDays;

export const DAILY_LIMIT_HOURS = 8;

export interface WeeklyScheduleIssue {
  code: 'too_many_hours' | 'too_few_rest_days';
  message: string;
}

/**
 * Confere uma escala semanal (dias de trabalho e segundos previstos na semana) contra a regra
 * vigente na data. Devolve os problemas encontrados, em linguagem simples.
 */
export function checkWeeklySchedule(workDays: number, weeklySeconds: number, date: string): WeeklyScheduleIssue[] {
  const stage = weeklyLimitStage(date);
  const issues: WeeklyScheduleIssue[] = [];
  if (weeklySeconds > stage.hours * 3600) {
    issues.push({ code: 'too_many_hours', message: `A semana passa de ${stage.hours} h. Pela regra atual o limite é ${stage.hours} h por semana.` });
  }
  if (7 - workDays < stage.restDays) {
    issues.push({
      code: 'too_few_rest_days',
      message: stage.restDays === 2 ? 'A semana precisa de 2 dias de folga (fim da escala 6x1, EC 141/2026). Trabalhe no máximo 5 dias.' : 'A semana precisa de pelo menos 1 dia de folga.',
    });
  }
  return issues;
}
