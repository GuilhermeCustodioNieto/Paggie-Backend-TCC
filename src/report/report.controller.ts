import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
  UseFilters,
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
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Relatórios')
@ApiBearerAuth('access-token')
@Controller('report')
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria um novo relatório' })
  @ApiResponse({ status: 201, description: 'Relatório criado com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  create(@Req() req: any, @Body() createReportDto: CreateReportDto) {
    const userId = (req as any).user?.sub as string;
    return this.reportService.create(userId, createReportDto);
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({ summary: 'Lista todos os relatórios' })
  @ApiResponse({
    status: 200,
    description: 'Lista de relatórios retornada com sucesso.',
  })
  findAll() {
    return this.reportService.findAll();
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({ summary: 'Busca um relatório pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do relatório', type: String })
  @ApiResponse({
    status: 200,
    description: 'Relatório encontrado com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Relatório não encontrado.' })
  findOne(@Param('id') id: string) {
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
  update(@Param('id') id: string, @Body() updateReportDto: UpdateReportDto) {
    return this.reportService.update(id, updateReportDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove um relatório pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do relatório', type: String })
  @ApiResponse({ status: 200, description: 'Relatório removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Relatório não encontrado.' })
  remove(@Param('id') id: string) {
    return this.reportService.remove(id);
  }
}
