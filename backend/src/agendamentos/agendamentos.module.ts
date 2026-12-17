import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../security/security.module.js';
import {
  Estabelecimento,
  EstabelecimentoSchema,
} from '../estabelecimentos/schemas/estabelecimentos.schema.js';
import {
  Profissional,
  ProfissionalSchema,
} from '../profissionais/schemas/profissionais.schema.js';
import { Servico, ServicoSchema } from '../servicos/schemas/servicos.schema.js';
import {
  Agendamento,
  AgendamentoSchema,
} from './schemas/agendamentos.schema.js';
import {
  AgendamentoSlot,
  AgendamentoSlotSchema,
} from './schemas/agendamento-slots.schema.js';
import { AgendamentosController } from './agendamentos.controller.js';
import { AgendamentosService } from './agendamentos.service.js';

@Module({
  imports: [
    SecurityModule,
    MongooseModule.forFeature([
      { name: Agendamento.name, schema: AgendamentoSchema },
      { name: AgendamentoSlot.name, schema: AgendamentoSlotSchema },
      { name: Servico.name, schema: ServicoSchema },
      { name: Profissional.name, schema: ProfissionalSchema },
      { name: Estabelecimento.name, schema: EstabelecimentoSchema },
    ]),
  ],
  controllers: [AgendamentosController],
  providers: [AgendamentosService],
})
export class AgendamentosModule {}
