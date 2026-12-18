import { firstName, renderEmail } from '../../common/email-template.js';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { maskCpf, ROLE_LABEL, type RoleCode } from '@pontonexo/shared';
import type { z } from 'zod';
import type { employerUpdateSchema, punchRuleSchema } from '@pontonexo/shared';
import type { Env } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { employers, userRoles, users } from '../../db/schema.js';
import { AuditService } from '../../common/audit.service.js';
import type { EmployerScope } from '../../common/auth/decorators.js';
import { conflict, forbidden, notFound } from '../../common/errors.js';
import type { RequestMeta } from '../../common/http.js';
import { MailService } from '../../common/mail.service.js';
import { TenantDb } from '../../common/tenant.js';
import { DB, ENV } from '../../common/tokens.js';
import { changedFields } from '../../common/util.js';
import { AuthService } from '../auth/auth.service.js';

@Injectable()
export class EmployerService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly tenant: TenantDb,
    private readonly audit: AuditService,
    private readonly authService: AuthService,
    private readonly mail: MailService,
  ) {}

  async get(scope: EmployerScope) {
    return this.tenant.run(scope.membership.employerId, async (tx) => {
      const [e] = await tx.select().from(employers).where(eq(employers.id, scope.membership.employerId));
      if (!e) throw notFound('Empregador');
      return {
        id: e.id,
        displayName: e.displayName,
        legalName: e.legalName,
        documentMasked: maskCpf(e.documentCpf),
        timezone: e.timezone,
        addressLine: e.addressLine,
        city: e.city,
        state: e.state,
        requirePresence: e.requirePresence,
      };
    });
  }

  async update(scope: EmployerScope, input: z.infer<typeof employerUpdateSchema>, meta: RequestMeta) {
    const id = scope.membership.employerId;
    await this.tenant.run(id, async (tx) => {
      const [before] = await tx.select().from(employers).where(eq(employers.id, id));
      if (!before) throw notFound('Empregador');
      const patch = { ...input, addressLine: input.addressLine ?? null, city: input.city ?? null, state: input.state ?? null };
      await tx.update(employers).set({ ...patch, updatedAt: new Date() }).where(eq(employers.id, id));
      await this.audit.record(tx, {
        employerId: id,
        category: 'privileged',
        action: 'employer.updated',
        actorUserId: scope.userId,
        entityType: 'employer',
        entityId: id,
        summary: 'Dados do empregador atualizados',
        ip: meta.ip,
        metadata: { fields: changedFields(before, patch) },
      });
    });
    return this.get(scope);
  }

  /** Regra para aceitar a marcação: só dentro da área do local, ou fora com justificativa. */
  async setPunchRule(scope: EmployerScope, input: z.infer<typeof punchRuleSchema>, meta: RequestMeta) {
    const id = scope.membership.employerId;
    await this.tenant.run(id, async (tx) => {
      await tx.update(employers).set({ requirePresence: input.requirePresence, updatedAt: new Date() }).where(eq(employers.id, id));
      await this.audit.record(tx, {
        employerId: id,
        category: 'privileged',
        action: 'employer.punch_rule',
        actorUserId: scope.userId,
        entityType: 'employer',
        entityId: id,
        summary: input.requirePresence ? 'Ponto passa a exigir presença na área do local' : 'Ponto fora da área passa a ser aceito com justificativa',
        ip: meta.ip,
        metadata: { requirePresence: input.requirePresence },
      });
    });
    return this.get(scope);
  }

  async sendAccessEmail(userId: string, email: string, name: string, needsPassword: boolean, employerName: string, roleLabel: string) {
    if (needsPassword) {
      const token = await this.authService.issueToken(userId, 'invite');
      const body = renderEmail(
        {
          preheader: `${employerName} liberou seu acesso. Crie sua senha para começar.`,
          title: 'Seu acesso está pronto',
          greeting: `Olá, ${firstName(name)}.`,
          paragraphs: [
            `${employerName} liberou seu acesso ao PontoNexo como ${roleLabel}.`,
            'Para começar, crie sua senha no botão abaixo. Depois é só entrar com este e-mail e a senha que você escolher.',
            ...(roleLabel === 'funcionário' ? ['Para marcar o ponto, instale o aplicativo PontoNexo no celular e entre com este e-mail e a sua senha.'] : []),
          ],
          button: { label: 'Criar minha senha', url: `${this.env.WEB_ORIGIN}/redefinir-senha?token=${token}&convite=1` },
          note: 'O link vale por 72 horas.',
          reason: `Você recebeu este e-mail porque ${employerName} cadastrou seu acesso. Se não esperava por ele, pode ignorar.`,
        },
        this.env.WEB_ORIGIN,
      );
      await this.mail.send({ to: email, subject: `Seu acesso ao PontoNexo · ${employerName}`, ...body });
    } else {
      const body = renderEmail(
        {
          preheader: `${employerName} liberou um novo acesso para você.`,
          title: 'Novo acesso liberado',
          greeting: `Olá, ${firstName(name)}.`,
          paragraphs: [
            `${employerName} liberou seu acesso ao PontoNexo como ${roleLabel}.`,
            roleLabel === 'funcionário' ? 'Abra o aplicativo PontoNexo no celular e entre com o e-mail e a senha que você já usa.' : 'Entre com o e-mail e a senha que você já usa.',
          ],
          button: { label: 'Entrar no PontoNexo', url: `${this.env.WEB_ORIGIN}/entrar` },
          reason: `Você recebeu este e-mail porque ${employerName} cadastrou seu acesso.`,
        },
        this.env.WEB_ORIGIN,
      );
      await this.mail.send({ to: email, subject: `Novo acesso no PontoNexo · ${employerName}`, ...body });
    }
  }

}
