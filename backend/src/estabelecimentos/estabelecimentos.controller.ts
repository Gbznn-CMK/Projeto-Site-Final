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

import { JwtAuthGuard, JwtPayload } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorators.js';
import { CreateEstabelecimentoDto } from './dto/create-estabelecimento.dto.js';
import { UpdateEstabelecimentoDto } from './dto/update-estabelecimento.dto.js';
import { EstabelecimentosService } from './estabelecimentos.service.js';

@ApiTags('Estabelecimentos')
@Controller('estabelecimentos')
export class EstabelecimentosController {
  constructor(
    private readonly estabelecimentosService: EstabelecimentosService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar estabelecimentos ativos' })
  @ApiResponse({
    status: 200,
    description: 'Lista de estabelecimentos ativos.',
  })
  findAll() {
    return this.estabelecimentosService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar estabelecimento por ID' })
  @ApiResponse({ status: 200, description: 'Estabelecimento encontrado.' })
  @ApiResponse({ status: 400, description: 'ID inválido.' })
  @ApiResponse({ status: 404, description: 'Estabelecimento não encontrado.' })
  findOne(@Param('id') id: string) {
    return this.estabelecimentosService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cadastrar estabelecimento' })
  @ApiResponse({ status: 201, description: 'Estabelecimento cadastrado.' })
  @ApiResponse({
    status: 401,
    description: 'Token ausente, inválido ou expirado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Apenas prestadores ou administradores podem cadastrar.',
  })
  create(
    @Body() dto: CreateEstabelecimentoDto,
    @Req() request: { user: JwtPayload },
  ) {
    return this.estabelecimentosService.create(dto, request.user.sub);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Atualizar estabelecimento próprio' })
  @ApiResponse({ status: 200, description: 'Estabelecimento atualizado.' })
  @ApiResponse({ status: 403, description: 'Acesso não autorizado.' })
  @ApiResponse({ status: 404, description: 'Estabelecimento não encontrado.' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateEstabelecimentoDto,
    @Req() request: { user: JwtPayload },
  ) {
    return this.estabelecimentosService.update(
      id,
      dto,
      request.user.sub,
      this.isAdmin(request.user),
    );
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('prestador', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Desativar estabelecimento próprio' })
  @ApiResponse({ status: 200, description: 'Estabelecimento desativado.' })
  @ApiResponse({ status: 403, description: 'Acesso não autorizado.' })
  @ApiResponse({ status: 404, description: 'Estabelecimento não encontrado.' })
  remove(@Param('id') id: string, @Req() request: { user: JwtPayload }) {
    return this.estabelecimentosService.remove(
      id,
      request.user.sub,
      this.isAdmin(request.user),
    );
  }

  private isAdmin(user: JwtPayload): boolean {
    return user.perfil === 'admin' || user.perfis?.includes('admin') === true;
  }
}
