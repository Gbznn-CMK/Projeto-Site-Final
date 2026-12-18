import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SecurityModule } from '../security/security.module.js';
import { EstabelecimentosModule } from '../estabelecimentos/estabelecimentos.module.js';
import {
  Profissional,
  ProfissionalSchema,
} from '../profissionais/schemas/profissionais.schema.js';
import { Servico, ServicoSchema } from './schemas/servicos.schema.js';
import { ServicosController } from './servicos.controller.js';
import { ServicosService } from './servicos.service.js';

@Module({
  imports: [
    SecurityModule,
    EstabelecimentosModule,
    MongooseModule.forFeature([
      { name: Servico.name, schema: ServicoSchema },
      { name: Profissional.name, schema: ProfissionalSchema },
    ]),
  ],
  controllers: [ServicosController],
  providers: [ServicosService],
  exports: [ServicosService],
})
export class ServicosModule { }
