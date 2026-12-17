import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AgendamentoDocument = HydratedDocument<Agendamento>;
export type StatusAgendamento =
  'pendente' | 'confirmado' | 'concluido' | 'cancelado';

@Schema({
  collection: 'AGENDAMENTOS',
  timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
})
export class Agendamento {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  clienteId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Profissional',
    required: true,
    index: true,
  })
  profissionalId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Estabelecimento',
    required: true,
    index: true,
  })
  estabelecimentoId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Servico', required: true })
  servicoId: Types.ObjectId;

  @Prop({ required: true })
  dataHora: Date;

  @Prop({ required: true, min: 5 })
  duracaoMinutos: number;

  @Prop({ required: true, min: 0 })
  valor: number;

  @Prop({
    type: String,
    enum: ['pendente', 'confirmado', 'concluido', 'cancelado'],
    default: 'pendente',
  })
  status: StatusAgendamento;
}

export const AgendamentoSchema = SchemaFactory.createForClass(Agendamento);

AgendamentoSchema.index({ profissionalId: 1, dataHora: 1, status: 1 });
AgendamentoSchema.index({ clienteId: 1, dataHora: -1 });
AgendamentoSchema.index({ estabelecimentoId: 1, dataHora: -1 });
