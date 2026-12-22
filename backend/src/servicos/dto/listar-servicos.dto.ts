import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class ListarServicosDto {
  @ApiPropertyOptional({
    description: 'Filtra os serviços de um estabelecimento.',
    example: '507f1f77bcf86cd799439011',
  })
  @IsOptional()
  @IsMongoId()
  estabelecimentoId?: string;

  @ApiPropertyOptional({
    description:
      'Filtra por categoria, sem diferenciar maiúsculas de minúsculas.',
    example: 'Cabelo',
  })
  @IsOptional()
  @IsString()
  categoria?: string;

  @ApiPropertyOptional({
    description: 'Preço mínimo, inclusive.',
    minimum: 0,
    example: 30,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  precoMin?: number;

  @ApiPropertyOptional({
    description: 'Preço máximo, inclusive.',
    minimum: 0,
    example: 150,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  precoMax?: number;

  @ApiPropertyOptional({
    description: 'Filtra serviços executados por este profissional.',
    example: '507f1f77bcf86cd799439012',
  })
  @IsOptional()
  @IsMongoId()
  profissionalId?: string;

  @ApiPropertyOptional({
    description: 'Número da página.',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({
    description: 'Quantidade de itens por página.',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
