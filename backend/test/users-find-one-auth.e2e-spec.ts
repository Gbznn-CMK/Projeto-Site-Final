import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model, Types } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';
import { User, UserDocument } from './../src/users/schemas/users.schema.js';

describe('GET /users/:id authorization (e2e)', () => {
  let app: INestApplication<App>;
  let mongoServer: MongoMemoryServer;
  let userModel: Model<UserDocument>;
  let jwtService: JwtService;

  let clienteId: string;
  let prestadorId: string;
  let adminId: string;

  let clienteToken: string;
  let prestadorToken: string;
  let adminToken: string;

  const criarUsuario = async (dados: {
    nome: string;
    email: string;
    perfil: 'cliente' | 'prestador' | 'profissional' | 'admin';
  }) => {
    const senhaHash = await bcrypt.hash('Senha123!', 10);

    return userModel.create({
      nome: dados.nome,
      email: dados.email,
      senhaHash,
      perfil: dados.perfil,
      ativo: true,
    });
  };

  const gerarToken = (payload: { sub: string; email: string; perfil: string }) =>
    jwtService.sign(payload);

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();

    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_EXPIRES_IN = '1d';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    userModel = moduleFixture.get<Model<UserDocument>>(getModelToken(User.name));
    jwtService = moduleFixture.get<JwtService>(JwtService);

    const cliente = await criarUsuario({
      nome: 'Cliente Teste',
      email: 'cliente@example.com',
      perfil: 'cliente',
    });

    const prestador = await criarUsuario({
      nome: 'Prestador Teste',
      email: 'prestador@example.com',
      perfil: 'prestador',
    });

    const admin = await criarUsuario({
      nome: 'Admin Teste',
      email: 'admin@example.com',
      perfil: 'admin',
    });

    clienteId = cliente._id.toString();
    prestadorId = prestador._id.toString();
    adminId = admin._id.toString();

    clienteToken = gerarToken({
      sub: clienteId,
      email: cliente.email,
      perfil: cliente.perfil,
    });

    prestadorToken = gerarToken({
      sub: prestadorId,
      email: prestador.email,
      perfil: prestador.perfil,
    });

    adminToken = gerarToken({
      sub: adminId,
      email: admin.email,
      perfil: admin.perfil,
    });
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('Sem token -> 401', async () => {
    await request(app.getHttpServer()).get(`/users/${clienteId}`).expect(401);
  });

  it('Cliente consultando o proprio ID -> 200', async () => {
    await request(app.getHttpServer())
      .get(`/users/${clienteId}`)
      .set('Authorization', `Bearer ${clienteToken}`)
      .expect(200);
  });

  it('Cliente consultando ID de outro usuario -> 403', async () => {
    await request(app.getHttpServer())
      .get(`/users/${prestadorId}`)
      .set('Authorization', `Bearer ${clienteToken}`)
      .expect(403);
  });

  it('Prestador consultando o proprio ID -> 200', async () => {
    await request(app.getHttpServer())
      .get(`/users/${prestadorId}`)
      .set('Authorization', `Bearer ${prestadorToken}`)
      .expect(200);
  });

  it('Admin consultando ID de qualquer usuario -> 200', async () => {
    await request(app.getHttpServer())
      .get(`/users/${prestadorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('ID inexistente, consultado pelo admin -> 404', async () => {
    const idInexistente = new Types.ObjectId().toString();

    await request(app.getHttpServer())
      .get(`/users/${idInexistente}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('ID invalido, consultado pelo admin -> 400', async () => {
    await request(app.getHttpServer())
      .get('/users/id-invalido')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });
});
