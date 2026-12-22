import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsDivisibleBy,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateServicoDto {
  @ApiProperty({ example: 'Corte de cabelo', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descricao?: string;

  @ApiProperty({ example: 85, minimum: 0 })
  @Transform(({ value }) => (typeof value === 'string' ? Number(value) : value))
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  preco: number;

  @ApiProperty({ example: 30, minimum: 5, multipleOf: 5 })
  @Transform(({ value }) => (typeof value === 'string' ? Number(value) : value))
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsInt()
  @IsDivisibleBy(5)
  @Min(5)
  @Max(1440)
  duracaoMinutos: number;

  @ApiProperty({ example: 'Cabelo', maxLength: 80 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  categoria: string;
}

export class UpdateServicoDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nome?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descricao?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? Number(value) : value))
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  preco?: number;

  @ApiPropertyOptional({ minimum: 5, maximum: 1440, multipleOf: 5 })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? Number(value) : value))
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsInt()
  @IsDivisibleBy(5)
  @Min(5)
  @Max(1440)
  duracaoMinutos?: number;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  categoria?: string;
}

export class AssociarProfissionalDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  @IsString()
  @IsNotEmpty()
  profissionalId: string;
}
