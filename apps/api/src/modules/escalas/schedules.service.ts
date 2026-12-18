import { Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import {
  addDays,
  nationalHolidays,
  weeklyScheduledSeconds,
  type HolidayDef,
  type holidayCreateSchema,
  type ScheduleAssignment,
  type scheduleCreateSchema,
  type scheduleReviseSchema,
  type ScheduleDef,
} from '@pontonexo/shared';
import type { z } from 'zod';
import type { Tx } from '../../db/client.js';
import { employeeSchedules, holidays, workScheduleDays, workSchedules } from '../../db/schema.js';
import { AuditService } from '../../common/audit.service.js';
import type { EmployerScope } from '../../common/auth/decorators.js';
import { conflict, notFound } from '../../common/errors.js';
import { closedMonth } from '../tratamento/timesheet.service.js';
import type { RequestMeta } from '../../common/http.js';
import { TenantDb } from '../../common/tenant.js';

type ScheduleRow = typeof workSchedules.$inferSelect;
type DayRow = typeof workScheduleDays.$inferSelect;

const toDef = (s: ScheduleRow, days: DayRow[]): ScheduleDef => ({
  id: s.id,
  kind: s.kind,
  days: days.filter((d) => d.scheduleId === s.id).map((d) => ({ weekday: d.weekday, start: d.start, end: d.end, breakMinutes: d.breakMinutes })),
  cycleAnchorDate: s.cycleAnchorDate,
  cycleStart: s.cycleStart,
  cycleEnd: s.cycleEnd,
  cycleBreakMinutes: s.cycleBreakMinutes,
});

/** Atribuições e definições de escala do funcionário (para o cálculo do espelho). */
export async function loadScheduleContext(tx: Tx, employeeId: string): Promise<{ assignments: ScheduleAssignment[]; schedules: Map<string, ScheduleDef> }> {
  const asg = await tx.select().from(employeeSchedules).where(eq(employeeSchedules.employeeId, employeeId));
  const ids = [...new Set(asg.map((a) => a.scheduleId))];
  if (!ids.length) return { assignments: [], schedules: new Map() };
  const scheds = await tx.select().from(workSchedules).where(inArray(workSchedules.id, ids));
  const days = await tx.select().from(workScheduleDays).where(inArray(workScheduleDays.scheduleId, ids));
  return {
    assignments: asg.map((a) => ({ scheduleId: a.scheduleId, validFrom: a.validFrom, validTo: a.validTo })),
    schedules: new Map(scheds.map((s) => [s.id, toDef(s, days)])),
  };
}

/** Feriados nacionais (código) + do empregador (banco) no intervalo. */
export async function loadHolidays(tx: Tx, employerId: string, from: string, to: string): Promise<HolidayDef[]> {
  const years = new Set([Number(from.slice(0, 4)), Number(to.slice(0, 4))]);
  const national = [...years].flatMap((y) => nationalHolidays(y)).filter((h) => h.date >= from && h.date <= to);
  const own = await tx
    .select({ date: holidays.date, name: holidays.name })
    .from(holidays)
    .where(and(eq(holidays.employerId, employerId), gte(holidays.date, from), lte(holidays.date, to)));
  return [...national, ...own];
}

@Injectable()
export class SchedulesService {
  constructor(
    private readonly tenant: TenantDb,
    private readonly audit: AuditService,
  ) {}

  async list(scope: EmployerScope) {
    const { employerId } = scope.membership;
    return this.tenant.run(employerId, async (tx) => {
      const scheds = await tx.select().from(workSchedules).where(eq(workSchedules.employerId, employerId)).orderBy(asc(workSchedules.name));
      const days = scheds.length ? await tx.select().from(workScheduleDays).where(inArray(workScheduleDays.scheduleId, scheds.map((s) => s.id))) : [];
      return scheds.map((s) => {
        const def = toDef(s, days);
        return { ...def, name: s.name, notes: s.notes, active: s.active, weeklySeconds: weeklyScheduledSeconds(def), createdAt: s.createdAt.toISOString() };
      });
    });
  }

  /** Escalas não são editadas: cria-se uma nova e atribui-se com nova vigência, preservando o histórico. */
  async create(scope: EmployerScope, input: z.infer<typeof scheduleCreateSchema>, meta: RequestMeta) {
    const { employerId } = scope.membership;
    return this.tenant.run(employerId, async (tx) => {
      const id = await this.insertSchedule(tx, employerId, input);
      await this.audit.record(tx, { employerId, category: 'data', action: 'schedule.created', actorUserId: scope.userId, entityType: 'work_schedule', entityId: id, summary: `Escala "${input.name}" criada`, ip: meta.ip, metadata: { kind: input.kind } });
      return { id };
    });
  }

  /**
   * "Alterar escala": cria a versão nova e passa quem usava a antiga para ela a partir de validFrom.
   * O passado continua com a escala antiga (espelhos já emitidos não mudam) e a antiga é arquivada.
   */
  async revise(scope: EmployerScope, id: string, input: z.infer<typeof scheduleReviseSchema>, meta: RequestMeta) {
    const { employerId } = scope.membership;
    return this.tenant.run(employerId, async (tx) => {
      const [old] = await tx.select().from(workSchedules).where(and(eq(workSchedules.id, id), eq(workSchedules.employerId, employerId)));
      if (!old) throw notFound('Escala');
      const { validFrom, ...schedule } = input;
      const assigns = await tx
        .select()
        .from(employeeSchedules)
        .where(and(eq(employeeSchedules.scheduleId, id), or(isNull(employeeSchedules.validTo), gte(employeeSchedules.validTo, validFrom))));
      for (const a of assigns) {
        const desde = a.validFrom > validFrom ? a.validFrom : validFrom;
        if (await closedMonth(tx, a.employeeId, desde.slice(0, 7))) {
          throw conflict('CLOSED_MONTH', `O mês de ${desde.slice(5, 7)}/${desde.slice(0, 4)} já foi fechado para um funcionário desta escala. Escolha uma data num mês aberto.`);
        }
      }
      const newId = await this.insertSchedule(tx, employerId, schedule);
      for (const a of assigns) {
        if (a.validFrom >= validFrom) {
          await tx.update(employeeSchedules).set({ scheduleId: newId }).where(eq(employeeSchedules.id, a.id));
        } else {
          await tx.update(employeeSchedules).set({ validTo: addDays(validFrom, -1) }).where(eq(employeeSchedules.id, a.id));
          await tx.insert(employeeSchedules).values({ employerId, employeeId: a.employeeId, scheduleId: newId, validFrom, validTo: a.validTo, createdByUserId: scope.userId });
        }
      }
      await tx.update(workSchedules).set({ active: false }).where(eq(workSchedules.id, id));
      await this.audit.record(tx, {
        employerId,
        category: 'data',
        action: 'schedule.revised',
        actorUserId: scope.userId,
        entityType: 'work_schedule',
        entityId: newId,
        summary: `Escala "${old.name}" alterada a partir de ${validFrom}`,
        ip: meta.ip,
        metadata: { previousScheduleId: id, validFrom, employeesMoved: assigns.length },
      });
      return { id: newId, employeesMoved: new Set(assigns.map((a) => a.employeeId)).size };
    });
  }

  private async insertSchedule(tx: Tx, employerId: string, input: z.infer<typeof scheduleCreateSchema>): Promise<string> {
    const [s] = await tx
      .insert(workSchedules)
      .values({
        employerId,
        name: input.name,
        kind: input.kind,
        cycleAnchorDate: input.kind === 'cycle_12x36' ? (input.cycleAnchorDate ?? null) : null,
        cycleStart: input.kind === 'cycle_12x36' ? (input.cycleStart ?? null) : null,
        cycleEnd: input.kind === 'cycle_12x36' ? (input.cycleEnd ?? null) : null,
        cycleBreakMinutes: input.kind === 'cycle_12x36' ? (input.cycleBreakMinutes ?? 60) : null,
        notes: input.notes ?? null,
      })
      .returning({ id: workSchedules.id });
    if (!s) throw new Error('Escala não criada');
    if (input.kind === 'weekly' && input.days.length) {
      await tx.insert(workScheduleDays).values(input.days.map((d) => ({ employerId, scheduleId: s.id, ...d })));
    }
    return s.id;
  }

  async setActive(scope: EmployerScope, id: string, active: boolean, meta: RequestMeta) {
    const { employerId } = scope.membership;
    await this.tenant.run(employerId, async (tx) => {
      const res = await tx.update(workSchedules).set({ active }).where(and(eq(workSchedules.id, id), eq(workSchedules.employerId, employerId))).returning({ id: workSchedules.id });
      if (!res.length) throw notFound('Escala');
      await this.audit.record(tx, { employerId, category: 'data', action: active ? 'schedule.activated' : 'schedule.archived', actorUserId: scope.userId, entityType: 'work_schedule', entityId: id, summary: active ? 'Escala reativada' : 'Escala arquivada', ip: meta.ip });
    });
  }

  async listHolidays(scope: EmployerScope, year: number) {
    const { employerId } = scope.membership;
    return this.tenant.run(employerId, async (tx) => {
      const own = await tx
        .select()
        .from(holidays)
        .where(and(eq(holidays.employerId, employerId), gte(holidays.date, `${year}-01-01`), lte(holidays.date, `${year}-12-31`)));
      const list = [
        ...nationalHolidays(year).map((h) => ({ id: null, date: h.date, name: h.name, scope: 'national' as const, removable: false })),
        ...own.map((h) => ({ id: h.id, date: h.date, name: h.name, scope: h.scope, removable: true })),
      ];
      return list.sort((a, b) => a.date.localeCompare(b.date));
    });
  }

  async createHoliday(scope: EmployerScope, input: z.infer<typeof holidayCreateSchema>, meta: RequestMeta) {
    const { employerId } = scope.membership;
    return this.tenant.run(employerId, async (tx) => {
      const [h] = await tx.insert(holidays).values({ employerId, ...input, createdByUserId: scope.userId }).returning({ id: holidays.id });
      await this.audit.record(tx, { employerId, category: 'data', action: 'holiday.created', actorUserId: scope.userId, entityType: 'holiday', entityId: h!.id, summary: `Feriado ${input.date} "${input.name}" cadastrado`, ip: meta.ip });
      return { id: h!.id };
    });
  }

  async deleteHoliday(scope: EmployerScope, id: string, meta: RequestMeta) {
    const { employerId } = scope.membership;
    await this.tenant.run(employerId, async (tx) => {
      const [h] = await tx.delete(holidays).where(and(eq(holidays.id, id), eq(holidays.employerId, employerId))).returning();
      if (!h) throw notFound('Feriado');
      await this.audit.record(tx, { employerId, category: 'data', action: 'holiday.deleted', actorUserId: scope.userId, entityType: 'holiday', entityId: id, summary: `Feriado ${h.date} "${h.name}" removido`, ip: meta.ip });
    });
  }
}
