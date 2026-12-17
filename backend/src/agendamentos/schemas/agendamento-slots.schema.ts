import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AgendamentoSlotDocument = HydratedDocument<AgendamentoSlot>;

@Schema({ collection: 'AGENDAMENTO_SLOTS', timestamps: false })
export class AgendamentoSlot {
  @Prop({ type: Types.ObjectId, ref: 'Profissional', required: true })
  profissionalId: Types.ObjectId;

  @Prop({ type: Date, required: true })
  inicio: Date;

  @Prop({ type: Types.ObjectId, ref: 'Agendamento', required: true })
  agendamentoId: Types.ObjectId;
}

export const AgendamentoSlotSchema =
  SchemaFactory.createForClass(AgendamentoSlot);

// Cada horário é alinhado a um minuto; o índice único faz a reserva ser atômica.
AgendamentoSlotSchema.index({ profissionalId: 1, inicio: 1 }, { unique: true });
AgendamentoSlotSchema.index({ agendamentoId: 1 });
