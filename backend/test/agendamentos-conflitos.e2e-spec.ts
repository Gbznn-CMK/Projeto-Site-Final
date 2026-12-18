import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Model } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import {
  Agendamento,
  AgendamentoDocument,
} from '../src/agendamentos/schemas/agendamentos.schema.js';
import { Estabelecimento } from '../src/estabelecimentos/schemas/estabelecimentos.schema.js';
import { Profissional } from '../src/profissionais/schemas/profissionais.schema.js';
import { Servico } from '../src/servicos/schemas/servicos.schema.js';
import { User } from '../src/users/schemas/users.schema.js';

describe('Appointment conflicts and concurrency (e2e)', () => {
  let app: INestApplication<App>;
  let mongoServer: MongoMemoryServer;
  let clientToken: string;
  let ownerToken: string;
  let serviceId: string;
  let professionalId: string;

  const at = (dayOffset: number, hour: number, minute = 0) => {
    const date = new Date(Date.now() + (10 + dayOffset) * 24 * 60 * 60_000);
    date.setUTCHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  const book = (dataHora: string) =>
    request(app.getHttpServer())
      .post('/agendamentos')
      .set('Authorization', 'Bearer ' + clientToken)
      .send({ servicoId: serviceId, profissionalId: professionalId, dataHora });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_SECRET = 'conflicts-e2e-secret-with-at-least-32-characters';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await moduleFixture
      .get<Model<AgendamentoDocument>>(getModelToken(Agendamento.name))
      .init();

    const jwt = moduleFixture.get(JwtService);
    const users = moduleFixture.get<Model<User>>(getModelToken(User.name));
    const owner = await users.create({
      nome: 'Dono',
      email: 'dono-conflitos@example.com',
      senhaHash: 'hash',
      perfil: 'prestador',
    });
    const client = await users.create({
      nome: 'Cliente',
      email: 'cliente-conflitos@example.com',
      senhaHash: 'hash',
    });
    const professionalUser = await users.create({
      nome: 'Profissional',
      email: 'pro-conflitos@example.com',
      senhaHash: 'hash',
    });
    ownerToken = jwt.sign({
      sub: owner._id.toString(),
      email: owner.email,
      perfil: 'prestador',
    });
    clientToken = jwt.sign({
      sub: client._id.toString(),
      email: client.email,
      perfil: 'cliente',
    });

    const establishment = await moduleFixture
      .get<Model<Estabelecimento>>(getModelToken(Estabelecimento.name))
      .create({
        proprietarioId: owner._id,
        nome: 'Espaço Conflitos',
        descricao: 'Teste de conflitos',
        categoria: 'Beleza',
        endereco: {
          rua: 'Rua A',
          numero: '1',
          bairro: 'Centro',
          cidade: 'Rio de Janeiro',
          estado: 'RJ',
          cep: '20000-000',
        },
      });
    const professional = await moduleFixture
      .get<Model<Profissional>>(getModelToken(Profissional.name))
      .create({
        usuarioId: professionalUser._id,
        estabelecimentoId: establishment._id,
        especialidade: 'Corte',
      });
    professionalId = professional._id.toString();
    const service = await moduleFixture
      .get<Model<Servico>>(getModelToken(Servico.name))
      .create({
        estabelecimentoId: establishment._id,
        nome: 'Corte',
        preco: 50,
        duracaoMinutos: 30,
        categoria: 'Cabelo',
        profissionais: [professional._id],
      });
    serviceId = service._id.toString();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
    if (mongoServer) await mongoServer.stop();
  });

  it('allows bookings at 09:00 and 14:00 on the same day', async () => {
    await book(at(0, 9)).expect(201);
    await book(at(0, 14)).expect(201);
  });

  it('allows adjacent appointments without a gap', async () => {
    await book(at(1, 9)).expect(201);
    await book(at(1, 9, 30)).expect(201);
  });

  it('rejects same-time and partial overlaps with 409', async () => {
    await book(at(2, 9)).expect(201);
    await book(at(2, 9)).expect(409);
    await book(at(2, 9, 15)).expect(409);
    await book(at(2, 8, 45)).expect(409);
  });

  it('releases the reserved time when a client cancels', async () => {
    const created = await book(at(3, 9)).expect(201);
    await book(at(3, 9)).expect(409);
    await request(app.getHttpServer())
      .patch('/agendamentos/' + created.body._id + '/status')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({ status: 'cancelado' })
      .expect(200);
    await book(at(3, 9)).expect(201);
  });

  it('does not expose internal slots in the response', async () => {
    const created = await book(at(4, 9)).expect(201);
    expect(created.body.slots).toBeUndefined();
    expect(created.body.dataHoraFim).toBeDefined();
  });

  it('allows only one simultaneous booking for the same interval', async () => {
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => book(at(5, 10))),
    );
    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(7);
  });

  it('allows only one of simultaneous partially overlapping bookings', async () => {
    const responses = await Promise.all([
      ...Array.from({ length: 4 }, () => book(at(6, 10))),
      ...Array.from({ length: 4 }, () => book(at(6, 10, 15))),
    ]);
    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(7);
  });
});
