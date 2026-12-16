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
  Avaliacao,
  AvaliacaoDocument,
} from '../src/avaliacoes/schemas/avaliacoes.schema.js';
import {
  Estabelecimento,
  EstabelecimentoDocument,
} from '../src/estabelecimentos/schemas/estabelecimentos.schema.js';
import {
  Profissional,
  ProfissionalDocument,
} from '../src/profissionais/schemas/profissionais.schema.js';
import { User, UserDocument } from '../src/users/schemas/users.schema.js';

describe('Appointments and evaluations flow (e2e)', () => {
  let app: INestApplication<App>;
  let mongoServer: MongoMemoryServer;
  let moduleFixture: TestingModule;
  let jwtService: JwtService;
  let userModel: Model<UserDocument>;
  let establishmentModel: Model<EstabelecimentoDocument>;
  let professionalModel: Model<ProfissionalDocument>;
  let ownerToken: string;
  let ownerId: string;

  const registerAndLogin = async (email: string) => {
    const password = 'Senha123!';
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ nome: email.split('@')[0], email, senha: password })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, senha: password })
      .expect(200);
    return {
      id: login.body.usuario._id as string,
      token: login.body.access_token as string,
    };
  };

  const book = async (
    token: string,
    serviceId: string,
    professionalId: string,
    days: number,
  ) => {
    const dataHora = new Date(
      Date.now() + days * 24 * 60 * 60_000,
    ).toISOString();
    const response = await request(app.getHttpServer())
      .post('/agendamentos')
      .set('Authorization', 'Bearer ' + token)
      .send({ servicoId: serviceId, profissionalId: professionalId, dataHora })
      .expect(201);
    return response.body._id as string;
  };

  const finish = async (appointmentId: string) => {
    await request(app.getHttpServer())
      .patch('/agendamentos/' + appointmentId + '/status')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({ status: 'confirmado' })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/agendamentos/' + appointmentId + '/status')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({ status: 'concluido' })
      .expect(200);
  };

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_SECRET = 'evaluation-e2e-secret';
    moduleFixture = await Test.createTestingModule({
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

    jwtService = moduleFixture.get(JwtService);
    userModel = moduleFixture.get(getModelToken(User.name));
    establishmentModel = moduleFixture.get(getModelToken(Estabelecimento.name));
    professionalModel = moduleFixture.get(getModelToken(Profissional.name));
    const evaluationModel = moduleFixture.get<Model<AvaliacaoDocument>>(
      getModelToken(Avaliacao.name),
    );
    await evaluationModel.init();

    const owner = await userModel.create({
      nome: 'Prestador de teste',
      email: 'dono-e2e@example.com',
      senhaHash: 'hash',
      perfil: 'prestador',
    });
    ownerId = owner._id.toString();
    ownerToken = jwtService.sign({
      sub: ownerId,
      email: owner.email,
      perfil: 'prestador',
    });
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
    if (mongoServer) await mongoServer.stop();
  });

  it('runs registration, establishment, professional, service, booking, completion, and evaluation', async () => {
    const client = await registerAndLogin('cliente-e2e@example.com');
    const establishmentResponse = await request(app.getHttpServer())
      .post('/estabelecimentos')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({
        nome: 'Espaço E2E',
        descricao: 'Estabelecimento para o fluxo completo',
        categoria: 'Beleza',
        endereco: {
          rua: 'Rua E2E',
          numero: '10',
          bairro: 'Centro',
          cidade: 'São Paulo',
          estado: 'SP',
          cep: '01000-000',
        },
      })
      .expect(201);
    const establishmentId = establishmentResponse.body._id as string;

    await registerAndLogin('profissional-e2e@example.com');
    const professionalResponse = await request(app.getHttpServer())
      .post('/estabelecimentos/' + establishmentId + '/profissionais')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({
        email: 'profissional-e2e@example.com',
        especialidade: 'Cabeleireiro',
      })
      .expect(201);
    const professionalId = professionalResponse.body._id as string;

    const serviceResponse = await request(app.getHttpServer())
      .post('/estabelecimentos/' + establishmentId + '/servicos')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({
        nome: 'Corte',
        descricao: 'Corte tradicional',
        preco: 50,
        duracaoMinutos: 30,
        categoria: 'Cabelo',
      })
      .expect(201);
    const serviceId = serviceResponse.body._id as string;
    await request(app.getHttpServer())
      .post('/servicos/' + serviceId + '/profissionais')
      .set('Authorization', 'Bearer ' + ownerToken)
      .send({ profissionalId: professionalId })
      .expect(201);

    const appointmentId = await book(
      client.token,
      serviceId,
      professionalId,
      2,
    );
    await finish(appointmentId);
    const reviewResponse = await request(app.getHttpServer())
      .post('/avaliacoes')
      .set('Authorization', 'Bearer ' + client.token)
      .send({
        agendamentoId: appointmentId,
        notaProfissional: 5,
        notaEstabelecimento: 4,
        comentario: 'Ótimo atendimento',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/avaliacoes')
      .set('Authorization', 'Bearer ' + client.token)
      .send({
        agendamentoId: appointmentId,
        notaProfissional: 5,
        notaEstabelecimento: 5,
      })
      .expect(409);

    const professional = await professionalModel
      .findById(professionalId)
      .exec();
    const establishment = await establishmentModel
      .findById(establishmentId)
      .exec();
    expect(professional?.mediaAvaliacao).toBe(5);
    expect(professional?.totalAvaliacoes).toBe(1);
    expect(establishment?.mediaAvaliacao).toBe(4);
    expect(establishment?.totalAvaliacoes).toBe(1);

    const pendingAppointmentId = await book(
      client.token,
      serviceId,
      professionalId,
      3,
    );
    await request(app.getHttpServer())
      .post('/avaliacoes')
      .set('Authorization', 'Bearer ' + client.token)
      .send({
        agendamentoId: pendingAppointmentId,
        notaProfissional: 5,
        notaEstabelecimento: 5,
      })
      .expect(400);

    const otherClient = await registerAndLogin('outro-cliente-e2e@example.com');
    const otherAppointmentId = await book(
      otherClient.token,
      serviceId,
      professionalId,
      4,
    );
    await finish(otherAppointmentId);
    await request(app.getHttpServer())
      .post('/avaliacoes')
      .set('Authorization', 'Bearer ' + client.token)
      .send({
        agendamentoId: otherAppointmentId,
        notaProfissional: 5,
        notaEstabelecimento: 5,
      })
      .expect(403);

    await request(app.getHttpServer())
      .get('/avaliacoes?profissionalId=' + professionalId + '&page=1&limit=10')
      .expect(200)
      .expect(({ body }) =>
        expect(body.items[0]._id).toBe(reviewResponse.body._id),
      );

    await request(app.getHttpServer())
      .patch('/avaliacoes/' + reviewResponse.body._id)
      .set('Authorization', 'Bearer ' + client.token)
      .send({ notaProfissional: 3, comentario: 'Avaliação editada' })
      .expect(200);
    const updatedProfessional = await professionalModel
      .findById(professionalId)
      .exec();
    expect(updatedProfessional?.mediaAvaliacao).toBe(3);

    await request(app.getHttpServer())
      .delete('/avaliacoes/' + reviewResponse.body._id)
      .set('Authorization', 'Bearer ' + client.token)
      .expect(200);
    const recalculatedProfessional = await professionalModel
      .findById(professionalId)
      .exec();
    const recalculatedEstablishment = await establishmentModel
      .findById(establishmentId)
      .exec();
    expect(recalculatedProfessional?.mediaAvaliacao).toBe(0);
    expect(recalculatedProfessional?.totalAvaliacoes).toBe(0);
    expect(recalculatedEstablishment?.mediaAvaliacao).toBe(0);
    expect(recalculatedEstablishment?.totalAvaliacoes).toBe(0);
  });
});
