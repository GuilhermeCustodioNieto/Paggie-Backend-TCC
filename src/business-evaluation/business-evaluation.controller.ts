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
import { BusinessEvaluationService } from './business-evaluation.service';
import { CreateBusinessEvaluationDto } from './dto/create-business-evaluation.dto';
import { UpdateBusinessEvaluationDto } from './dto/update-business-evaluation.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { BusinessEvaluation } from './entities/business-evaluation.entity';

@ApiTags('Avaliações de Negócios')
@ApiBearerAuth('access-token')
@Controller('business-evaluation')
@UseFilters(new HttpExceptionFilter())
export class BusinessEvaluationController {
  constructor(
    private readonly businessEvaluationService: BusinessEvaluationService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Cria uma nova avaliação de negócio' })
  @ApiBody({ type: CreateBusinessEvaluationDto })
  @ApiResponse({
    status: 201,
    description: 'Avaliação criada com sucesso.',
    type: BusinessEvaluation,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async create(
    @Body() createBusinessEvaluationDto: CreateBusinessEvaluationDto,
  ) {
    return await this.businessEvaluationService.create(
      createBusinessEvaluationDto,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Lista todas as avaliações de negócios' })
  @ApiResponse({
    status: 200,
    description: 'Lista de avaliações retornada com sucesso.',
    type: [BusinessEvaluation],
  })
  async findAll() {
    return await this.businessEvaluationService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca uma avaliação de negócio pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({
    status: 200,
    description: 'Avaliação encontrada com sucesso.',
    type: BusinessEvaluation,
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  async findOne(@Param('id') id: string) {
    return await this.businessEvaluationService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza uma avaliação de negócio' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiBody({ type: UpdateBusinessEvaluationDto })
  @ApiResponse({
    status: 200,
    description: 'Avaliação atualizada com sucesso.',
    type: BusinessEvaluation,
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  async update(
    @Param('id') id: string,
    @Body() updateBusinessEvaluationDto: UpdateBusinessEvaluationDto,
  ) {
    return await this.businessEvaluationService.update(
      id,
      updateBusinessEvaluationDto,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove uma avaliação pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({ status: 204, description: 'Avaliação removida com sucesso.' })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  async remove(@Param('id') id: string) {
    return await this.businessEvaluationService.remove(id);
  }
}
