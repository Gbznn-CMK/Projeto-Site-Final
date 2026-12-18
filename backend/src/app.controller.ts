import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';

@ApiTags('Status')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Verificar se a API está disponível' })
  @ApiResponse({ status: 200, description: 'API disponível.' })
  getHello(): string {
    return this.appService.getHello();
  }
}
