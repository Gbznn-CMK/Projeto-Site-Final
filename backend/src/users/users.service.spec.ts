import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as bcrypt from 'bcrypt';

import { UsersService } from './users.service.js';
import { User } from './schemas/users.schema.js';
import { CreateUserDto } from './dto/create-user.dto.js';

describe('UsersService', () => {
  let service: UsersService;

  const mockUserModel = {
    findOne: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a user successfully', async () => {
    const createUserDto: CreateUserDto = {
      nome: 'João Teste',
      email: 'joao.teste@example.com',
      senha: 'Senha123456',
    };

    mockUserModel.findOne.mockResolvedValue(null);

    mockUserModel.create.mockImplementation(async (dados) => ({
      toObject: () => ({
        _id: '123456',
        ...dados,
        perfil: 'cliente',
        ativo: true,
      }),
    }));

    const resultado = await service.create(createUserDto);

    expect(mockUserModel.findOne).toHaveBeenCalledWith({
      email: createUserDto.email,
    });

    expect(mockUserModel.create).toHaveBeenCalled();

    expect(resultado).toHaveProperty('nome', createUserDto.nome);
    expect(resultado).toHaveProperty('email', createUserDto.email);
    expect(resultado).not.toHaveProperty('senhaHash');
    expect(mockUserModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ perfil: 'cliente' }),
    );
  });

  it('creates a provider account only when the explicit provider profile is requested', async () => {
    const createUserDto: CreateUserDto = {
      nome: 'Prestador Teste',
      email: 'prestador.teste@example.com',
      senha: 'Senha123456',
      perfil: 'prestador',
    };
    mockUserModel.findOne.mockResolvedValue(null);
    mockUserModel.create.mockImplementation(async (dados) => ({
      toObject: () => ({ _id: '123456', ...dados }),
    }));

    await service.create(createUserDto);

    expect(mockUserModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ perfil: 'prestador' }),
    );
  });

  it('should encrypt the password before saving', async () => {
    const createUserDto: CreateUserDto = {
      nome: 'Maria Teste',
      email: 'maria.teste@example.com',
      senha: 'Senha123456',
    };

    mockUserModel.findOne.mockResolvedValue(null);

    mockUserModel.create.mockImplementation(async (dados) => ({
      toObject: () => dados,
    }));

    await service.create(createUserDto);

    const dadosSalvos = mockUserModel.create.mock.calls[0][0];

    expect(dadosSalvos.senhaHash).not.toBe(createUserDto.senha);

    expect(
      await bcrypt.compare(createUserDto.senha, dadosSalvos.senhaHash),
    ).toBe(true);
  });

  it('should reject duplicate emails', async () => {
    const createUserDto: CreateUserDto = {
      nome: 'João Teste',
      email: 'joao.teste@example.com',
      senha: 'Senha123456',
    };

    mockUserModel.findOne.mockResolvedValue({
      _id: '123456',
      email: createUserDto.email,
    });

    await expect(service.create(createUserDto)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(mockUserModel.create).not.toHaveBeenCalled();
  });
  it('should return all users without passwords', async () => {
    const usuarios = [
      {
        toObject: () => ({
          _id: '123',
          nome: 'João',
          email: 'joao@example.com',
          senhaHash: 'hash123',
        }),
      },
      {
        toObject: () => ({
          _id: '456',
          nome: 'Maria',
          email: 'maria@example.com',
          senhaHash: 'hash456',
        }),
      },
    ];

    mockUserModel.find.mockReturnValue({
      exec: vi.fn().mockResolvedValue(usuarios),
    });

    const resultado = await service.findAll();

    expect(resultado).toHaveLength(2);
    expect(resultado[0]).not.toHaveProperty('senhaHash');
    expect(resultado[1]).not.toHaveProperty('senhaHash');
  });
  it('should return a user by ID without password', async () => {
    const usuario = {
      toObject: () => ({
        _id: '123456789012345678901234',
        nome: 'João',
        email: 'joao@example.com',
        senhaHash: 'hash123',
      }),
    };
    mockUserModel.findById.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue(usuario),
    });

    const resultado = await service.findOne('123456789012345678901234');

    expect(resultado).toHaveProperty('nome', 'João');
    expect(resultado).not.toHaveProperty('senhaHash');
  });
  it('should reject an invalid user ID', async () => {
    await expect(service.findOne('123')).rejects.toThrow(BadRequestException);
  });

  it('should reject when user is not found', async () => {
    mockUserModel.findById.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue(null),
    });

    await expect(service.findOne('123456789012345678901234')).rejects.toThrow(
      NotFoundException,
    );
  });
});
