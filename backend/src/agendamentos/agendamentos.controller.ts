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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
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
  create(
    @Req() request: { user: JwtPayload },
    @Body() dto: CreateAgendamentoDto,
  ) {
    return this.agendamentosService.create(request.user, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Listar agendamentos do usuário autenticado' })
  findMine(@Req() request: { user: JwtPayload }) {
    return this.agendamentosService.findMine(request.user);
  }

  @Patch(':id/status')
  @Roles('cliente', 'profissional', 'prestador', 'admin')
  @ApiOperation({
    summary: 'Confirmar, concluir ou cancelar agendamento autorizado',
  })
  updateStatus(
    @Param('id') id: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: UpdateAgendamentoStatusDto,
  ) {
    return this.agendamentosService.updateStatus(id, request.user, dto);
  }
}
