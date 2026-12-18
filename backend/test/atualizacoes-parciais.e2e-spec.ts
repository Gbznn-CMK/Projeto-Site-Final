import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Model, Types } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { Estabelecimento } from '../src/estabelecimentos/schemas/estabelecimentos.schema.js';
import { Profissional } from '../src/profissionais/schemas/profissionais.schema.js';
import { Servico } from '../src/servicos/schemas/servicos.schema.js';
import { User } from '../src/users/schemas/users.schema.js';

describe('Empty and partial PATCH requests (e2e)', () => {
  let app: INestApplication<App>;
  let mongoServer: MongoMemoryServer;
  let ownerToken: string;
  let clientToken: string;
  let serviceId: string;
  let professionalId: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_SECRET = 'partial-e2e-secret-with-at-least-32-characters';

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

    const jwt = moduleFixture.get(JwtService);
    const users = moduleFixture.get<Model<User>>(getModelToken(User.name));
    const owner = await users.create({
      nome: 'Dono',
      email: 'dono-parcial@example.com',
      senhaHash: 'hash',
      perfil: 'prestador',
    });
    const client = await users.create({
      nome: 'Cliente',
      email: 'cliente-parcial@example.com',
      senhaHash: 'hash',
    });
    const professionalUser = await users.create({
      nome: 'Profissional',
      email: 'pro-parcial@example.com',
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
        nome: 'Espaço',
        descricao: 'Teste',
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
        descricao: 'Corte tradicional',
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

  it('rejects empty PATCH requests for services, professionals, and evaluations', async () => {
    const id = new Types.ObjectId().toString();
    await request(app.getHttpServer())
      .patch('/servicos/' + serviceId)
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .patch('/profissionais/' + professionalId)
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .patch('/avaliacoes/' + id)
      .set('Authorization', 'Bearer ' + clientToken)
      .send({})
      .expect(400);
  });

  it('updates only fields supplied in a partial service patch', async () => {
    await request(app.getHttpServer())
      .patch('/servicos/' + serviceId)
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({ nome: 'Corte premium' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.nome).toBe('Corte premium');
        expect(body.preco).toBe(50);
        expect(body.duracaoMinutos).toBe(30);
      });
  });
});
