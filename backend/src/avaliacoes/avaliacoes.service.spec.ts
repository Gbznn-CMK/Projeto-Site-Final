import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Agendamento } from '../agendamentos/schemas/agendamentos.schema.js';
import { Estabelecimento } from '../estabelecimentos/schemas/estabelecimentos.schema.js';
import { Profissional } from '../profissionais/schemas/profissionais.schema.js';
import { Avaliacao } from './schemas/avaliacoes.schema.js';
import { AvaliacoesService } from './avaliacoes.service.js';

describe('AvaliacoesService', () => {
  let service: AvaliacoesService;
  const clienteId = new Types.ObjectId().toString();
  const agendamentoId = new Types.ObjectId().toString();
  const agendamento = {
    _id: new Types.ObjectId(agendamentoId),
    clienteId: new Types.ObjectId(clienteId),
    profissionalId: new Types.ObjectId(),
    estabelecimentoId: new Types.ObjectId(),
    status: 'concluido',
  };
  const avaliacaoModel = {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn(),
    aggregate: vi.fn(),
  };
  const agendamentoModel = { findById: vi.fn() };
  const profissionalModel = { updateOne: vi.fn() };
  const estabelecimentoModel = { updateOne: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AvaliacoesService,
        { provide: getModelToken(Avaliacao.name), useValue: avaliacaoModel },
        {
          provide: getModelToken(Agendamento.name),
          useValue: agendamentoModel,
        },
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
    service = module.get(AvaliacoesService);
  });

  it('rejects a second evaluation for the same appointment', async () => {
    agendamentoModel.findById.mockReturnValue({
      exec: vi.fn().mockResolvedValue(agendamento),
    });
    avaliacaoModel.create.mockRejectedValue(
      Object.assign(new Error(), { code: 11000 }),
    );

    await expect(
      service.create(
        { sub: clienteId, perfil: 'cliente', email: 'client@test.com' },
        { agendamentoId, notaProfissional: 5, notaEstabelecimento: 4 },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an evaluation before the appointment is completed', async () => {
    agendamentoModel.findById.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ ...agendamento, status: 'confirmado' }),
    });

    await expect(
      service.create(
        { sub: clienteId, perfil: 'cliente', email: 'client@test.com' },
        { agendamentoId, notaProfissional: 5, notaEstabelecimento: 4 },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(avaliacaoModel.create).not.toHaveBeenCalled();
  });

  it('rejects evaluation by a user who is not the appointment client', async () => {
    agendamentoModel.findById.mockReturnValue({
      exec: vi.fn().mockResolvedValue(agendamento),
    });

    await expect(
      service.create(
        {
          sub: new Types.ObjectId().toString(),
          perfil: 'cliente',
          email: 'other@test.com',
        },
        { agendamentoId, notaProfissional: 5, notaEstabelecimento: 4 },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(avaliacaoModel.create).not.toHaveBeenCalled();
  });

  it('preserves required scores when updating only one score', async () => {
    const avaliacao = {
      clienteId: new Types.ObjectId(clienteId),
      profissionalId: agendamento.profissionalId,
      estabelecimentoId: agendamento.estabelecimentoId,
      notaProfissional: 5,
      notaEstabelecimento: 4,
      comentario: 'Atendimento ótimo',
      save: vi.fn().mockResolvedValue(undefined),
    };
    avaliacaoModel.findById.mockReturnValue({
      exec: vi.fn().mockResolvedValue(avaliacao),
    });
    avaliacaoModel.aggregate.mockResolvedValue([]);
    profissionalModel.updateOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(undefined),
    });
    estabelecimentoModel.updateOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(undefined),
    });

    await service.update(
      new Types.ObjectId().toString(),
      { sub: clienteId, perfil: 'cliente', email: 'client@test.com' },
      { notaProfissional: 3 },
    );

    expect(avaliacao.notaProfissional).toBe(3);
    expect(avaliacao.notaEstabelecimento).toBe(4);
    expect(avaliacao.comentario).toBe('Atendimento ótimo');
    expect(avaliacao.save).toHaveBeenCalledOnce();
  });
});
