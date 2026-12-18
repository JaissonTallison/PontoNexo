import { Module } from '@nestjs/common';
import { RegistradorModule } from '../registrador/registrador.module.js';
import { TratamentoModule } from '../tratamento/tratamento.module.js';
import { DocumentosController } from './documentos.controller.js';
import { DocumentosService } from './documentos.service.js';

@Module({ imports: [TratamentoModule, RegistradorModule], controllers: [DocumentosController], providers: [DocumentosService] })
export class DocumentosModule {}
