import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { EstabelecimentosModule } from './estabelecimentos/estabelecimentos.module.js';
import { ProfissionaisModule } from './profissionais/profissionais.module.js';
import { ServicosModule } from './servicos/servicos.module.js';
import { AgendamentosModule } from './agendamentos/agendamentos.module.js';
import { AvaliacoesModule } from './avaliacoes/avaliacoes.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    UsersModule,
    AuthModule,
    EstabelecimentosModule,
    ProfissionaisModule,
    ServicosModule,
    AgendamentosModule,
    AvaliacoesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
