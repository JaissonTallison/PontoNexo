import type { NestExpressApplication } from '@nestjs/platform-express';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, ownerSql, PASSWORD, punchBody, scenario } from './helpers.js';

describe('aplicativo do funcionário (token) e EC 141/2026', () => {
  let app: NestExpressApplication;
  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => app.close());

  const http = () => request(app.getHttpServer());

  it('login do app devolve token, sem cookie, e o token marca o ponto sem CSRF', async () => {
    const s = await scenario(app, { cpfIndex: 3 });
    const login = await http().post('/api/auth/login').send({ email: s.employeeEmail, password: PASSWORD, client: 'app' });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie']).toBeUndefined();
    expect(typeof login.body.token).toBe('string');
    const auth = { authorization: `Bearer ${login.body.token}` };

    const me = await http().get('/api/auth/me').set(auth);
    expect(me.status).toBe(200);
    expect(me.body.active.role).toBe('employee');

    const punch = await http().post('/api/me/punches').set(auth).send(punchBody('clock_in', s.locationId));
    expect(punch.status).toBe(201);

    // token inválido não entra; depois de sair, o token deixa de valer
    expect((await http().get('/api/auth/me').set({ authorization: 'Bearer token-que-nao-existe-123456' })).status).toBe(401);
    expect((await http().post('/api/auth/logout').set(auth)).status).toBe(200);
    expect((await http().get('/api/auth/me').set(auth)).status).toBe(401);
  });

  it('sessão do app é renovada a cada uso: o funcionário não é deslogado no meio do mês', async () => {
    const s = await scenario(app, { cpfIndex: 6 });
    const login = await http().post('/api/auth/login').send({ email: s.employeeEmail, password: PASSWORD, client: 'app' });
    const hash = createHash('sha256').update(login.body.token as string).digest('hex');
    const sql = ownerSql();
    try {
      // faltam 2 dias para vencer e o último uso foi há 1 hora
      await sql`update sessions set expires_at = now() + interval '2 days', last_seen_at = now() - interval '1 hour' where token_hash = ${hash}`;
      expect((await http().get('/api/auth/me').set({ authorization: `Bearer ${login.body.token}` })).status).toBe(200);
      const [row] = await sql<{ days: number }[]>`select extract(epoch from (expires_at - now())) / 86400 as days from sessions where token_hash = ${hash}`;
      expect(Number(row!.days)).toBeGreaterThan(29);
    } finally {
      await sql.end();
    }
  });

  it('cookie continua exigindo o cabeçalho anti-CSRF mesmo com Authorization', async () => {
    const s = await scenario(app, { cpfIndex: 4 });
    const res = await s.employee.agent.post('/api/me/punches').set({ authorization: 'Bearer qualquer-coisa-123456789012' }).send(punchBody('clock_in', s.locationId));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF');
  });

  it('recusa escala 6x1 e contrato acima do limite semanal vigente', async () => {
    const s = await scenario(app, { cpfIndex: 5 });
    const seisDias = await s.owner.post('/schedules', {
      name: 'Seg a sáb',
      kind: 'weekly',
      days: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '08:00', end: '14:40', breakMinutes: 0 })),
    });
    expect(seisDias.status).toBe(422);
    expect(seisDias.body.fields.days).toMatch(/2 dias de folga/);

    const contrato = await s.owner.post(`/employees/${s.employeeId}/contracts`, {
      startDate: '2026-12-20',
      regime: 'full_time',
      weeklyHours: 44,
      residesAtWorkplace: false,
      breakReductionAgreement: false,
      compensation: 'none',
      travelAgreement: false,
    });
    expect(contrato.status).toBe(422);
    expect(contrato.body.fields.weeklyHours).toMatch(/42 h/);
  });

  it('não existe mais convite de gestor ou contador', async () => {
    const s = await scenario(app, { cpfIndex: 6 });
    expect((await s.owner.post('/users/invite', { name: 'Gestor', email: 'g@x.local', role: 'employer_manager' })).status).toBe(404);
  });
});
