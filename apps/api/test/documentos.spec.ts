import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, punchBody, scenario, setClock, type Scenario } from './helpers.js';

/** Documentos do empregador: espelho de todos, relatório de marcações, comprovantes em PDF e acordo escrito. */
describe('documentos do empregador', () => {
  let app: NestExpressApplication;
  let s: Scenario;
  beforeAll(async () => {
    app = await bootApp();
    s = await scenario(app, { cpfIndex: 11, compensation: 'lc150_bank' });
    for (const [at, type] of [
      ['2026-11-04T08:00:00', 'clock_in'],
      ['2026-11-04T12:00:00', 'break_start'],
      ['2026-11-04T13:00:00', 'break_end'],
      ['2026-11-04T17:00:00', 'clock_out'],
    ] as const) {
      setClock(app, at);
      expect((await s.employee.post('/me/punches', punchBody(type, s.locationId))).status).toBe(201);
    }
  });
  afterEach(() => setClock(app, null));
  afterAll(async () => app.close());

  it('espelho de todos os funcionários, com o logo e sem scripts', async () => {
    const res = await s.owner.get('/documents/timesheets?from=2026-11-01&to=2026-11-30');
    expect(res.status, res.text).toBe(200);
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.text).toContain('ESPELHO DE PONTO');
    expect(res.text).toContain('data:image/svg+xml;base64,');
  });

  it('relatório de marcações com NSR, origem e integridade verificada', async () => {
    const res = await s.owner.get(`/documents/punches?from=2026-11-04&to=2026-11-04&employeeId=${s.employeeId}`);
    expect(res.status, res.text).toBe(200);
    expect(res.text).toContain('RELATÓRIO DE MARCAÇÕES');
    expect(res.text).toContain('Marcações registradas (4)');
    expect(res.text).toContain('Cadeia verificada');
    expect(res.text).toContain('Online');
  });

  it('comprovantes do período num PDF só', async () => {
    const res = await s.owner.get('/documents/receipts.pdf?from=2026-11-04&to=2026-11-04').buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(Buffer.from(res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('acordo escrito com a cláusula de compensação do contrato', async () => {
    const res = await s.owner.get(`/documents/agreements/${s.employeeId}`);
    expect(res.status, res.text).toBe(200);
    expect(res.text).toContain('ACORDO ESCRITO');
    expect(res.text).toContain('Compensação de horas (LC 150/2015, art. 2º, §§ 4º a 6º)');
    expect(res.text).toContain('40 (quarenta) horas');
  });

  it('o funcionário não acessa os documentos do empregador', async () => {
    expect((await s.employee.get('/documents/timesheets?from=2026-11-01&to=2026-11-30')).status).toBe(403);
  });
});
