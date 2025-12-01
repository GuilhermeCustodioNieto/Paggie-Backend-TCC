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

@ApiTags('Denúncias de Negócios')
@ApiBearerAuth('access-token')
@Controller('business-report')
@UseFilters(new HttpExceptionFilter())
export class BusinessReportController {
  constructor(private readonly businessReportService: BusinessReportService) {}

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
  async create(@Body() createBusinessReportDto: CreateBusinessReportDto) {
    return await this.businessReportService.create(createBusinessReportDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todas as denúncias de negócios' })
  @ApiResponse({
    status: 200,
    description: 'Lista de denúncias retornada com sucesso.',
    type: [BusinessReport],
  })
  async findAll() {
    return await this.businessReportService.findAll();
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
  async findOne(@Param('id') id: string) {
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
  async update(
    @Param('id') id: string,
    @Body() updateBusinessReportDto: UpdateBusinessReportDto,
  ) {
    return await this.businessReportService.update(id, updateBusinessReportDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove uma denúncia de negócio pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da denúncia', type: String })
  @ApiResponse({ status: 204, description: 'Denúncia removida com sucesso.' })
  @ApiResponse({ status: 404, description: 'Denúncia não encontrada.' })
  async remove(@Param('id') id: string) {
    return await this.businessReportService.remove(id);
  }
}
