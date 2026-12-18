import { Controller, Get, Header, Param, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { documentQuery, idParam } from '@pontonexo/shared';
import type { Response } from 'express';
import { z } from 'zod';
import type { AuthContext } from '../../common/auth/context.js';
import { Auth, requireEmployer, RequirePermission } from '../../common/auth/decorators.js';
import { receiptsPdf } from '../registrador/receipt-pdf.js';
import { DocumentosService } from './documentos.service.js';

/** Documentos são só leitura: sem scripts, formulários ou recursos externos (só estilos e o logo embutidos). */
const DOCUMENT_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

@ApiTags('Documentos')
@Controller('documents')
export class DocumentosController {
  constructor(private readonly docs: DocumentosService) {}

  @RequirePermission('timesheets.read')
  @Get('timesheets')
  @Header('content-type', 'text/html; charset=utf-8')
  @Header('content-security-policy', DOCUMENT_CSP)
  timesheets(@Auth() auth: AuthContext, @Query({ schema: documentQuery }) q: z.infer<typeof documentQuery>) {
    return this.docs.espelhos(requireEmployer(auth).membership.employerId, q.from, q.to, q.employeeId);
  }

  @RequirePermission('punches.read')
  @Get('punches')
  @Header('content-type', 'text/html; charset=utf-8')
  @Header('content-security-policy', DOCUMENT_CSP)
  punches(@Auth() auth: AuthContext, @Query({ schema: documentQuery }) q: z.infer<typeof documentQuery>) {
    const { employerId, timezone } = requireEmployer(auth).membership;
    return this.docs.relatorio(employerId, timezone, q.from, q.to, q.employeeId);
  }

  @RequirePermission('punches.read')
  @Get('receipts.pdf')
  async receipts(@Auth() auth: AuthContext, @Query({ schema: documentQuery }) q: z.infer<typeof documentQuery>, @Res() res: Response) {
    const { employerId, timezone } = requireEmployer(auth).membership;
    const list = await this.docs.comprovantes(employerId, timezone, q.from, q.to, q.employeeId);
    const pdf = await receiptsPdf(list, `Comprovantes de ponto ${q.from} a ${q.to}`);
    res.setHeader('content-type', 'application/pdf');
    res.setHeader('content-disposition', `attachment; filename="comprovantes-ponto-${q.from}-a-${q.to}.pdf"`);
    res.send(pdf);
  }

  @RequirePermission('employees.read')
  @Get('agreements/:employeeId')
  @Header('content-type', 'text/html; charset=utf-8')
  @Header('content-security-policy', DOCUMENT_CSP)
  agreement(@Auth() auth: AuthContext, @Param('employeeId', { schema: idParam }) employeeId: string) {
    return this.docs.acordo(requireEmployer(auth).membership.employerId, employeeId);
  }
}
