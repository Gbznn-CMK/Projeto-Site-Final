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
import {
  Profissional,
  ProfissionalDocument,
} from '../profissionais/schemas/profissionais.schema.js';
import {
  AssociarProfissionalDto,
  CreateServicoDto,
  UpdateServicoDto,
} from './dto/create-servico.dto.js';
import { ListarServicosDto } from './dto/listar-servicos.dto.js';
import { Servico, ServicoDocument } from './schemas/servicos.schema.js';
import { definedFields } from '../common/defined-fields.js';

@Injectable()
export class ServicosService {
  constructor(
    @InjectModel(Servico.name)
    private readonly servicoModel: Model<ServicoDocument>,
    @InjectModel(Profissional.name)
    private readonly profissionalModel: Model<ProfissionalDocument>,
    private readonly estabelecimentosService: EstabelecimentosService,
  ) {}

  async create(
    estabelecimentoId: string,
    actor: JwtPayload,
    dto: CreateServicoDto,
  ) {
    const estabelecimento =
      await this.estabelecimentosService.findOne(estabelecimentoId);
    this.assertOwner(estabelecimento.proprietarioId.toString(), actor);
    return this.servicoModel.create({
      nome: dto.nome,
      descricao: dto.descricao ?? '',
      preco: dto.preco,
      duracaoMinutos: dto.duracaoMinutos,
      categoria: dto.categoria,
      estabelecimentoId: estabelecimento._id,
      profissionais: [],
    });
  }

