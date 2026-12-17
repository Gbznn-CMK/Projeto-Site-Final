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
  Estabelecimento,
  EstabelecimentoDocument,
} from '../estabelecimentos/schemas/estabelecimentos.schema.js';
import {
  Profissional,
  ProfissionalDocument,
} from '../profissionais/schemas/profissionais.schema.js';
import {
  Servico,
  ServicoDocument,
} from '../servicos/schemas/servicos.schema.js';
import {
  CreateAgendamentoDto,
  UpdateAgendamentoStatusDto,
} from './dto/create-agendamento.dto.js';
import {
  Agendamento,
  AgendamentoDocument,
  StatusAgendamento,
} from './schemas/agendamentos.schema.js';
import {
  AgendamentoSlot,
  AgendamentoSlotDocument,
} from './schemas/agendamento-slots.schema.js';

@Injectable()
export class AgendamentosService {
  constructor(
    @InjectModel(Agendamento.name)
    private readonly agendamentoModel: Model<AgendamentoDocument>,
    @InjectModel(AgendamentoSlot.name)
    private readonly agendamentoSlotModel: Model<AgendamentoSlotDocument>,
    @InjectModel(Servico.name)
    private readonly servicoModel: Model<ServicoDocument>,
    @InjectModel(Profissional.name)
    private readonly profissionalModel: Model<ProfissionalDocument>,
    @InjectModel(Estabelecimento.name)
    private readonly estabelecimentoModel: Model<EstabelecimentoDocument>,
  ) {}

  async create(actor: JwtPayload, dto: CreateAgendamentoDto) {
    const servico = await this.servicoModel
      .findOne({ _id: dto.servicoId, ativo: true })
      .exec();
    if (!servico) throw new NotFoundException('Serviço ativo não encontrado.');
    const profissional = await this.profissionalModel
      .findOne({
        _id: dto.profissionalId,
        estabelecimentoId: servico.estabelecimentoId,
        ativo: true,
      })
      .exec();
    if (
      !profissional ||
      !servico.profissionais.some((id) => id.toString() === dto.profissionalId)
    ) {
      throw new BadRequestException(
        'O profissional não executa este serviço neste estabelecimento.',
      );
    }
    const dataHora = new Date(dto.dataHora);
    if (dataHora.getTime() <= Date.now())
      throw new BadRequestException('O agendamento deve ocorrer no futuro.');
    if (dataHora.getSeconds() !== 0 || dataHora.getMilliseconds() !== 0) {
      throw new BadRequestException(
        'O horário do agendamento deve ser informado em minutos inteiros.',
      );
    }
    const termino = new Date(
      dataHora.getTime() + servico.duracaoMinutos * 60_000,
    );
    const conflito = await this.agendamentoModel
      .findOne({
        profissionalId: profissional._id,
        status: { $in: ['pendente', 'confirmado'] },
        $expr: {
          $and: [
            { $lt: ['$dataHora', termino] },
            {
              $gt: [
                {
                  $dateAdd: {
                    startDate: '$dataHora',
                    unit: 'minute',
                    amount: '$duracaoMinutos',
                  },
                },
                dataHora,
              ],
            },
          ],
        },
      })
      .exec();
    if (conflito)
      throw new ConflictException('O horário solicitado não está disponível.');
    const agendamentoId = new Types.ObjectId();
    await this.reserveSlots(profissional._id, dataHora, termino, agendamentoId);
    try {
      return await this.agendamentoModel.create({
        _id: agendamentoId,
        clienteId: new Types.ObjectId(actor.sub),
        profissionalId: profissional._id,
        estabelecimentoId: servico.estabelecimentoId,
        servicoId: servico._id,
        dataHora,
        duracaoMinutos: servico.duracaoMinutos,
        valor: servico.preco,
      });
    } catch (error) {
      await this.agendamentoSlotModel.deleteMany({ agendamentoId }).exec();
      throw error;
    }
  }

