import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, punchBody, scenario, setClock, type Scenario } from './helpers.js';

/** Espelho de ponto do período (dia, semana, mês) para o funcionário guardar, enviar ou imprimir. */
describe('espelho de ponto em documento', () => {
  let app: NestExpressApplication;
  let s: Scenario;
  beforeAll(async () => {
    app = await bootApp();
    s = await scenario(app, { cpfIndex: 9 });
    const dia = [
      ['2026-11-03T08:00:00', 'clock_in'],
      ['2026-11-03T12:00:00', 'break_start'],
      ['2026-11-03T13:00:00', 'break_end'],
      ['2026-11-03T17:00:00', 'clock_out'],
    ] as const;
    for (const [at, type] of dia) {
      setClock(app, at);
      const r = await s.employee.post('/me/punches', punchBody(type, s.locationId));
      expect(r.status, JSON.stringify(r.body)).toBe(201);
    }
  });
  afterEach(() => setClock(app, null));
  afterAll(async () => app.close());

  it('gera o documento do dia com identificação, horário contratual, marcações e totais', async () => {
    const res = await s.employee.get('/me/timesheet/document?from=2026-11-03&to=2026-11-03');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    const html = res.text;
    expect(html).toContain('ESPELHO DE PONTO');
    expect(html).toContain('Maria Fictícia');
    expect(html).toContain('Titular de Teste');
    expect(html).toContain('<span>Data de admissão</span><b>01/01/2026</b>');
    expect(html).toContain('data:image/svg+xml;base64,');
    expect(html).toContain('NSR ');
    expect(html).toContain('Seg a Sex: 08:00 às 17:00, intervalo de 60 min');
    for (const h of ['08:00', '12:00', '13:00', '17:00']) expect(html).toContain(h);
    expect(html).toContain('<b>08:00</b><span>Horas trabalhadas</span>');
    expect(html).toContain('Portaria MTP 671/2021, art. 84');
    expect(html).toContain('Portaria MTP 671/2021');
  });

  it('junta semanas que atravessam o mês e recusa período longo demais', async () => {
    const semana = await s.employee.get('/me/timesheet/document?from=2026-10-26&to=2026-11-03');
    expect(semana.status).toBe(200);
    expect(semana.text).toContain('26/10/2026 a 03/11/2026');
    const longo = await s.employee.get('/me/timesheet/document?from=2026-01-01&to=2026-06-30');
    expect(longo.status).toBe(422);
  });

  it('o empregador gera o mesmo documento pelo painel', async () => {
    const res = await s.owner.get(`/timesheets/${s.employeeId}/document?from=2026-11-01&to=2026-11-30`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('01/11/2026 a 30/11/2026');
  });
});
