import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, HOME, punchBody, scenario, setClock, type Scenario } from './helpers.js';

/** Regra do empregador: o ponto só é aceito dentro da área do local, no raio que ele definir. */
describe('presença no local', () => {
  let app: NestExpressApplication;
  let s: Scenario;
  beforeAll(async () => {
    app = await bootApp();
    s = await scenario(app, { cpfIndex: 3 });
    expect((await s.owner.put('/employer/punch-rule', { requirePresence: true })).status).toBe(200);
    // raio de 3 m, como o empregador pode escolher
    const fence = await s.owner.post(`/locations/${s.locationId}/geofences`, { ...HOME, radiusM: 3, validFrom: '2026-01-01' });
    expect(fence.status, JSON.stringify(fence.body)).toBe(201);
  });
  afterEach(() => setClock(app, null));
  afterAll(async () => app.close());

  const punch = (extra: Record<string, unknown>, locationId: string | null = s.locationId) => s.employee.post('/me/punches', punchBody('clock_in', locationId, extra));

  it('o empregador vê e muda a regra; o app recebe a regra no contexto', async () => {
    expect((await s.owner.get('/employer')).body.requirePresence).toBe(true);
    expect((await s.employee.get('/me/punch-context')).body.requirePresence).toBe(true);
  });

  it('recusa fora da área, mesmo com justificativa, e explica a distância', async () => {
    setClock(app, '2026-10-07T08:00:00');
    // ~44 m ao norte, precisão de 5 m
    const res = await punch({ position: { lat: HOME.lat + 0.0004, lng: HOME.lng, accuracyM: 5 }, justification: 'Estou chegando agora' });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('OUTSIDE_AREA');
    expect(res.body.radiusM).toBe(3);
    expect(res.body.message).toContain('3 m');
  });

  it('recusa sem localização ou com sinal fraco demais', async () => {
    setClock(app, '2026-10-07T08:01:00');
    expect((await punch({ positionOutcome: 'denied', position: null, justification: 'sem GPS aqui' })).body.code).toBe('OUTSIDE_AREA');
    expect((await punch({ position: { lat: HOME.lat, lng: HOME.lng, accuracyM: 120 } })).body.code).toBe('OUTSIDE_AREA');
  });

  it('recusa "outro lugar" (local não autorizado)', async () => {
    setClock(app, '2026-10-07T08:02:00');
    const res = await punch({ justification: 'Estou em outro endereço' }, null);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('LOCATION_NOT_ALLOWED');
  });

  it('aceita a poucos metros, dentro da margem do GPS, sem pedir justificativa', async () => {
    setClock(app, '2026-10-07T08:03:00');
    // ~6 m do centro com precisão de 5 m: cabe no raio de 3 m
    const res = await punch({ position: { lat: HOME.lat + 0.000054, lng: HOME.lng, accuracyM: 5 } });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.punch.geoStatus).toBe('inside');
    const codes = res.body.punch.alerts.map((a: { code: string }) => a.code);
    expect(codes).not.toContain('outside_geofence');
    expect(codes).not.toContain('low_accuracy');
  });

  it('com a regra desligada, volta a aceitar fora com justificativa', async () => {
    await s.owner.put('/employer/punch-rule', { requirePresence: false });
    setClock(app, '2026-10-07T12:00:00');
    const res = await s.employee.post('/me/punches', punchBody('break_start', s.locationId, { position: { lat: HOME.lat + 0.01, lng: HOME.lng, accuracyM: 10 }, justification: 'Fui ao mercado da família' }));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.punch.geoStatus).toBe('outside');
  });
});
