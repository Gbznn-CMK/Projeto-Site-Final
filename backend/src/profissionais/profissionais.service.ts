import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { JwtPayload } from '../auth/guards/jwt-auth.guard.js';
import { EstabelecimentosService } from '../estabelecimentos/estabelecimentos.service.js';
import { UsersService } from '../users/users.service.js';
import { CreateProfissionalDto } from './dto/create-profissional.dto.js';
import { UpdateProfissionalDto } from './dto/update-profissional.dto.js';
import {
  Profissional,
  ProfissionalDocument,
} from './schemas/profissionais.schema.js';
import { definedFields } from '../common/defined-fields.js';

@Injectable()
export class ProfissionaisService {
  constructor(
    @InjectModel(Profissional.name)
    private readonly profissionalModel: Model<ProfissionalDocument>,
    private readonly estabelecimentosService: EstabelecimentosService,
    private readonly usersService: UsersService,
  ) {}

  async create(
    estabelecimentoId: string,
    actor: JwtPayload,
    dto: CreateProfissionalDto,
  ) {
    const estabelecimento =
      await this.estabelecimentosService.findOne(estabelecimentoId);
    this.assertOwner(estabelecimento.proprietarioId.toString(), actor);

    const usuario = await this.usersService.findActiveByEmail(dto.email);

    if (!usuario) {
      throw new NotFoundException(
        'Não foi encontrado um usuário ativo com esse e-mail.',
      );
    }

    const vinculo = {
      usuarioId: usuario._id,
      estabelecimentoId: estabelecimento._id,
    };
    const vinculoExistente = await this.profissionalModel
      .findOne(vinculo)
      .exec();

    if (vinculoExistente) {
      throw new ConflictException(
        'Esse usuário já está vinculado a este estabelecimento.',
      );
    }

    let profissional: ProfissionalDocument;
    try {
      profissional = await this.profissionalModel.create({
        ...vinculo,
        especialidade: dto.especialidade,
        bio: dto.bio,
        foto: dto.foto,
      });
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'Esse usuário já está vinculado a este estabelecimento.',
        );
      }
      throw error;
    }

    await this.usersService.addProfile(usuario._id.toString(), 'profissional');
    return profissional;
  }

  async findByEstabelecimento(estabelecimentoId: string) {
    const estabelecimento =
      await this.estabelecimentosService.findOne(estabelecimentoId);

    return this.profissionalModel
      .find({ estabelecimentoId: estabelecimento._id, ativo: true })
      .exec();
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID de profissional inválido.');
    }

    const profissional = await this.profissionalModel
      .findOne({ _id: id, ativo: true })
      .exec();

    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado.');
    }

    return profissional;
  }

  async update(id: string, actor: JwtPayload, dto: UpdateProfissionalDto) {
    const changes = definedFields(dto);
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException(
        'Informe ao menos um campo para atualizar.',
      );
    }

    const profissional = await this.findOne(id);
    const estabelecimento = await this.estabelecimentosService.findOne(
      profissional.estabelecimentoId.toString(),
    );
    const isAdmin = this.hasProfile(actor, 'admin');
    const isOwner =
      estabelecimento.proprietarioId.toString() === actor.sub || isAdmin;
    const isSelf = profissional.usuarioId.toString() === actor.sub;

    if (!isOwner && !isSelf) {
      throw new ForbiddenException('Você não pode alterar este profissional.');
    }

    if (!isOwner && isSelf && changes.especialidade !== undefined) {
      throw new ForbiddenException(
        'O profissional pode alterar apenas a bio e a foto.',
      );
    }

    const update: Partial<
      Pick<Profissional, 'especialidade' | 'bio' | 'foto'>
    > = {};
    if (isOwner && changes.especialidade !== undefined) {
      update.especialidade = changes.especialidade;
    }
    if (changes.bio !== undefined) {
      update.bio = changes.bio;
    }
    if (changes.foto !== undefined) {
      update.foto = changes.foto;
    }
    const updated = await this.profissionalModel
      .findOneAndUpdate(
        { _id: id, ativo: true },
        { $set: update },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Profissional não encontrado.');
    }

    return updated;
  }

  async remove(id: string, actor: JwtPayload) {
    const profissional = await this.findOne(id);
    const estabelecimento = await this.estabelecimentosService.findOne(
      profissional.estabelecimentoId.toString(),
    );
    this.assertOwner(estabelecimento.proprietarioId.toString(), actor);

    await this.profissionalModel
      .findOneAndUpdate(
        { _id: id, ativo: true },
        { $set: { ativo: false } },
        { returnDocument: 'after' },
      )
      .exec();

    return { mensagem: 'Profissional desativado com sucesso.' };
  }

  private assertOwner(ownerId: string, actor: JwtPayload): void {
    if (ownerId !== actor.sub && !this.hasProfile(actor, 'admin')) {
      throw new ForbiddenException(
        'Somente o proprietário do estabelecimento pode gerenciar profissionais.',
      );
    }
  }

  private hasProfile(actor: JwtPayload, profile: string): boolean {
    return actor.perfil === profile || actor.perfis?.includes(profile) === true;
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    );
  }
}
