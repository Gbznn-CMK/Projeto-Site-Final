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

@Injectable()
export class AgendamentosService {
  constructor(
    @InjectModel(Agendamento.name)
    private readonly agendamentoModel: Model<AgendamentoDocument>,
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
    const estabelecimento = await this.estabelecimentoModel
      .findOne({ _id: servico.estabelecimentoId, ativo: true })
      .exec();
    if (!estabelecimento) {
      throw new NotFoundException('Estabelecimento ativo não encontrado.');
    }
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
    dataHora.setUTCSeconds(0, 0);
    if (dataHora.getTime() <= Date.now())
      throw new BadRequestException('O agendamento deve ocorrer no futuro.');
    const dataHoraFim = new Date(
      dataHora.getTime() + servico.duracaoMinutos * 60_000,
    );
    const activeStatuses: StatusAgendamento[] = ['pendente', 'confirmado'];
    const activeAppointment = {
      profissionalId: profissional._id,
      status: { $in: activeStatuses },
    };
    const conflito = await this.agendamentoModel
      .findOne({
        ...activeAppointment,
        dataHora: { $lt: dataHoraFim },
        dataHoraFim: { $gt: dataHora },
      })
      .exec();
    if (conflito)
      throw new ConflictException('O horário solicitado não está disponível.');
    const primeiroMinuto = dataHora.getTime() / 60_000;
    try {
      return await this.agendamentoModel.create({
        clienteId: new Types.ObjectId(actor.sub),
        profissionalId: profissional._id,
        estabelecimentoId: servico.estabelecimentoId,
        servicoId: servico._id,
        dataHora,
        dataHoraFim,
        duracaoMinutos: servico.duracaoMinutos,
        slots: Array.from(
          { length: servico.duracaoMinutos },
          (_, minute) => primeiroMinuto + minute,
        ),
        valor: servico.preco,
      });
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'O horário solicitado não está disponível.',
        );
      }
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
    const updated = await this.agendamentoModel
      .findOneAndUpdate(
        { _id: agendamento._id, status: agendamento.status },
        { $set: { status: dto.status } },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
    if (!updated) {
      throw new ConflictException(
        'O agendamento foi alterado. Atualize os dados e tente novamente.',
      );
    }
    return updated;
  }

  private hasProfile(actor: JwtPayload, profile: string) {
    return actor.perfil === profile || actor.perfis?.includes(profile) === true;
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
