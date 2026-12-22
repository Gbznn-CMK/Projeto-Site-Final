import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ServicoDocument = HydratedDocument<Servico>;

@Schema({
  collection: 'SERVICOS',
  timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
})
export class Servico {
  @Prop({ type: Types.ObjectId, ref: 'Estabelecimento', required: true })
  estabelecimentoId: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 120 })
  nome: string;

  @Prop({ trim: true, maxlength: 2000, default: '' })
  descricao: string;

  @Prop({ required: true, min: 0 })
  preco: number;

  @Prop({
    required: true,
    min: 5,
    validate: {
      validator: (value: number) => Number.isInteger(value) && value % 5 === 0,
      message: 'A duração deve ser um múltiplo de 5 minutos.',
    },
  })
  duracaoMinutos: number;

  @Prop({ required: true, trim: true, maxlength: 80 })
  categoria: string;

  @Prop({ default: true })
  ativo: boolean;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Profissional' }], default: [] })
  profissionais: Types.ObjectId[];
}

export const ServicoSchema = SchemaFactory.createForClass(Servico);

ServicoSchema.index({ estabelecimentoId: 1 });
ServicoSchema.index({ categoria: 1 });
ServicoSchema.index({ estabelecimentoId: 1, categoria: 1 });
