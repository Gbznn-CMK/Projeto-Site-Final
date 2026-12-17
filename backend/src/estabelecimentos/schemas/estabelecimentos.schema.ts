import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type EstabelecimentoDocument = HydratedDocument<Estabelecimento>;

@Schema({ timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' } })
export class Estabelecimento {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  proprietarioId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  nome: string;

  @Prop({ required: true, trim: true })
  descricao: string;

  @Prop({ required: true, trim: true })
  categoria: string;

  @Prop({
    type: {
      rua: { type: String, required: true, trim: true },
      numero: { type: String, required: true, trim: true },
      bairro: { type: String, required: true, trim: true },
      cidade: { type: String, required: true, trim: true },
      estado: { type: String, required: true, trim: true },
      cep: { type: String, required: true, trim: true },
      complemento: { type: String, trim: true },
    },
    required: true,
  })
  endereco: {
    rua: string;
    numero: string;
    bairro: string;
    cidade: string;
    estado: string;
    cep: string;
    complemento?: string;
  };

  @Prop({ default: true })
  ativo: boolean;

  @Prop({ default: 0, min: 0, max: 5 })
  mediaAvaliacao: number;

  @Prop({ default: 0, min: 0 })
  totalAvaliacoes: number;
}

export const EstabelecimentoSchema =
  SchemaFactory.createForClass(Estabelecimento);

EstabelecimentoSchema.index({ proprietarioId: 1, ativo: 1 });
