import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsIn, IsMongoId } from 'class-validator';

export class CreateAgendamentoDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  @IsMongoId()
  servicoId: string;

  @ApiProperty({ example: '507f1f77bcf86cd799439012' })
  @IsMongoId()
  profissionalId: string;

  @ApiProperty({ example: '2030-07-15T13:00:00.000Z' })
  @IsDateString()
  dataHora: string;
}

export class UpdateAgendamentoStatusDto {
  @ApiProperty({ enum: ['confirmado', 'concluido', 'cancelado'] })
  @IsIn(['confirmado', 'concluido', 'cancelado'])
  status: 'confirmado' | 'concluido' | 'cancelado';
}
