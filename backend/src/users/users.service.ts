import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { User, UserDocument, UserProfile } from './schemas/users.schema.js';
import { CreateUserDto } from './dto/create-user.dto.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
  ) {}
  private removerSenha(usuario: UserDocument) {
    const { senhaHash: _, ...usuarioSeguro } = usuario.toObject();
    return usuarioSeguro;
  }

  async create(createUserDto: CreateUserDto) {
    const email = createUserDto.email.trim().toLowerCase();
    const usuarioExistente = await this.userModel.findOne({
      email,
    });
    if (usuarioExistente) {
      throw new ConflictException('este email já está cadastrado.');
    }
    const senhaHash = await bcrypt.hash(createUserDto.senha, 10);

    const usuario = await this.userModel.create({
      nome: createUserDto.nome,
      email,
      senhaHash,
      perfil: createUserDto.perfil ?? 'cliente',
    });

    return this.removerSenha(usuario);
  }
  async findAll() {
    const usuarios = await this.userModel.find().exec();

    return usuarios.map((usuario) => this.removerSenha(usuario));
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID de usuário inválido.');
    }
    const usuario = await this.userModel
      .findById(id)
      .select('-senhaHash')
      .exec();
    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    return this.removerSenha(usuario);
  }

  async findByEmailParaAutenticacao(email: string) {
    return this.userModel
      .findOne({ email: email.trim().toLowerCase() })
      .select('+senhaHash')
      .exec();
  }

  findActiveByEmail(email: string) {
    return this.userModel
      .findOne({ email: email.trim().toLowerCase(), ativo: true })
      .exec();
  }

  async addProfile(userId: string, profile: UserProfile): Promise<void> {
    const result = await this.userModel
      .updateOne(
        { _id: new Types.ObjectId(userId) },
        { $addToSet: { perfis: profile } },
      )
      .exec();

    if (result.matchedCount === 0) {
      throw new NotFoundException('Usuário não encontrado.');
    }
  }
}
