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
import {
  Agendamento,
  AgendamentoDocument,
} from '../agendamentos/schemas/agendamentos.schema.js';
import {
  Estabelecimento,
  EstabelecimentoDocument,
} from '../estabelecimentos/schemas/estabelecimentos.schema.js';
import {
  Profissional,
  ProfissionalDocument,
} from '../profissionais/schemas/profissionais.schema.js';
import { CreateAvaliacaoDto, UpdateAvaliacaoDto } from './dto/avaliacao.dto.js';
import { ListarAvaliacoesDto } from './dto/listar-avaliacoes.dto.js';
import { Avaliacao, AvaliacaoDocument } from './schemas/avaliacoes.schema.js';
import { definedFields } from '../common/defined-fields.js';

@Injectable()
export class AvaliacoesService {
  constructor(
    @InjectModel(Avaliacao.name)
    private readonly avaliacaoModel: Model<AvaliacaoDocument>,
    @InjectModel(Agendamento.name)
    private readonly agendamentoModel: Model<AgendamentoDocument>,
    @InjectModel(Profissional.name)
    private readonly profissionalModel: Model<ProfissionalDocument>,
    @InjectModel(Estabelecimento.name)
    private readonly estabelecimentoModel: Model<EstabelecimentoDocument>,
  ) {}

  async create(actor: JwtPayload, dto: CreateAvaliacaoDto) {
    this.assertId(dto.agendamentoId, 'agendamento');
    const agendamento = await this.agendamentoModel
      .findById(dto.agendamentoId)
      .exec();
    if (!agendamento)
      throw new NotFoundException('Agendamento não encontrado.');
    if (agendamento.clienteId.toString() !== actor.sub) {
      throw new ForbiddenException(
        'Somente o cliente do agendamento pode avaliá-lo.',
      );
    }
    if (agendamento.status !== 'concluido') {
      throw new BadRequestException(
        'Só é possível avaliar um atendimento concluído.',
      );
    }

    let avaliacao: AvaliacaoDocument;
    try {
      avaliacao = await this.avaliacaoModel.create({
        agendamentoId: dto.agendamentoId,
        notaProfissional: dto.notaProfissional,
        notaEstabelecimento: dto.notaEstabelecimento,
        comentario: dto.comentario,
        clienteId: agendamento.clienteId,
        profissionalId: agendamento.profissionalId,
        estabelecimentoId: agendamento.estabelecimentoId,
      });
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'Este atendimento já possui uma avaliação.',
        );
      }
      throw error;
    }
    await this.recalculate(
      agendamento.profissionalId,
      agendamento.estabelecimentoId,
    );
    return avaliacao;
  }

  async findAll(filters: ListarAvaliacoesDto) {
    if (!filters.profissionalId && !filters.estabelecimentoId) {
      throw new BadRequestException(
        'Informe profissionalId ou estabelecimentoId.',
      );
    }
    const query: Record<string, Types.ObjectId> = {};
    if (filters.profissionalId) {
      this.assertId(filters.profissionalId, 'profissional');
      query.profissionalId = new Types.ObjectId(filters.profissionalId);
    }
    if (filters.estabelecimentoId) {
      this.assertId(filters.estabelecimentoId, 'estabelecimento');
      query.estabelecimentoId = new Types.ObjectId(filters.estabelecimentoId);
    }
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const [items, total] = await Promise.all([
      this.avaliacaoModel
        .find(query)
        .select('-clienteId')
        .sort({ criadoEm: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.avaliacaoModel.countDocuments(query).exec(),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async update(id: string, actor: JwtPayload, dto: UpdateAvaliacaoDto) {
    this.assertId(id, 'avaliação');
    const changes = definedFields(dto);
    if (Object.keys(changes).length === 0)
      throw new BadRequestException(
        'Informe ao menos um campo para atualizar.',
      );
    const avaliacao = await this.avaliacaoModel.findById(id).exec();
    if (!avaliacao) throw new NotFoundException('Avaliação não encontrada.');
    if (avaliacao.clienteId.toString() !== actor.sub)
      throw new ForbiddenException(
        'Você só pode editar sua própria avaliação.',
      );
    if (changes.notaProfissional !== undefined) {
      avaliacao.notaProfissional = changes.notaProfissional;
    }
    if (changes.notaEstabelecimento !== undefined) {
      avaliacao.notaEstabelecimento = changes.notaEstabelecimento;
    }
    if (changes.comentario !== undefined) {
      avaliacao.comentario = changes.comentario;
    }
    await avaliacao.save();
    await this.recalculate(
      avaliacao.profissionalId,
      avaliacao.estabelecimentoId,
    );
    return avaliacao;
  }

  async remove(id: string, actor: JwtPayload) {
    this.assertId(id, 'avaliação');
    const avaliacao = await this.avaliacaoModel.findById(id).exec();
    if (!avaliacao) throw new NotFoundException('Avaliação não encontrada.');
    if (avaliacao.clienteId.toString() !== actor.sub)
      throw new ForbiddenException(
        'Você só pode remover sua própria avaliação.',
      );
    await avaliacao.deleteOne();
    await this.recalculate(
      avaliacao.profissionalId,
      avaliacao.estabelecimentoId,
    );
    return { mensagem: 'Avaliação removida com sucesso.' };
  }

  private async recalculate(
    profissionalId: Types.ObjectId,
    estabelecimentoId: Types.ObjectId,
  ) {
    const [profissionalStats, estabelecimentoStats] = await Promise.all([
      this.avaliacaoModel.aggregate<{ media: number; total: number }>([
        { $match: { profissionalId } },
        {
          $group: {
            _id: null,
            media: { $avg: '$notaProfissional' },
            total: { $sum: 1 },
          },
        },
      ]),
      this.avaliacaoModel.aggregate<{ media: number; total: number }>([
        { $match: { estabelecimentoId } },
        {
          $group: {
            _id: null,
            media: { $avg: '$notaEstabelecimento' },
            total: { $sum: 1 },
          },
        },
      ]),
    ]);
    await Promise.all([
      this.profissionalModel
        .updateOne(
          { _id: profissionalId },
          {
            $set: {
              mediaAvaliacao: profissionalStats[0]?.media ?? 0,
              totalAvaliacoes: profissionalStats[0]?.total ?? 0,
            },
          },
        )
        .exec(),
      this.estabelecimentoModel
        .updateOne(
          { _id: estabelecimentoId },
          {
            $set: {
              mediaAvaliacao: estabelecimentoStats[0]?.media ?? 0,
              totalAvaliacoes: estabelecimentoStats[0]?.total ?? 0,
            },
          },
        )
        .exec(),
    ]);
  }

  private assertId(id: string, type: string) {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestException('ID de ' + type + ' inválido.');
  }

  private isDuplicateKeyError(error: unknown) {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    );
  }
}
