import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../security/security.module.js';
import {
  Agendamento,
  AgendamentoSchema,
} from '../agendamentos/schemas/agendamentos.schema.js';
import {
  Estabelecimento,
  EstabelecimentoSchema,
} from '../estabelecimentos/schemas/estabelecimentos.schema.js';
import {
  Profissional,
  ProfissionalSchema,
} from '../profissionais/schemas/profissionais.schema.js';
import { Avaliacao, AvaliacaoSchema } from './schemas/avaliacoes.schema.js';
import { AvaliacoesController } from './avaliacoes.controller.js';
import { AvaliacoesService } from './avaliacoes.service.js';

@Module({
  imports: [
    SecurityModule,
    MongooseModule.forFeature([
      { name: Avaliacao.name, schema: AvaliacaoSchema },
      { name: Agendamento.name, schema: AgendamentoSchema },
      { name: Profissional.name, schema: ProfissionalSchema },
      { name: Estabelecimento.name, schema: EstabelecimentoSchema },
    ]),
  ],
  controllers: [AvaliacoesController],
  providers: [AvaliacoesService],
})
export class AvaliacoesModule {}
