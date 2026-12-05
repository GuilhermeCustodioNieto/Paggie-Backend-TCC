import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseFilters,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AccessLevelService } from './access-level.service';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';

import { Roles } from 'src/config/security/roles.decorator';

@ApiTags('Níveis de Acesso')
@ApiBearerAuth('access-token')
@Controller('access-level')
export class AccessLevelController {
  constructor(private readonly accessLevelService: AccessLevelService) {}

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Lista todos os níveis de acesso',
    description:
      'Retorna uma lista contendo todos os níveis de acesso disponíveis no sistema.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de níveis de acesso retornada com sucesso.',
  })
  @ApiResponse({
    status: 500,
    description: 'Erro interno ao buscar os níveis de acesso.',
  })
  findAll() {
    return this.accessLevelService.findAll();
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Busca um nível de acesso pelo ID',
    description:
      'Retorna as informações detalhadas de um nível de acesso específico, com base no seu ID.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID do nível de acesso',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Nível de acesso encontrado com sucesso.',
  })
  @ApiResponse({
    status: 404,
    description: 'Nível de acesso não encontrado.',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.accessLevelService.findOne(id);
  }
}