  async findAll(filters: ListarServicosDto) {
    if (
      filters.precoMin !== undefined &&
      filters.precoMax !== undefined &&
      filters.precoMin > filters.precoMax
    ) {
      throw new BadRequestException(
        'O preço mínimo não pode superar o preço máximo.',
      );
    }
    const query: Record<string, unknown> = { ativo: true };
    if (filters.estabelecimentoId) {
      const estabelecimento = await this.estabelecimentosService.findOne(
        filters.estabelecimentoId,
      );
      query.estabelecimentoId = estabelecimento._id;
    }
    if (filters.categoria)
      query.categoria = new RegExp(
        '^' + this.escapeRegex(filters.categoria.trim()) + '$',
        'i',
      );
    if (filters.precoMin !== undefined || filters.precoMax !== undefined) {
      query.preco = {
        ...(filters.precoMin !== undefined ? { $gte: filters.precoMin } : {}),
        ...(filters.precoMax !== undefined ? { $lte: filters.precoMax } : {}),
      };
    }
    if (filters.profissionalId) {
      if (!Types.ObjectId.isValid(filters.profissionalId))
        throw new BadRequestException('ID de profissional inválido.');
      query.profissionais = new Types.ObjectId(filters.profissionalId);
    }

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const [items, total] = await Promise.all([
      this.servicoModel
        .find(query)
        .sort({ nome: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({
          path: 'profissionais',
          match: { ativo: true },
          select: 'usuarioId estabelecimentoId especialidade bio foto',
        })
        .exec(),
      this.servicoModel.countDocuments(query).exec(),
    ]);
    items.forEach((servico) => this.removeNullProfessionals(servico));
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    this.assertId(id, 'serviço');
    const servico = await this.servicoModel
      .findOne({ _id: id, ativo: true })
      .populate({
        path: 'profissionais',
        match: { ativo: true },
        select: 'usuarioId estabelecimentoId especialidade bio foto',
      })
      .exec();
    if (!servico) throw new NotFoundException('Serviço não encontrado.');
    this.removeNullProfessionals(servico);
    return servico;
  }

  async update(id: string, actor: JwtPayload, dto: UpdateServicoDto) {
    const changes = definedFields(dto);
    if (Object.keys(changes).length === 0)
      throw new BadRequestException(
        'Informe ao menos um campo para atualizar.',
      );
    const servico = await this.findOne(id);
    await this.assertServiceOwner(servico.estabelecimentoId.toString(), actor);
    const updated = await this.servicoModel
      .findOneAndUpdate(
        { _id: id, ativo: true },
        { $set: changes },
        { returnDocument: 'after', runValidators: true },
      )
      .populate({
        path: 'profissionais',
        match: { ativo: true },
        select: 'usuarioId estabelecimentoId especialidade bio foto',
      })
      .exec();
    if (!updated) throw new NotFoundException('Serviço não encontrado.');
    this.removeNullProfessionals(updated);
    return updated;
  }

  async remove(id: string, actor: JwtPayload) {
    const servico = await this.findOne(id);
    await this.assertServiceOwner(servico.estabelecimentoId.toString(), actor);
    await this.servicoModel
      .findOneAndUpdate(
        { _id: id, ativo: true },
        { $set: { ativo: false } },
        { returnDocument: 'after' },
      )
      .exec();
    return { mensagem: 'Serviço desativado com sucesso.' };
  }

  async associateProfessional(
    id: string,
    actor: JwtPayload,
    dto: AssociarProfissionalDto,
  ) {
    this.assertId(dto.profissionalId, 'profissional');
    const servico = await this.findOne(id);
    await this.assertServiceOwner(servico.estabelecimentoId.toString(), actor);
    const profissional = await this.profissionalModel
      .findOne({
        _id: dto.profissionalId,
        estabelecimentoId: servico.estabelecimentoId,
        ativo: true,
      })
      .exec();
    if (!profissional)
      throw new NotFoundException(
        'Profissional ativo não encontrado neste estabelecimento.',
      );
    if (
      servico.profissionais.some((profissionalId) => {
        const idVinculado =
          (profissionalId as unknown as { _id?: Types.ObjectId } | null)?._id ??
          profissionalId;
        return idVinculado?.toString() === dto.profissionalId;
      })
    ) {
      throw new ConflictException(
        'Este profissional já está associado ao serviço.',
      );
    }
    const updated = await this.servicoModel
      .findOneAndUpdate(
        { _id: id, ativo: true },
        { $addToSet: { profissionais: profissional._id } },
        { returnDocument: 'after', runValidators: true },
      )
      .populate({
        path: 'profissionais',
        match: { ativo: true },
        select: 'usuarioId estabelecimentoId especialidade bio foto',
      })
      .exec();
    if (updated) this.removeNullProfessionals(updated);
    return updated;
  }

  async removeProfessional(
    id: string,
    profissionalId: string,
    actor: JwtPayload,
  ) {
    this.assertId(profissionalId, 'profissional');
    const servico = await this.findOne(id);
    await this.assertServiceOwner(servico.estabelecimentoId.toString(), actor);
    const profissional = await this.profissionalModel
      .findOne({
        _id: profissionalId,
        estabelecimentoId: servico.estabelecimentoId,
      })
      .exec();
    if (!profissional) {
      throw new NotFoundException(
        'Profissional não pertence a este estabelecimento.',
      );
    }
    const updated = await this.servicoModel
      .findOneAndUpdate(
        { _id: id, ativo: true },
        { $pull: { profissionais: new Types.ObjectId(profissionalId) } },
        { returnDocument: 'after' },
      )
      .populate({
        path: 'profissionais',
        match: { ativo: true },
        select: 'usuarioId estabelecimentoId especialidade bio foto',
      })
      .exec();
    if (updated) this.removeNullProfessionals(updated);
    return updated;
  }

  private async assertServiceOwner(
    estabelecimentoId: string,
    actor: JwtPayload,
  ) {
    const estabelecimento =
      await this.estabelecimentosService.findOne(estabelecimentoId);
    this.assertOwner(estabelecimento.proprietarioId.toString(), actor);
  }

  private assertOwner(ownerId: string, actor: JwtPayload) {
    if (ownerId !== actor.sub && !this.hasProfile(actor, 'admin')) {
      throw new ForbiddenException(
        'Somente o proprietário do estabelecimento pode gerenciar serviços.',
      );
    }
  }

  private hasProfile(actor: JwtPayload, profile: string) {
    return actor.perfil === profile || actor.perfis?.includes(profile) === true;
  }

  private assertId(id: string, type: string) {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestException('ID de ' + type + ' inválido.');
  }

  private escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private removeNullProfessionals(servico: ServicoDocument) {
    servico.set(
      'profissionais',
      (servico.profissionais as unknown as Array<Types.ObjectId | null>).filter(
        Boolean,
      ),
    );
  }
}
