import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  Estabelecimento,
  EstabelecimentoDocument,
} from './schemas/estabelecimentos.schema.js';

import { CreateEstabelecimentoDto } from './dto/create-estabelecimento.dto.js';
import { UpdateEstabelecimentoDto } from './dto/update-estabelecimento.dto.js';

@Injectable()
export class EstabelecimentosService {
  constructor(
    @InjectModel(Estabelecimento.name)
    private readonly estabelecimentoModel: Model<EstabelecimentoDocument>,
  ) {}

  async create(dto: CreateEstabelecimentoDto, proprietarioId: string) {
    const estabelecimento = await this.estabelecimentoModel.create({
      nome: dto.nome,
      descricao: dto.descricao,
      categoria: dto.categoria,
      endereco: dto.endereco,
      proprietarioId: new Types.ObjectId(proprietarioId),
    });

    return estabelecimento;
  }

  async findAll() {
    return this.estabelecimentoModel.find({ ativo: true }).exec();
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID de estabelecimento inválido.');
    }

    const estabelecimento = await this.estabelecimentoModel
      .findOne({ _id: id, ativo: true })
      .exec();

    if (!estabelecimento) {
      throw new NotFoundException('Estabelecimento não encontrado.');
    }

    return estabelecimento;
  }

  async update(
    id: string,
    dto: UpdateEstabelecimentoDto,
    userId: string,
    isAdmin: boolean,
  ) {
    const estabelecimento = await this.findOne(id);
    this.assertOwner(
      estabelecimento.proprietarioId.toString(),
      userId,
      isAdmin,
    );

    return this.estabelecimentoModel
      .findByIdAndUpdate(
        id,
        { $set: dto },
        {
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .exec();
  }

  async remove(id: string, userId: string, isAdmin: boolean) {
    const estabelecimento = await this.findOne(id);
    this.assertOwner(
      estabelecimento.proprietarioId.toString(),
      userId,
      isAdmin,
    );

    await this.estabelecimentoModel
      .findByIdAndUpdate(
        id,
        { $set: { ativo: false } },
        { returnDocument: 'after' },
      )
      .exec();

    return { mensagem: 'Estabelecimento desativado com sucesso.' };
  }

  private assertOwner(ownerId: string, userId: string, isAdmin: boolean): void {
    if (!isAdmin && ownerId !== userId) {
      throw new ForbiddenException(
        'Você não possui permissão para alterar este estabelecimento.',
      );
    }
  }
}
