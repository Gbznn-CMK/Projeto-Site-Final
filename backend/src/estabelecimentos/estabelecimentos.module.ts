import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  Estabelecimento,
  EstabelecimentoSchema,
} from './schemas/estabelecimentos.schema.js';

import { EstabelecimentosService } from './estabelecimentos.service.js';
import { EstabelecimentosController } from './estabelecimentos.controller.js';
import { SecurityModule } from '../security/security.module.js';

@Module({
  imports: [
    SecurityModule,
    MongooseModule.forFeature([
      {
        name: Estabelecimento.name,
        schema: EstabelecimentoSchema,
      },
    ]),
  ],
  controllers: [EstabelecimentosController],
  providers: [EstabelecimentosService],
  exports: [EstabelecimentosService],
})
export class EstabelecimentosModule {}
