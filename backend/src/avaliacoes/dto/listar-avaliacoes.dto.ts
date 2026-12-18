import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';

export class ListarAvaliacoesDto {
  @ApiPropertyOptional({
    description:
      'ID do profissional avaliado. Informe este campo ou estabelecimentoId.',
    example: '507f1f77bcf86cd799439011',
  })
  @IsOptional()
  @IsMongoId()
  profissionalId?: string;

  @ApiPropertyOptional({
    description:
      'ID do estabelecimento avaliado. Informe este campo ou profissionalId.',
    example: '507f1f77bcf86cd799439012',
  })
  @IsOptional()
  @IsMongoId()
  estabelecimentoId?: string;

  @ApiPropertyOptional({
    description: 'Número da página.',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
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
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
