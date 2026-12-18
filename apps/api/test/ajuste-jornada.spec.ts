import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, punchBody, scenario, setClock, type Scenario } from './helpers.js';

const at = (local: string) => new Date(`${local}-03:00`).toISOString();

/**
 * Entrada esquecida: o funcionário pede a inclusão, o empregador aprova e o app tem que seguir para
 * o próximo passo (pausa ou saída). A marcação original nunca muda; quem muda é a jornada aberta.
 */
describe('ajuste aprovado acerta o próximo passo do app', () => {
  let app: NestExpressApplication;
  let s: Scenario;

  beforeAll(async () => {
    app = await bootApp();
    s = await scenario(app, { cpfIndex: 1 });
  });
  afterAll(async () => {
    setClock(app, null);
    await app.close();
  });

  it('entrada incluída por ajuste abre a jornada; abono de falta não mexe nela', async () => {
    setClock(app, '2026-09-15T09:00:00');
    const antes = await s.employee.get('/me/punch-context');
    expect(antes.body.allowedNext).toEqual(['clock_in']);

    const req = await s.employee.post('/corrections', { kind: 'include_punch', proposedType: 'clock_in', proposedTime: at('2026-09-15T08:00:00'), reason: 'Esqueci de marcar a entrada às 8h' });
    expect(req.status, JSON.stringify(req.body)).toBe(201);
    const ok = await s.owner.post(`/corrections/${req.body.id}/decide`, { decision: 'approve', reason: 'Confirmado' });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);

    const depois = await s.employee.get('/me/punch-context');
    expect(depois.body.state).toBe('working');
    expect(depois.body.allowedNext).toEqual(['break_start', 'clock_out']);
    expect(depois.body.includedToday).toEqual([expect.objectContaining({ type: 'clock_in', time: at('2026-09-15T08:00:00') })]);

    // o próximo toque é aceito na sequência
    setClock(app, '2026-09-15T12:00:00');
    const pausa = await s.employee.post('/me/punches', punchBody('break_start', s.locationId));
    expect(pausa.status, JSON.stringify(pausa.body)).toBe(201);

    // abono de outro dia aprovado no meio da pausa não fecha a jornada
    const abono = await s.employee.post('/corrections', { kind: 'justify_absence', absenceDate: '2026-09-14', reason: 'Consulta médica com atestado' });
    expect(abono.status, JSON.stringify(abono.body)).toBe(201);
    await s.owner.post(`/corrections/${abono.body.id}/decide`, { decision: 'approve', reason: 'Atestado conferido' });
    const fim = await s.employee.get('/me/punch-context');
    expect(fim.body.state).toBe('on_break');
  });
});
