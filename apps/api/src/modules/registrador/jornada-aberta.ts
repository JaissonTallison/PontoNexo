import { effectivePunches, localDate, STALE_SESSION_HOURS, stateAfter } from '@pontonexo/shared';
import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import type { Tx } from '../../db/client.js';
import { punchRecords, treatments, workSessions } from '../../db/schema.js';

/**
 * Acerta a jornada aberta depois de um ajuste aprovado.
 *
 * A marcação original nunca muda: o ajuste vira um tratamento (inclusão ou desconsideração). Só que o
 * próximo passo do app sai da jornada aberta, que só as marcações abrem e fecham. Sem este acerto, uma
 * entrada esquecida e aprovada continuava pedindo "Entrada" no app. Aqui a jornada passa a seguir as
 * marcações efetivas (originais não desconsideradas + inclusões) das últimas horas, a mesma regra do espelho.
 */
export async function syncOpenSession(tx: Tx, employerId: string, employeeId: string, timezone: string, now: Date) {
  const [open] = await tx
    .select()
    .from(workSessions)
    .where(and(eq(workSessions.employeeId, employeeId), inArray(workSessions.state, ['working', 'on_break'])))
    .limit(1);
  // a janela sempre cobre a jornada aberta inteira, mesmo que tenha começado há mais de 20 h
  const recent = now.getTime() - STALE_SESSION_HOURS * 3600_000;
  const since = new Date(open ? Math.min(open.startedAt.getTime(), recent) : recent);
  const originals = await tx
    .select({ id: punchRecords.id, type: punchRecords.type, at: punchRecords.serverTime })
    .from(punchRecords)
    .where(and(eq(punchRecords.employeeId, employeeId), gte(punchRecords.serverTime, since), lte(punchRecords.serverTime, now)));
  const disregarded = originals.length
    ? await tx
        .select({ id: treatments.punchRecordId })
        .from(treatments)
        .where(and(eq(treatments.kind, 'disregard'), inArray(treatments.punchRecordId, originals.map((o) => o.id))))
    : [];
  const inclusions = await tx
    .select({ id: treatments.id, type: treatments.punchType, at: treatments.effectiveTime })
    .from(treatments)
    .where(and(eq(treatments.employeeId, employeeId), eq(treatments.kind, 'inclusion'), gte(treatments.effectiveTime, since), lte(treatments.effectiveTime, now)));

  const timeline = effectivePunches(
    originals,
    new Set(disregarded.map((d) => d.id).filter((x): x is string => x !== null)),
    inclusions.flatMap((i) => (i.type && i.at ? [{ id: i.id, type: i.type, at: i.at }] : [])),
  );
  const last = timeline.at(-1);
  // sem nada na janela não há o que acertar: a jornada fica como está
  if (!last) return;
  const state = stateAfter(last.type);

  if (state === 'none') {
    if (open) await tx.update(workSessions).set({ state: 'closed', endedAt: last.at, updatedAt: now }).where(eq(workSessions.id, open.id));
    return;
  }
  const start = timeline.findLast((p) => p.type === 'clock_in')?.at ?? last.at;
  if (open) {
    await tx.update(workSessions).set({ state, startedAt: start, lastPunchAt: last.at, endedAt: null, updatedAt: now }).where(eq(workSessions.id, open.id));
  } else {
    await tx.insert(workSessions).values({ employerId, employeeId, referenceDate: localDate(start, timezone), state, startedAt: start, lastPunchAt: last.at });
  }
}
