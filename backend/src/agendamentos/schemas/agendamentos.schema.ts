import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AgendamentoDocument = HydratedDocument<Agendamento>;
export type StatusAgendamento =
  'pendente' | 'confirmado' | 'concluido' | 'cancelado';

@Schema({
  collection: 'AGENDAMENTOS',
  timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
  toJSON: {
    transform: (_doc, ret: Record<string, unknown>) => {
      delete ret.slots;
      return ret;
    },
  },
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

  @Prop()
  dataHoraFim?: Date;

  @Prop({ required: true, min: 5 })
  duracaoMinutos: number;

  @Prop({ type: [Number], select: false })
  slots?: number[];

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
AgendamentoSchema.index(
  { profissionalId: 1, slots: 1 },
  {
    unique: true,
    name: 'uniq_profissional_slot_ativo',
    partialFilterExpression: {
      status: { $in: ['pendente', 'confirmado'] },
      'slots.0': { $exists: true },
    },
  },
);
AgendamentoSchema.index({ clienteId: 1, dataHora: -1 });
AgendamentoSchema.index({ estabelecimentoId: 1, dataHora: -1 });
