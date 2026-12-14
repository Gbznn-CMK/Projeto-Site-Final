import {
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

@Injectable()
export class EstabelecimentosService {
  constructor(
    @InjectModel(Estabelecimento.name)
    private readonly estabelecimentoModel: Model<EstabelecimentoDocument>,
  ) {}

  async create(dto: CreateEstabelecimentoDto, proprietarioId: string) {
    const estabelecimento = await this.estabelecimentoModel.create({
      ...dto,
      proprietarioId: new Types.ObjectId(proprietarioId),
    });

    return estabelecimento;
  }

  async findAll() {
    return this.estabelecimentoModel.find().exec();
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID de estabelecimento inválido.');
    }

    const estabelecimento = await this.estabelecimentoModel.findById(id).exec();

    if (!estabelecimento) {
      throw new NotFoundException('Estabelecimento não encontrado.');
    }

    return estabelecimento;
  }
}
