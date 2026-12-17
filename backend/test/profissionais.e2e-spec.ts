import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Model, Types } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from '../src/app.module.js';
import {
  Estabelecimento,
  EstabelecimentoDocument,
} from '../src/estabelecimentos/schemas/estabelecimentos.schema.js';
import { User, UserDocument } from '../src/users/schemas/users.schema.js';
import {
  Profissional,
  ProfissionalDocument,
} from '../src/profissionais/schemas/profissionais.schema.js';

describe('Professionals API (e2e)', () => {
  let app: INestApplication<App>;
  let mongoServer: MongoMemoryServer;
  let userModel: Model<UserDocument>;
  let establishmentModel: Model<EstabelecimentoDocument>;
  let professionalModel: Model<ProfissionalDocument>;
  let jwtService: JwtService;
  let establishmentId: string;
  let ownerId: string;
  let employeeId: string;
  let otherProviderId: string;
  let ownerToken: string;
  let otherProviderToken: string;

  const tokenFor = (id: string, email: string, perfil: string) =>
    jwtService.sign({ sub: id, email, perfil });
  const createProfessional = () =>
    request(app.getHttpServer())
      .post(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        email: 'profissional@example.com',
        especialidade: 'Cabeleireira',
      });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_SECRET =
      'professional-e2e-secret-with-at-least-32-characters';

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

    userModel = moduleFixture.get<Model<UserDocument>>(
      getModelToken(User.name),
    );
    establishmentModel = moduleFixture.get<Model<EstabelecimentoDocument>>(
      getModelToken(Estabelecimento.name),
    );
    professionalModel = moduleFixture.get<Model<ProfissionalDocument>>(
      getModelToken(Profissional.name),
    );
    jwtService = moduleFixture.get<JwtService>(JwtService);

    const owner = await userModel.create({
      nome: 'Dona do Estabelecimento',
      email: 'dona@example.com',
      senhaHash: 'hash',
      perfil: 'prestador',
    });
    const employee = await userModel.create({
      nome: 'Profissional',
      email: 'profissional@example.com',
      senhaHash: 'hash',
      perfil: 'cliente',
    });
    const otherProvider = await userModel.create({
      nome: 'Outro Prestador',
      email: 'outro@example.com',
      senhaHash: 'hash',
      perfil: 'prestador',
    });
    const establishment = await establishmentModel.create({
      proprietarioId: owner._id,
      nome: 'Salão da Dona',
      descricao: 'Estabelecimento de teste',
      categoria: 'Beleza',
      endereco: {
        rua: 'Rua de Teste',
        numero: '1',
        bairro: 'Centro',
        cidade: 'São Paulo',
        estado: 'SP',
        cep: '01000-000',
      },
    });

    ownerId = owner._id.toString();
    employeeId = employee._id.toString();
    otherProviderId = otherProvider._id.toString();
    establishmentId = establishment._id.toString();
    ownerToken = tokenFor(ownerId, owner.email, owner.perfil);
    otherProviderToken = tokenFor(
      otherProviderId,
      otherProvider.email,
      otherProvider.perfil,
    );
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await professionalModel.deleteMany({}).exec();
    await userModel
      .updateOne(
        { _id: new Types.ObjectId(employeeId) },
        { $set: { perfis: [] } },
      )
      .exec();
  });

  it('allows only the establishment owner to create the professional link', async () => {
    const payload = {
      email: ' PROFISSIONAL@example.com ',
      especialidade: 'Cabeleireira',
      bio: 'Atende de segunda a sexta',
    };

    await request(app.getHttpServer())
      .post(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${otherProviderToken}`)
      .send(payload)
      .expect(403);

    const response = await request(app.getHttpServer())
      .post(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(payload)
      .expect(201);

    expect(response.body.usuarioId).toBe(employeeId);
    expect(response.body.estabelecimentoId).toBe(establishmentId);
    expect(response.body.ativo).toBe(true);

    const employee = await userModel.findById(employeeId).exec();
    expect(employee?.perfis).toContain('profissional');
  });

  it('rejects duplicate links and emails that do not match an active user', async () => {
    const payload = {
      email: 'profissional@example.com',
      especialidade: 'Cabeleireira',
    };

    await createProfessional().expect(201);

    await request(app.getHttpServer())
      .post(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(payload)
      .expect(409);

    const anotherEstablishment = await establishmentModel.create({
      proprietarioId: new Types.ObjectId(ownerId),
      nome: 'Segundo estabelecimento',
      descricao: 'Outro local para o mesmo profissional',
      categoria: 'Beleza',
      endereco: {
        rua: 'Rua de Teste',
        numero: '2',
        bairro: 'Centro',
        cidade: 'São Paulo',
        estado: 'SP',
        cep: '01000-000',
      },
    });
    await request(app.getHttpServer())
      .post(
        `/estabelecimentos/${anotherEstablishment._id.toString()}/profissionais`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(payload)
      .expect(201);

    const employee = await userModel.findById(employeeId).exec();
    expect(
      employee?.perfis?.filter((profile) => profile === 'profissional'),
    ).toHaveLength(1);

    await request(app.getHttpServer())
      .post(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...payload, email: 'missing@example.com' })
      .expect(404);
  });

  it('lets the linked professional edit bio/photo but not specialty', async () => {
    await createProfessional().expect(201);
    const professional = await professionalModel.findOne({
      estabelecimentoId: new Types.ObjectId(establishmentId),
      usuarioId: new Types.ObjectId(employeeId),
    });
    const tokenWithProfessionalRole = jwtService.sign({
      sub: employeeId,
      email: 'profissional@example.com',
      perfil: 'cliente',
      perfis: ['cliente', 'profissional'],
    });

    await request(app.getHttpServer())
      .patch(`/profissionais/${professional?._id.toString()}`)
      .set('Authorization', `Bearer ${tokenWithProfessionalRole}`)
      .send({ bio: 'Bio atualizada', foto: 'https://example.com/foto.jpg' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/profissionais/${professional?._id.toString()}`)
      .set('Authorization', `Bearer ${tokenWithProfessionalRole}`)
      .send({ especialidade: 'Especialidade alterada' })
      .expect(403);
  });

  it('lists active professionals and soft-deletes only for the owner', async () => {
    await createProfessional().expect(201);
    const professional = await professionalModel.findOne({
      estabelecimentoId: new Types.ObjectId(establishmentId),
      usuarioId: new Types.ObjectId(employeeId),
    });
    const professionalId = professional?._id.toString();

    await request(app.getHttpServer())
      .get(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200)
      .expect(({ body }) => expect(body).toHaveLength(1));

    await request(app.getHttpServer())
      .delete(`/profissionais/${professionalId}`)
      .set('Authorization', `Bearer ${otherProviderToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/profissionais/${professionalId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/profissionais/${professionalId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(404);
  });

  it('rejects unknown create fields through the global validation pipe', async () => {
    await request(app.getHttpServer())
      .post(`/estabelecimentos/${establishmentId}/profissionais`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        email: 'profissional@example.com',
        especialidade: 'Cabeleireira',
        usuarioId: new Types.ObjectId().toString(),
      })
      .expect(400);
  });
});
