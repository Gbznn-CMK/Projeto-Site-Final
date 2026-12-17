import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProfissionalDocument = HydratedDocument<Profissional>;

@Schema({
  collection: 'PROFISSIONAIS',
  timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
})
export class Profissional {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  usuarioId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Estabelecimento', required: true })
  estabelecimentoId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  especialidade: string;

  @Prop({ trim: true, maxlength: 1000 })
  bio?: string;

  @Prop({ trim: true, maxlength: 500 })
  foto?: string;

  @Prop({ default: true })
  ativo: boolean;

  @Prop({ default: 0, min: 0 })
  mediaAvaliacao: number;

  @Prop({ default: 0, min: 0 })
  totalAvaliacoes: number;
}

export const ProfissionalSchema = SchemaFactory.createForClass(Profissional);

ProfissionalSchema.index(
  { usuarioId: 1, estabelecimentoId: 1 },
  { unique: true },
);
ProfissionalSchema.index({ estabelecimentoId: 1, ativo: 1 });
