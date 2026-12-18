import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorators.js';
import { JwtAuthGuard, JwtPayload } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateAvaliacaoDto, UpdateAvaliacaoDto } from './dto/avaliacao.dto.js';
import { ListarAvaliacoesDto } from './dto/listar-avaliacoes.dto.js';
import { AvaliacoesService } from './avaliacoes.service.js';

@ApiTags('Avaliações')
@Controller('avaliacoes')
export class AvaliacoesController {
  constructor(private readonly avaliacoesService: AvaliacoesService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar avaliações por profissional ou estabelecimento',
  })
  @ApiResponse({
    status: 200,
    description:
      'Avaliações paginadas do profissional ou estabelecimento informado.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Informe profissionalId ou estabelecimentoId e use IDs válidos.',
  })
  findAll(@Query() filters: ListarAvaliacoesDto) {
    return this.avaliacoesService.findAll(filters);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('cliente')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Avaliar atendimento concluído pelo próprio cliente',
  })
  @ApiResponse({ status: 201, description: 'Avaliação registrada.' })
  @ApiResponse({
    status: 400,
    description: 'Atendimento não concluído ou nota inválida.',
  })
  @ApiResponse({
    status: 403,
    description: 'O usuário não é o cliente do atendimento.',
  })
  @ApiResponse({ status: 404, description: 'Agendamento não encontrado.' })
  @ApiResponse({ status: 409, description: 'O atendimento já foi avaliado.' })
  create(
    @Req() request: { user: JwtPayload },
    @Body() dto: CreateAvaliacaoDto,
  ) {
    return this.avaliacoesService.create(request.user, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('cliente')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Editar a própria avaliação' })
  @ApiResponse({ status: 200, description: 'Avaliação atualizada.' })
  @ApiResponse({
    status: 400,
    description: 'ID inválido ou nenhum campo informado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Só é permitido editar a própria avaliação.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  update(
    @Param('id') id: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: UpdateAvaliacaoDto,
  ) {
    return this.avaliacoesService.update(id, request.user, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('cliente')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remover a própria avaliação' })
  @ApiResponse({ status: 200, description: 'Avaliação removida.' })
  @ApiResponse({
    status: 403,
    description: 'Só é permitido remover a própria avaliação.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  remove(@Param('id') id: string, @Req() request: { user: JwtPayload }) {
    return this.avaliacoesService.remove(id, request.user);
  }
}
