import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AvaliacaoDocument = HydratedDocument<Avaliacao>;

@Schema({
  collection: 'AVALIACOES',
  timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
})
export class Avaliacao {
  @Prop({ type: Types.ObjectId, ref: 'Agendamento', required: true })
  agendamentoId: Types.ObjectId;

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

  @Prop({ required: true, min: 1, max: 5 })
  notaProfissional: number;

  @Prop({ required: true, min: 1, max: 5 })
  notaEstabelecimento: number;

  @Prop({ trim: true, maxlength: 2000, default: '' })
  comentario: string;
}

export const AvaliacaoSchema = SchemaFactory.createForClass(Avaliacao);

AvaliacaoSchema.index({ agendamentoId: 1 }, { unique: true });
AvaliacaoSchema.index({ profissionalId: 1, criadoEm: -1 });
AvaliacaoSchema.index({ estabelecimentoId: 1, criadoEm: -1 });
