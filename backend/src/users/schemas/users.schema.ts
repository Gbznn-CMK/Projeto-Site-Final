import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;
export type UserProfile = 'cliente' | 'prestador' | 'profissional' | 'admin';

@Schema({ timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' } })
export class User {
  @Prop({ required: true, trim: true })
  nome: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, select: false })
  senhaHash: string;

  @Prop({
    required: true,
    enum: ['cliente', 'prestador', 'profissional', 'admin'],
    default: 'cliente',
  })
  perfil: 'cliente' | 'prestador' | 'profissional' | 'admin';

  @Prop({
    type: [String],
    enum: ['cliente', 'prestador', 'profissional', 'admin'],
    default: [],
  })
  perfis: UserProfile[];

  @Prop({ default: true })
  ativo: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);