  async findMine(actor: JwtPayload) {
    const filters: Record<string, unknown>[] = [];
    const actorId = new Types.ObjectId(actor.sub);
    if (this.hasProfile(actor, 'cliente')) {
      filters.push({ clienteId: actorId });
    }
    if (this.hasProfile(actor, 'profissional')) {
      const profissionais = await this.profissionalModel
        .find({ usuarioId: actorId, ativo: true })
        .select('_id')
        .exec();
      if (profissionais.length > 0) {
        filters.push({
          profissionalId: {
            $in: profissionais.map((professional) => professional._id),
          },
        });
      }
    }
    if (this.hasProfile(actor, 'prestador')) {
      const establishments = await this.estabelecimentoModel
        .find({ proprietarioId: actorId, ativo: true })
        .select('_id')
        .exec();
      if (establishments.length > 0) {
        filters.push({
          estabelecimentoId: { $in: establishments.map((item) => item._id) },
        });
      }
    }
    if (filters.length === 0) return [];
    return this.agendamentoModel
      .find({ $or: filters })
      .sort({ dataHora: -1 })
      .exec();
  }

  async updateStatus(
    id: string,
    actor: JwtPayload,
    dto: UpdateAgendamentoStatusDto,
  ) {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestException('ID de agendamento inválido.');
    const agendamento = await this.agendamentoModel.findById(id).exec();
    if (!agendamento)
      throw new NotFoundException('Agendamento não encontrado.');
    const profissional = await this.profissionalModel
      .findById(agendamento.profissionalId)
      .exec();
    const estabelecimento = await this.estabelecimentoModel
      .findById(agendamento.estabelecimentoId)
      .exec();
    const clientePodeCancelar =
      dto.status === 'cancelado' &&
      agendamento.clienteId.toString() === actor.sub;
    const autorizado =
      clientePodeCancelar ||
      (this.hasProfile(actor, 'profissional') &&
        profissional?.usuarioId.toString() === actor.sub) ||
      (this.hasProfile(actor, 'prestador') &&
        estabelecimento?.proprietarioId.toString() === actor.sub) ||
      this.hasProfile(actor, 'admin');
    if (!autorizado)
      throw new ForbiddenException('Você não pode atualizar este agendamento.');

    const transitions: Record<StatusAgendamento, StatusAgendamento[]> = {
      pendente: ['confirmado', 'cancelado'],
      confirmado: ['concluido', 'cancelado'],
      concluido: [],
      cancelado: [],
    };
    if (!transitions[agendamento.status].includes(dto.status)) {
      throw new BadRequestException('Transição de status não permitida.');
    }
    agendamento.status = dto.status;
    const updated = await agendamento.save();
    if (dto.status === 'cancelado') {
      await this.agendamentoSlotModel
        .deleteMany({ agendamentoId: agendamento._id })
        .exec();
    }
    return updated;
  }

  private hasProfile(actor: JwtPayload, profile: string) {
    return actor.perfil === profile || actor.perfis?.includes(profile) === true;
  }

  private async reserveSlots(
    profissionalId: Types.ObjectId,
    inicio: Date,
    termino: Date,
    agendamentoId: Types.ObjectId,
  ) {
    const slots: Array<{
      profissionalId: Types.ObjectId;
      inicio: Date;
      agendamentoId: Types.ObjectId;
    }> = [];
    for (
      let horario = inicio.getTime();
      horario < termino.getTime();
      horario += 60_000
    ) {
      slots.push({
        profissionalId,
        inicio: new Date(horario),
        agendamentoId,
      });
    }
    await this.agendamentoSlotModel.init();
    try {
      await this.agendamentoSlotModel.insertMany(slots, { ordered: true });
    } catch (error) {
      await this.agendamentoSlotModel.deleteMany({ agendamentoId }).exec();
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'O horário solicitado não está disponível.',
        );
      }
      throw error;
    }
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
