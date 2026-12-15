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
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { BusinessReportService } from './business-report.service';
import { CreateBusinessReportDto } from './dto/create-business-report.dto';
import { UpdateBusinessReportDto } from './dto/update-business-report.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { BusinessReport } from './entities/business-report.entity';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
import { Roles } from 'src/config/security/roles.decorator';
@ApiTags('Denúncias de Negócios')
@ApiBearerAuth('access-token')
@Controller('business-report')
@UseFilters(new HttpExceptionFilter())
export class BusinessReportController {
  constructor(
    private readonly businessReportService: BusinessReportService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Cria uma nova denúncia de negócio' })
  @ApiBody({ type: CreateBusinessReportDto })
  @ApiResponse({
    status: 201,
    description: 'Denúncia criada com sucesso.',
    type: BusinessReport,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async create(
    @CurrentUser('sub') userId: string,
    @Body() createBusinessReportDto: CreateBusinessReportDto,
  ) {
    createBusinessReportDto.authorId = userId;
    return await this.businessReportService.create(createBusinessReportDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todas as denúncias de negócios' })
  @ApiResponse({
    status: 200,
    description: 'Lista de denúncias retornada com sucesso.',
    type: [BusinessReport],
  })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.businessReportService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca uma denúncia pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da denúncia', type: String })
  @ApiResponse({
    status: 200,
    description: 'Denúncia encontrada com sucesso.',
    type: BusinessReport,
  })
  @ApiResponse({ status: 404, description: 'Denúncia não encontrada.' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'businessReport', id);
    return await this.businessReportService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza uma denúncia de negócio' })
  @ApiParam({ name: 'id', description: 'ID da denúncia', type: String })
  @ApiBody({ type: UpdateBusinessReportDto })
  @ApiResponse({
    status: 200,
    description: 'Denúncia atualizada com sucesso.',
    type: BusinessReport,
  })
  @ApiResponse({ status: 404, description: 'Denúncia não encontrada.' })
  @Roles('ADMIN')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateBusinessReportDto: UpdateBusinessReportDto,
  ) {
    await this.ownership.assert(user, 'businessReport', id);
    return await this.businessReportService.update(id, updateBusinessReportDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove uma denúncia de negócio pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da denúncia', type: String })
  @ApiResponse({ status: 204, description: 'Denúncia removida com sucesso.' })
  @ApiResponse({ status: 404, description: 'Denúncia não encontrada.' })
  @Roles('ADMIN')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'businessReport', id);
    return await this.businessReportService.remove(id);
  }
}
