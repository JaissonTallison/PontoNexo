import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { employerUpdateSchema, punchRuleSchema } from '@pontonexo/shared';
import type { Request } from 'express';
import type { z } from 'zod';
import type { AuthContext } from '../../common/auth/context.js';
import { Auth, requireEmployer, RequirePermission } from '../../common/auth/decorators.js';
import { requestMeta } from '../../common/http.js';
import { EmployerService } from './employer.service.js';

@ApiTags('Empregador')
@Controller()
export class EmployerController {
  constructor(private readonly service: EmployerService) {}

  @RequirePermission('employer.read')
  @Get('employer')
  get(@Auth() auth: AuthContext) {
    return this.service.get(requireEmployer(auth));
  }

  @RequirePermission('employer.write')
  @Put('employer')
  update(@Auth() auth: AuthContext, @Body({ schema: employerUpdateSchema }) body: z.infer<typeof employerUpdateSchema>, @Req() req: Request) {
    return this.service.update(requireEmployer(auth), body, requestMeta(req));
  }

  @RequirePermission('employer.write')
  @Put('employer/punch-rule')
  setPunchRule(@Auth() auth: AuthContext, @Body({ schema: punchRuleSchema }) body: z.infer<typeof punchRuleSchema>, @Req() req: Request) {
    return this.service.setPunchRule(requireEmployer(auth), body, requestMeta(req));
  }
}
