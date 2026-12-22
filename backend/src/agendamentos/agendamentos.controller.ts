import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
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
import {
  CreateAgendamentoDto,
  UpdateAgendamentoStatusDto,
} from './dto/create-agendamento.dto.js';
import { AgendamentosService } from './agendamentos.service.js';

@ApiTags('Agendamentos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('agendamentos')
export class AgendamentosController {
  constructor(private readonly agendamentosService: AgendamentosService) {}

  @Post()
  @Roles('cliente')
  @ApiOperation({ summary: 'Criar agendamento para serviço e profissional' })
  @ApiResponse({ status: 201, description: 'Agendamento criado.' })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos ou profissional não atende este serviço.',
  })
  @ApiResponse({
    status: 403,
    description: 'Apenas clientes podem criar agendamentos.',
  })
  @ApiResponse({ status: 404, description: 'Serviço ativo não encontrado.' })
  @ApiResponse({ status: 409, description: 'Horário solicitado indisponível.' })
  create(
    @Req() request: { user: JwtPayload },
    @Body() dto: CreateAgendamentoDto,
  ) {
    return this.agendamentosService.create(request.user, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Listar agendamentos do usuário autenticado' })
  @ApiResponse({
    status: 200,
    description: 'Agendamentos associados ao usuário e aos seus perfis.',
  })
  findMine(@Req() request: { user: JwtPayload }) {
    return this.agendamentosService.findMine(request.user);
  }

  @Patch(':id/status')
  @Roles('cliente', 'profissional', 'prestador', 'admin')
  @ApiOperation({
    summary: 'Confirmar, concluir ou cancelar agendamento autorizado',
  })
  @ApiResponse({
    status: 200,
    description: 'Status do agendamento atualizado.',
  })
  @ApiResponse({
    status: 400,
    description: 'ID inválido ou transição de status não permitida.',
  })
  @ApiResponse({
    status: 403,
    description: 'Usuário sem permissão para atualizar este agendamento.',
  })
  @ApiResponse({ status: 404, description: 'Agendamento não encontrado.' })
  updateStatus(
    @Param('id') id: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: UpdateAgendamentoStatusDto,
  ) {
    return this.agendamentosService.updateStatus(id, request.user, dto);
  }
}
