import { PaginationQueryDto } from 'src/common/pagination';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseFilters,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ReportService } from './report.service';
import { CreateReportDto } from './dto/create-report.dto';
import { UpdateReportDto } from './dto/update-report.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
import { Roles } from 'src/config/security/roles.decorator';
@ApiTags('Relatórios')
@ApiBearerAuth('access-token')
@Controller('report')
export class ReportController {
  constructor(
    private readonly reportService: ReportService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria um novo relatório' })
  @ApiResponse({ status: 201, description: 'Relatório criado com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  create(
    @CurrentUser('sub') userId: string,
    @Body() createReportDto: CreateReportDto,
  ) {
    return this.reportService.create(userId, createReportDto);
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Lista todos os relatórios' })
  @ApiResponse({
    status: 200,
    description: 'Lista de relatórios retornada com sucesso.',
  })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.reportService.findAll(query);
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Busca um relatório pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do relatório', type: String })
  @ApiResponse({
    status: 200,
    description: 'Relatório encontrado com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Relatório não encontrado.' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'report', id);
    return this.reportService.findOne(id);
  }

  @Patch(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Atualiza os dados de um relatório' })
  @ApiParam({ name: 'id', description: 'ID do relatório', type: String })
  @ApiResponse({
    status: 200,
    description: 'Relatório atualizado com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Relatório não encontrado.' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateReportDto: UpdateReportDto,
  ) {
    await this.ownership.assert(user, 'report', id);
    return this.reportService.update(id, updateReportDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove um relatório pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do relatório', type: String })
  @ApiResponse({ status: 200, description: 'Relatório removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Relatório não encontrado.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'report', id);
    return this.reportService.remove(id);
  }
}
