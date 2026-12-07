import { Injectable, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { User, UserDocument } from './schemas/users.schema.js';
import { CreateUserDto } from './dto/create-user.dto.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const usuarioExistente = await this.userModel.findOne({
      email: createUserDto.email,
    });
    if (usuarioExistente) {
      throw new ConflictException('este email já está cadastrado.');
    }
    const senhaHash = await bcrypt.hash(createUserDto.senha, 10);

    const usuario = await this.userModel.create({
      nome: createUserDto.nome,
      email: createUserDto.email,
      senhaHash,
    });

    const { senhaHash: _, ...usuarioSemSenha } = usuario.toObject();
    return usuarioSemSenha;
  }
}
