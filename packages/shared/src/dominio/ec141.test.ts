import { describe, expect, it } from 'vitest';
import { checkWeeklySchedule, requiredRestDays, weeklyLimitHours } from './ec141.js';

describe('EC 141/2026 (fim da 6x1)', () => {
  it('limite semanal muda nas datas da transição', () => {
    expect(weeklyLimitHours('2026-12-15')).toBe(44);
    expect(weeklyLimitHours('2026-12-16')).toBe(42);
    expect(weeklyLimitHours('2027-12-15')).toBe(42);
    expect(weeklyLimitHours('2027-12-16')).toBe(40);
  });

  it('exige 2 folgas a partir de 16/12/2026', () => {
    expect(requiredRestDays('2026-12-15')).toBe(1);
    expect(requiredRestDays('2026-12-16')).toBe(2);
  });

  it('recusa escala 6x1 e semana acima do limite', () => {
    const h = (n: number) => n * 3600;
    expect(checkWeeklySchedule(5, h(40), '2026-12-17')).toEqual([]);
    expect(checkWeeklySchedule(5, h(42), '2026-12-17')).toEqual([]);
    expect(checkWeeklySchedule(6, h(40), '2026-12-17').map((i) => i.code)).toEqual(['too_few_rest_days']);
    expect(checkWeeklySchedule(5, h(44), '2026-12-17').map((i) => i.code)).toEqual(['too_many_hours']);
    expect(checkWeeklySchedule(5, h(42), '2027-12-16').map((i) => i.code)).toEqual(['too_many_hours']);
    // antes da emenda, 6x1 com 44 h era permitido
    expect(checkWeeklySchedule(6, h(44), '2026-12-15')).toEqual([]);
  });
});
