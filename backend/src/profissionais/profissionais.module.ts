import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SecurityModule } from '../security/security.module.js';
import { EstabelecimentosModule } from '../estabelecimentos/estabelecimentos.module.js';
import { UsersModule } from '../users/users.module.js';
import {
  Profissional,
  ProfissionalSchema,
} from './schemas/profissionais.schema.js';
import { ProfissionaisController } from './profissionais.controller.js';
import { ProfissionaisService } from './profissionais.service.js';

@Module({
  imports: [
    SecurityModule,
    UsersModule,
    EstabelecimentosModule,
    MongooseModule.forFeature([
      { name: Profissional.name, schema: ProfissionalSchema },
    ]),
  ],
  controllers: [ProfissionaisController],
  providers: [ProfissionaisService],
  exports: [ProfissionaisService],
})
export class ProfissionaisModule {}
