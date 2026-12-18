import {
  Controller,
  Post,
  Body,
  Get,
  Patch,
  Param,
  UseGuards,
  ForbiddenException,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorators.js';
import { JwtPayload } from '../auth/guards/jwt-auth.guard.js';
import { UsersService } from './users.service.js';

import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateMe(
    @Body() updateUserDto: UpdateUserDto,
    @Req() request: { user: JwtPayload },
  ) {
    return this.usersService.update(request.user.sub, updateUserDto);
  }
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  findAll() {
    return this.usersService.findAll();
  }
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findOne(@Param('id') id: string, @Req() request: { user: JwtPayload }) {
    const usuarioAutenticado = request.user;

    const ehAdministrador =
      usuarioAutenticado.perfil === 'admin' ||
      usuarioAutenticado.perfis?.includes('admin') === true;
    const ehProprioUsuario = usuarioAutenticado.sub === id;

    if (!ehAdministrador && !ehProprioUsuario) {
      throw new ForbiddenException(
        'Você não possui permissão para consultar este usuário.',
      );
    }

    return this.usersService.findOne(id);
  }
}
