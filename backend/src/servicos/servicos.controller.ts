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
  constructor(private readonly servicosService: ServicosService) {}

  @Get('servicos')
  @ApiOperation({ summary: 'Listar serviços ativos com filtros e paginação' })
  @ApiResponse({
    status: 200,
    description: 'Serviços encontrados e dados da paginação.',
  })
  @ApiResponse({
    status: 400,
    description: 'Filtros inválidos ou faixa de preço inconsistente.',
  })
  findAll(@Query() filters: ListarServicosDto) {
    return this.servicosService.findAll(filters);
  }

  @Get('servicos/:id')
  @ApiOperation({ summary: 'Consultar serviço e profissionais que o executam' })
  @ApiResponse({ status: 200, description: 'Serviço encontrado.' })
  @ApiResponse({ status: 400, description: 'ID inválido.' })
  @ApiResponse({ status: 404, description: 'Serviço não encontrado.' })
  findOne(@Param('id') id: string) {
    return this.servicosService.findOne(id);
  }

  @Post('estabelecimentos/:estabelecimentoId/servicos')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cadastrar serviço no estabelecimento próprio' })
  @ApiResponse({ status: 201, description: 'Serviço cadastrado.' })
  @ApiResponse({
    status: 403,
    description: 'Somente o proprietário ou administrador pode cadastrar.',
  })
  @ApiResponse({ status: 404, description: 'Estabelecimento não encontrado.' })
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
  @ApiResponse({ status: 200, description: 'Serviço atualizado.' })
  @ApiResponse({
    status: 400,
    description: 'ID ou dados inválidos; informe ao menos um campo.',
  })
  @ApiResponse({
    status: 403,
    description: 'Somente o proprietário ou administrador pode atualizar.',
  })
  @ApiResponse({ status: 404, description: 'Serviço não encontrado.' })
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
  @ApiResponse({ status: 200, description: 'Serviço desativado.' })
  @ApiResponse({
    status: 403,
    description: 'Somente o proprietário ou administrador pode desativar.',
  })
  @ApiResponse({ status: 404, description: 'Serviço não encontrado.' })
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
  @ApiResponse({
    status: 201,
    description: 'Profissional associado ao serviço.',
  })
  @ApiResponse({
    status: 403,
    description: 'Somente o proprietário ou administrador pode associar.',
  })
  @ApiResponse({
    status: 404,
    description: 'Serviço ou profissional não encontrado.',
  })
  @ApiResponse({
    status: 409,
    description: 'Profissional já associado ao serviço.',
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
  @ApiResponse({
    status: 200,
    description: 'Profissional removido do serviço.',
  })
  @ApiResponse({
    status: 403,
    description: 'Somente o proprietário ou administrador pode remover.',
  })
  @ApiResponse({
    status: 404,
    description: 'Serviço ou profissional não encontrado.',
  })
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
