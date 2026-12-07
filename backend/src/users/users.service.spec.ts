import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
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
});
