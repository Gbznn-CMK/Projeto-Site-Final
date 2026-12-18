import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Ana Souza' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nome?: string;

  @ApiPropertyOptional({ example: 'Souza' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sobrenome?: string;

  @ApiPropertyOptional({ example: 'ana@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '21999990001' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefone?: string;

  @ApiPropertyOptional({ example: '123.456.789-00' })
  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string;

  @ApiPropertyOptional({ example: 'Barbeiro há 5 anos' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descricaoProfissional?: string;

  @ApiPropertyOptional({ example: '5 anos' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tempoExperiencia?: string;

  @ApiPropertyOptional({ example: 'Barbearia Central' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  empresaAfiliada?: string;
}