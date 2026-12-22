import {
  Body,
  Controller,
  Delete,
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
import { CreateProfissionalDto } from './dto/create-profissional.dto.js';
import { UpdateProfissionalDto } from './dto/update-profissional.dto.js';
import { ProfissionaisService } from './profissionais.service.js';

@ApiTags('Profissionais')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class ProfissionaisController {
  constructor(private readonly profissionaisService: ProfissionaisService) {}

  @Post('estabelecimentos/:estabelecimentoId/profissionais')
  @Roles('prestador', 'admin')
  @ApiOperation({ summary: 'Vincular usuário existente ao estabelecimento' })
  @ApiResponse({ status: 201, description: 'Profissional vinculado.' })
  @ApiResponse({ status: 403, description: 'Acesso não autorizado.' })
  @ApiResponse({
    status: 404,
    description: 'Usuário ou estabelecimento não encontrado.',
  })
  @ApiResponse({ status: 409, description: 'Vínculo já existente.' })
  create(
    @Param('estabelecimentoId') estabelecimentoId: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: CreateProfissionalDto,
  ) {
    return this.profissionaisService.create(
      estabelecimentoId,
      request.user,
      dto,
    );
  }

  @Get('estabelecimentos/:estabelecimentoId/profissionais')
  @ApiOperation({ summary: 'Listar profissionais ativos do estabelecimento' })
  @ApiResponse({ status: 200, description: 'Lista de profissionais.' })
  @ApiResponse({ status: 400, description: 'ID de estabelecimento inválido.' })
  @ApiResponse({ status: 404, description: 'Estabelecimento não encontrado.' })
  findByEstabelecimento(@Param('estabelecimentoId') id: string) {
    return this.profissionaisService.findByEstabelecimento(id);
  }

  @Get('profissionais/:id')
  @ApiOperation({ summary: 'Buscar profissional por ID' })
  @ApiResponse({ status: 200, description: 'Profissional encontrado.' })
  @ApiResponse({ status: 400, description: 'ID inválido.' })
  @ApiResponse({ status: 404, description: 'Profissional não encontrado.' })
  findOne(@Param('id') id: string) {
    return this.profissionaisService.findOne(id);
  }

  @Patch('profissionais/:id')
  @Roles('prestador', 'profissional', 'admin')
  @ApiOperation({ summary: 'Atualizar dados do profissional' })
  @ApiResponse({ status: 200, description: 'Profissional atualizado.' })
  @ApiResponse({ status: 403, description: 'Acesso não autorizado.' })
  @ApiResponse({
    status: 400,
    description: 'ID inválido ou dados de entrada inválidos.',
  })
  @ApiResponse({ status: 404, description: 'Profissional não encontrado.' })
  update(
    @Param('id') id: string,
    @Req() request: { user: JwtPayload },
    @Body() dto: UpdateProfissionalDto,
  ) {
    return this.profissionaisService.update(id, request.user, dto);
  }

  @Delete('profissionais/:id')
  @Roles('prestador', 'admin')
  @ApiOperation({ summary: 'Desativar profissional do estabelecimento' })
  @ApiResponse({ status: 200, description: 'Profissional desativado.' })
  @ApiResponse({ status: 403, description: 'Acesso não autorizado.' })
  @ApiResponse({ status: 400, description: 'ID inválido.' })
  @ApiResponse({ status: 404, description: 'Profissional não encontrado.' })
  remove(@Param('id') id: string, @Req() request: { user: JwtPayload }) {
    return this.profissionaisService.remove(id, request.user);
  }
}
