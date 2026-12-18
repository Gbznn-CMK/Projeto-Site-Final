import { BadRequestException, ConflictException } from '@nestjs/common';
import 'reflect-metadata';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Estabelecimento } from '../estabelecimentos/schemas/estabelecimentos.schema.js';
import { Profissional } from '../profissionais/schemas/profissionais.schema.js';
import { Servico } from '../servicos/schemas/servicos.schema.js';
import { AgendamentosService } from './agendamentos.service.js';
import { Agendamento } from './schemas/agendamentos.schema.js';

const exec = <T>(value: T) => ({ exec: vi.fn().mockResolvedValue(value) });

describe('AgendamentosService', () => {
  let service: AgendamentosService;

  const clienteId = new Types.ObjectId();
  const estabelecimentoId = new Types.ObjectId();
  const profissionalId = new Types.ObjectId();
  const servicoId = new Types.ObjectId();
  const inicio = new Date(Date.now() + 5 * 24 * 60 * 60_000);
  inicio.setUTCSeconds(42, 123);
  const dto = {
    servicoId: servicoId.toString(),
    profissionalId: profissionalId.toString(),
    dataHora: inicio.toISOString(),
  };
  const actor = {
    sub: clienteId.toString(),
    email: 'cliente@example.com',
    perfil: 'cliente',
  };
  const servico = {
    _id: servicoId,
    estabelecimentoId,
    duracaoMinutos: 30,
    preco: 80,
    profissionais: [profissionalId],
  };
  const profissional = { _id: profissionalId };
  const agendamentoModel = {
    findOne: vi.fn(),
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
  };
  const servicoModel = { findOne: vi.fn() };
  const profissionalModel = {
    findOne: vi.fn(),
    findById: vi.fn(),
    find: vi.fn(),
  };
  const estabelecimentoModel = { findById: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    servicoModel.findOne.mockReturnValue(exec(servico));
    profissionalModel.findOne.mockReturnValue(exec(profissional));
    agendamentoModel.findOne.mockReturnValue(exec(null));
    agendamentoModel.find.mockReturnValue(exec([]));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgendamentosService,
        {
          provide: getModelToken(Agendamento.name),
          useValue: agendamentoModel,
        },
        { provide: getModelToken(Servico.name), useValue: servicoModel },
        {
          provide: getModelToken(Profissional.name),
          useValue: profissionalModel,
        },
        {
          provide: getModelToken(Estabelecimento.name),
          useValue: estabelecimentoModel,
        },
      ],
    }).compile();
    service = module.get(AgendamentosService);
  });

  it('stores the full interval and atomically indexed minute slots', async () => {
    agendamentoModel.create.mockResolvedValue({ _id: new Types.ObjectId() });

    await service.create(actor, dto);

    expect(agendamentoModel.findOne.mock.calls[0][0]).toMatchObject({
      profissionalId,
      status: { $in: ['pendente', 'confirmado'] },
      dataHora: { $lt: new Date(inicio.getTime() + 30 * 60_000 - 42_123) },
      dataHoraFim: { $gt: new Date(inicio.getTime() - 42_123) },
    });

    const created = agendamentoModel.create.mock.calls[0][0] as {
      dataHora: Date;
      dataHoraFim: Date;
      slots: number[];
    };
    expect(created.dataHora.getUTCSeconds()).toBe(0);
    expect(created.dataHora.getUTCMilliseconds()).toBe(0);
    expect(created.dataHoraFim.getTime() - created.dataHora.getTime()).toBe(
      30 * 60_000,
    );
    expect(created.slots).toHaveLength(30);
    expect(new Set(created.slots).size).toBe(30);
  });

  it('rejects an interval already occupied by an appointment', async () => {
    agendamentoModel.findOne.mockReturnValue(
      exec({ _id: new Types.ObjectId(), dataHoraFim: new Date() }),
    );

    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(agendamentoModel.create).not.toHaveBeenCalled();
  });

  it('maps a unique-slot race to a conflict response', async () => {
    agendamentoModel.create.mockRejectedValue(
      Object.assign(new Error('duplicate key'), { code: 11000 }),
    );

    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('surfaces database errors unrelated to a duplicate slot', async () => {
    const error = new Error('database unavailable');
    agendamentoModel.create.mockRejectedValue(error);

    await expect(service.create(actor, dto)).rejects.toBe(error);
  });

  it('rejects appointments that start in the past', async () => {
    await expect(
      service.create(actor, {
        ...dto,
        dataHora: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(agendamentoModel.findOne).not.toHaveBeenCalled();
  });

  it('rejects unsupported status transitions', async () => {
    agendamentoModel.findById.mockReturnValue(
      exec({
        _id: new Types.ObjectId(),
        clienteId,
        profissionalId,
        estabelecimentoId,
        status: 'concluido',
      }),
    );
    profissionalModel.findById.mockReturnValue(exec(null));
    estabelecimentoModel.findById.mockReturnValue(exec(null));

    await expect(
      service.updateStatus(new Types.ObjectId().toString(), actor, {
        status: 'cancelado',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
