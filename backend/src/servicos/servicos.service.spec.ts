import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EstabelecimentosService } from '../estabelecimentos/estabelecimentos.service.js';
import { Profissional } from '../profissionais/schemas/profissionais.schema.js';
import { Servico } from './schemas/servicos.schema.js';
import { ServicosService } from './servicos.service.js';

describe('ServicosService', () => {
  let service: ServicosService;
  const estabelecimentoId = new Types.ObjectId();
  const proprietarioId = new Types.ObjectId().toString();
  const profissionalId = new Types.ObjectId();
  const serviceId = new Types.ObjectId().toString();
  const actor = {
    sub: proprietarioId,
    perfil: 'prestador',
    email: 'owner@test.com',
  };
  const servicoModel = {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  };
  const profissionalModel = { findOne: vi.fn() };
  const estabelecimentosService = { findOne: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicosService,
        { provide: getModelToken(Servico.name), useValue: servicoModel },
        {
          provide: getModelToken(Profissional.name),
          useValue: profissionalModel,
        },
        { provide: EstabelecimentosService, useValue: estabelecimentosService },
      ],
    }).compile();
    service = module.get(ServicosService);
  });

  it('rejects associating a professional from another establishment', async () => {
    estabelecimentosService.findOne.mockResolvedValue({
      _id: estabelecimentoId,
      proprietarioId: new Types.ObjectId(proprietarioId),
    });
    servicoModel.findOne.mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue({
        _id: serviceId,
        estabelecimentoId,
        profissionais: [],
        set: vi.fn(),
      }),
    });
    profissionalModel.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });

    await expect(
      service.associateProfessional(serviceId, actor, {
        profissionalId: profissionalId.toString(),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(profissionalModel.findOne).toHaveBeenCalledWith({
      _id: profissionalId.toString(),
      estabelecimentoId,
      ativo: true,
    });
    expect(servicoModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('allows only the establishment owner or an admin to change its services', async () => {
    estabelecimentosService.findOne.mockResolvedValue({
      _id: estabelecimentoId,
      proprietarioId: new Types.ObjectId(),
    });

    await expect(
      service.create(estabelecimentoId.toString(), actor, {
        nome: 'Corte',
        descricao: '',
        preco: 0,
        duracaoMinutos: 30,
        categoria: 'Cabelo',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(servicoModel.create).not.toHaveBeenCalled();
  });
});
