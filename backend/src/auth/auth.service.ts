import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { UsersService } from '../users/users.service.js';
import { LoginDto } from './dto/login.dto.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  register(createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  getProfile(userId: string) {
    return this.usersService.findOne(userId);
  }

  async login(loginDto: LoginDto) {
    const usuario = await this.usersService.findByEmailParaAutenticacao(
      loginDto.email,
    );

    if (!usuario) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }

    if (!usuario.ativo) {
      throw new UnauthorizedException('Esta conta está desativada.');
    }

    const senhaCorreta = await bcrypt.compare(
      loginDto.senha,
      usuario.senhaHash,
    );

    if (!senhaCorreta) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }

    const payload = {
      sub: usuario._id.toString(),
      email: usuario.email,
      perfil: usuario.perfil,
      perfis: [...new Set([usuario.perfil, ...(usuario.perfis ?? [])])],
    };

    const accessToken = await this.jwtService.signAsync(payload);

    const { senhaHash: _, ...usuarioSeguro } = usuario.toObject();

    return {
      access_token: accessToken,
      usuario: usuarioSeguro,
    };
  }
}
