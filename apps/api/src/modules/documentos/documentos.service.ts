import { Inject, Injectable } from '@nestjs/common';
import { addDays, localToInstant, type ReceiptView } from '@pontonexo/shared';
import { and, asc, desc, eq, gte, isNull, lt } from 'drizzle-orm';
import { notFound, unprocessable } from '../../common/errors.js';
import { TenantDb } from '../../common/tenant.js';
import { ENV } from '../../common/tokens.js';
import type { Env } from '../../config/env.js';
import { employees, employers, employmentContracts, jobRoles, punchRecords, receipts } from '../../db/schema.js';
import { punchViews, receiptView } from '../registrador/punch-views.js';
import { PunchService } from '../registrador/punch.service.js';
import { documentoHtml, espelhoCorpo } from '../tratamento/espelho-html.js';
import { TimesheetService } from '../tratamento/timesheet.service.js';
import { ACORDO_CSS, acordoCorpo, temAcordo } from './acordos-html.js';
import { RELATORIO_CSS, relatorioCorpo } from './relatorio-html.js';

/** Limite de comprovantes num PDF só (cerca de 2 meses de um funcionário com 4 marcações por dia). */
const MAX_RECEIPTS = 400;

/** Documentos do empregador, no formato para imprimir ou salvar em PDF. */
@Injectable()
export class DocumentosService {
  constructor(
    private readonly tenant: TenantDb,
    private readonly timesheets: TimesheetService,
    private readonly punches: PunchService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Um funcionário, ou todos os ativos quando não vier o id. */
  private async alvo(employerId: string, employeeId: string | undefined): Promise<Array<{ id: string; fullName: string }>> {
    return this.tenant.run(employerId, async (tx) => {
      const conds = [eq(employees.employerId, employerId)];
      if (employeeId) conds.push(eq(employees.id, employeeId));
      else conds.push(eq(employees.status, 'active'));
      const rows = await tx.select({ id: employees.id, fullName: employees.fullName }).from(employees).where(and(...conds)).orderBy(asc(employees.fullName));
      if (!rows.length) throw notFound('Funcionário');
      return rows;
    });
  }

  /** Espelho de ponto do período: um funcionário ou todos, cada um começando numa página. */
  async espelhos(employerId: string, from: string, to: string, employeeId?: string): Promise<string> {
    const lista = await this.alvo(employerId, employeeId);
    const partes: string[] = [];
    for (const e of lista) partes.push(espelhoCorpo(await this.timesheets.period(employerId, e.id, from, to, this.env.APP_VERSION)));
    const titulo = lista.length === 1 ? `Espelho de ponto · ${lista[0]!.fullName}` : 'Espelhos de ponto';
    return documentoHtml(`${titulo} · ${from} a ${to}`, partes);
  }

  /** Relatório de marcações (originais, com NSR, local, distância e origem) de um funcionário ou de todos. */
  async relatorio(employerId: string, timezone: string, from: string, to: string, employeeId?: string): Promise<string> {
    const lista = await this.alvo(employerId, employeeId);
    const integrity = await this.punches.verifyChain(employerId);
    const partes: string[] = [];
    for (const e of lista) {
      const espelho = await this.timesheets.period(employerId, e.id, from, to, this.env.APP_VERSION);
      const punches = await this.tenant.run(employerId, async (tx) => {
        const rows = await tx
          .select()
          .from(punchRecords)
          .where(and(eq(punchRecords.employeeId, e.id), gte(punchRecords.serverTime, localToInstant(from, '00:00', timezone)), lt(punchRecords.serverTime, localToInstant(addDays(to, 1), '00:00', timezone))))
          .orderBy(asc(punchRecords.nsr));
        return punchViews(tx, rows);
      });
      partes.push(relatorioCorpo({ espelho, punches, integrity }));
    }
    return documentoHtml(`Relatório de marcações · ${from} a ${to}`, partes, RELATORIO_CSS);
  }

  /** Comprovantes assinados das marcações do período, um por página, num PDF só. */
  async comprovantes(employerId: string, timezone: string, from: string, to: string, employeeId?: string): Promise<ReceiptView[]> {
    await this.alvo(employerId, employeeId);
    return this.tenant.run(employerId, async (tx) => {
      const conds = [eq(punchRecords.employerId, employerId), gte(punchRecords.serverTime, localToInstant(from, '00:00', timezone)), lt(punchRecords.serverTime, localToInstant(addDays(to, 1), '00:00', timezone))];
      if (employeeId) conds.push(eq(punchRecords.employeeId, employeeId));
      const rows = await tx.select({ r: receipts }).from(receipts).innerJoin(punchRecords, eq(punchRecords.id, receipts.punchRecordId)).where(and(...conds)).orderBy(asc(punchRecords.nsr)).limit(MAX_RECEIPTS + 1);
      if (rows.length > MAX_RECEIPTS) throw unprocessable('TOO_MANY', `São mais de ${MAX_RECEIPTS} comprovantes. Escolha um período menor ou um funcionário.`);
      return rows.map((x) => receiptView(x.r));
    });
  }

  /** Acordo escrito com as cláusulas que o contrato vigente do funcionário prevê. */
  async acordo(employerId: string, employeeId: string): Promise<string> {
    const dados = await this.tenant.run(employerId, async (tx) => {
      const [employer] = await tx.select().from(employers).where(eq(employers.id, employerId));
      const [emp] = await tx
        .select({ fullName: employees.fullName, cpf: employees.cpf, jobRole: jobRoles.name })
        .from(employees)
        .leftJoin(jobRoles, eq(jobRoles.id, employees.jobRoleId))
        .where(and(eq(employees.id, employeeId), eq(employees.employerId, employerId)));
      const [contract] = await tx
        .select()
        .from(employmentContracts)
        .where(and(eq(employmentContracts.employeeId, employeeId), isNull(employmentContracts.endDate)))
        .orderBy(desc(employmentContracts.startDate))
        .limit(1);
      return { employer, emp, contract };
    });
    const { employer, emp, contract } = dados;
    if (!employer || !emp) throw notFound('Funcionário');
    if (!contract) throw unprocessable('NO_CONTRACT', 'Este funcionário não tem contrato vigente.');
    const c = {
      startDate: contract.startDate,
      regime: contract.regime,
      weeklyMinutes: contract.weeklyMinutes,
      compensation: contract.compensation,
      breakReductionAgreement: contract.breakReductionAgreement,
      travelAgreement: contract.travelAgreement,
      writtenAgreementRef: contract.writtenAgreementRef,
    };
    if (!temAcordo(c)) {
      throw unprocessable('NO_AGREEMENT', 'O contrato deste funcionário não prevê acordo escrito (compensação de horas, 12 × 36, viagem ou intervalo reduzido). Marque no contrato, em Funcionários, se houver.');
    }
    const address = [employer.addressLine, [employer.city, employer.state].filter(Boolean).join('/')].filter(Boolean).join(', ') || null;
    return documentoHtml(
      `Acordo escrito · ${emp.fullName}`,
      [acordoCorpo({ employer: { name: employer.legalName, cpf: employer.documentCpf, address }, employee: { fullName: emp.fullName, cpf: emp.cpf, jobRole: emp.jobRole }, contract: c, systemVersion: this.env.APP_VERSION })],
      ACORDO_CSS,
    );
  }
}
