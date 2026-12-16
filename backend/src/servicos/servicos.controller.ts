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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorators.js';
import { JwtAuthGuard, JwtPayload } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  AssociarProfissionalDto,
  CreateServicoDto,
  UpdateServicoDto,
} from './dto/create-servico.dto.js';
import { ListarServicosDto } from './dto/listar-servicos.dto.js';
import { ServicosService } from './servicos.service.js';

@ApiTags('Serviços')
@Controller()
export class ServicosController {
  constructor(private readonly servicosService: ServicosService) { }

  @Get('servicos')
  @ApiOperation({ summary: 'Listar serviços ativos com filtros e paginação' })
  findAll(@Query() filters: ListarServicosDto) {
    return this.servicosService.findAll(filters);
  }

  @Get('servicos/:id')
  @ApiOperation({ summary: 'Consultar serviço e profissionais que o executam' })
  findOne(@Param('id') id: string) {
    return this.servicosService.findOne(id);
  }

  @Post('estabelecimentos/:estabelecimentoId/servicos')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cadastrar serviço no estabelecimento próprio' })
  create(
    @Param('estabelecimentoId') estabelecimentoId: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: CreateServicoDto,
  ) {
    return this.servicosService.create(estabelecimentoId, request.user, dto);
  }

  @Patch('servicos/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Atualizar serviço do estabelecimento próprio' })
  update(
    @Param('id') id: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: UpdateServicoDto,
  ) {
    return this.servicosService.update(id, request.user, dto);
  }

  @Delete('servicos/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Desativar serviço do estabelecimento próprio' })
  remove(@Param('id') id: string, @Req() request: { user: JwtPayload }) {
    return this.servicosService.remove(id, request.user);
  }

  @Post('servicos/:id/profissionais')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Associar profissional ativo do mesmo estabelecimento',
  })
  associateProfessional(
    @Param('id') id: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: AssociarProfissionalDto,
  ) {
    return this.servicosService.associateProfessional(id, request.user, dto);
  }

  @Delete('servicos/:id/profissionais/:profissionalId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remover profissional associado ao serviço' })
  removeProfessional(
    @Param('id') id: string,
    @Param('profissionalId') profissionalId: string,
    @Req() request: { user: JwtPayload },
  ) {
    return this.servicosService.removeProfessional(
      id,
      profissionalId,
      request.user,
    );
  }
}
