import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({ example: 'Ana Silva', maxLength: 100 })
  @IsNotEmpty()
  @IsString()
  nome: string;

  @ApiProperty({ example: 'ana@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'Senha123!', minLength: 6, writeOnly: true })
  @IsString()
  @MinLength(6)
  senha: string;

  @ApiProperty({
    example: 'cliente',
    enum: ['cliente', 'prestador', 'profissional'],
    required: false,
  })
  @IsOptional()
  @IsIn(['cliente', 'prestador', 'profissional'])
  perfil?: 'cliente' | 'prestador' | 'profissional';

  @ApiProperty({ example: '21999990001', required: false })
  @IsOptional()
  @IsString()
  telefone?: string;
}