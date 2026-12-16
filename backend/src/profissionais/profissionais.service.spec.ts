import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EstabelecimentosService } from '../estabelecimentos/estabelecimentos.service.js';
import { UsersService } from '../users/users.service.js';
import { Profissional } from './schemas/profissionais.schema.js';
import { ProfissionaisService } from './profissionais.service.js';

describe('ProfissionaisService', () => {
  let service: ProfissionaisService;
  const estabelecimentoId = new Types.ObjectId().toString();
  const proprietarioId = new Types.ObjectId().toString();
  const usuarioId = new Types.ObjectId().toString();
  const profissionalId = new Types.ObjectId().toString();
  const owner = {
    sub: proprietarioId,
    perfil: 'prestador',
    email: 'owner@test.com',
  };
  const model = {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  };
  const estabelecimentosService = { findOne: vi.fn() };
  const usersService = {
    addProfile: vi.fn(),
    findActiveByEmail: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfissionaisService,
        { provide: getModelToken(Profissional.name), useValue: model },
        { provide: EstabelecimentosService, useValue: estabelecimentosService },
        { provide: UsersService, useValue: usersService },
      ],
    }).compile();

    service = module.get(ProfissionaisService);
  });

  it('creates a professional link and adds the professional profile', async () => {
    const estabelecimento = {
      _id: new Types.ObjectId(estabelecimentoId),
      proprietarioId: new Types.ObjectId(proprietarioId),
    };
    const usuario = { _id: new Types.ObjectId(usuarioId) };
    const profissional = { _id: new Types.ObjectId(profissionalId) };

    estabelecimentosService.findOne.mockResolvedValue(estabelecimento);
    usersService.findActiveByEmail.mockResolvedValue(usuario);
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });
    model.create.mockResolvedValue(profissional);
    usersService.addProfile.mockResolvedValue(undefined);

    await expect(
      service.create(estabelecimentoId, owner, {
        email: ' STAFF@example.com ',
        especialidade: 'Cabeleireira',
      }),
    ).resolves.toBe(profissional);

    expect(usersService.findActiveByEmail).toHaveBeenCalledWith(
      ' STAFF@example.com ',
    );
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({
        usuarioId: usuario._id,
        estabelecimentoId: estabelecimento._id,
        especialidade: 'Cabeleireira',
      }),
    );
    expect(usersService.addProfile).toHaveBeenCalledWith(
      usuarioId,
      'profissional',
    );
  });

  it('rejects duplicate user-establishment links', async () => {
    estabelecimentosService.findOne.mockResolvedValue({
      _id: new Types.ObjectId(estabelecimentoId),
      proprietarioId: new Types.ObjectId(proprietarioId),
    });
    usersService.findActiveByEmail.mockResolvedValue({
      _id: new Types.ObjectId(usuarioId),
    });
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ _id: profissionalId }),
    });

    await expect(
      service.create(estabelecimentoId, owner, {
        email: 'staff@example.com',
        especialidade: 'Cabeleireira',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(model.create).not.toHaveBeenCalled();
  });

  it('maps a concurrent unique-index violation to a conflict', async () => {
    estabelecimentosService.findOne.mockResolvedValue({
      _id: new Types.ObjectId(estabelecimentoId),
      proprietarioId: new Types.ObjectId(proprietarioId),
    });
    usersService.findActiveByEmail.mockResolvedValue({
      _id: new Types.ObjectId(usuarioId),
    });
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });
    model.create.mockRejectedValue(Object.assign(new Error(), { code: 11000 }));

    await expect(
      service.create(estabelecimentoId, owner, {
        email: 'staff@example.com',
        especialidade: 'Cabeleireira',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an email that does not belong to an active user', async () => {
    estabelecimentosService.findOne.mockResolvedValue({
      _id: new Types.ObjectId(estabelecimentoId),
      proprietarioId: new Types.ObjectId(proprietarioId),
    });
    usersService.findActiveByEmail.mockResolvedValue(null);

    await expect(
      service.create(estabelecimentoId, owner, {
        email: 'missing@example.com',
        especialidade: 'Cabeleireira',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(model.create).not.toHaveBeenCalled();
  });

  it('rejects a provider who does not own the establishment', async () => {
    estabelecimentosService.findOne.mockResolvedValue({
      _id: new Types.ObjectId(estabelecimentoId),
      proprietarioId: new Types.ObjectId(),
    });

    await expect(
      service.create(estabelecimentoId, owner, {
        email: 'staff@example.com',
        especialidade: 'Cabeleireira',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersService.findActiveByEmail).not.toHaveBeenCalled();
  });

  it('lets the professional update their bio and photo only', async () => {
    const profissional = {
      _id: new Types.ObjectId(profissionalId),
      usuarioId: new Types.ObjectId(usuarioId),
      estabelecimentoId: new Types.ObjectId(estabelecimentoId),
    };
    const updated = { ...profissional, bio: 'Nova bio' };
    const actor = {
      sub: usuarioId,
      perfil: 'cliente',
      perfis: ['cliente', 'profissional'],
      email: 'staff@example.com',
    };
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(profissional),
    });
    estabelecimentosService.findOne.mockResolvedValue({
      proprietarioId: new Types.ObjectId(proprietarioId),
    });
    model.findOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(updated),
    });

    await expect(
      service.update(profissionalId, actor, { bio: 'Nova bio' }),
    ).resolves.toBe(updated);
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: profissionalId, ativo: true },
      { $set: { bio: 'Nova bio' } },
      { returnDocument: 'after', runValidators: true },
    );
  });

  it('does not let the professional change their specialty', async () => {
    model.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        usuarioId: new Types.ObjectId(usuarioId),
        estabelecimentoId: new Types.ObjectId(estabelecimentoId),
      }),
    });
    estabelecimentosService.findOne.mockResolvedValue({
      proprietarioId: new Types.ObjectId(proprietarioId),
    });

    await expect(
      service.update(
        profissionalId,
        {
          sub: usuarioId,
          perfil: 'profissional',
          email: 'staff@example.com',
        },
        { especialidade: 'Outra' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
