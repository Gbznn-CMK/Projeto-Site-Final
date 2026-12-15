import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Estabelecimento } from './schemas/estabelecimentos.schema.js';
import { EstabelecimentosService } from './estabelecimentos.service.js';

describe('EstabelecimentosService', () => {
  let service: EstabelecimentosService;
  const estabelecimentoId = new Types.ObjectId().toString();
  const proprietarioId = new Types.ObjectId().toString();

  const model = {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findByIdAndUpdate: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EstabelecimentosService,
        { provide: getModelToken(Estabelecimento.name), useValue: model },
      ],
    }).compile();

    service = module.get(EstabelecimentosService);
  });

  it('lists only active establishments', async () => {
    const exec = vi.fn().mockResolvedValue([]);
    model.find.mockReturnValue({ exec });

    await service.findAll();

    expect(model.find).toHaveBeenCalledWith({ ativo: true });
  });

  it('refuses updates by a non-owner', async () => {
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        proprietarioId: new Types.ObjectId(proprietarioId),
      }),
    });

    await expect(
      service.update(
        estabelecimentoId,
        { nome: 'Novo nome' },
        new Types.ObjectId().toString(),
        false,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('soft-deletes the establishment for its owner', async () => {
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        proprietarioId: new Types.ObjectId(proprietarioId),
      }),
    });
    const exec = vi.fn().mockResolvedValue({});
    model.findByIdAndUpdate.mockReturnValue({ exec });

    await service.remove(estabelecimentoId, proprietarioId, false);

    expect(model.findByIdAndUpdate).toHaveBeenCalledWith(
      estabelecimentoId,
      { $set: { ativo: false } },
      { returnDocument: 'after' },
    );
  });

  it('rejects attempts to access deactivated establishments', async () => {
    model.findOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });

    await expect(service.findOne(estabelecimentoId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
