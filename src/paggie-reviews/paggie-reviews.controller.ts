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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';
import { PaggieReviewsService } from './paggie-reviews.service';
import { CreatePaggieReviewDto } from './dto/create-paggie-review.dto';
import { UpdatePaggieReviewDto } from './dto/update-paggie-review.dto';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';
import { Roles } from 'src/config/security/roles.decorator';

@ApiTags('Paggie Reviews')
@Controller('paggie-reviews')
@UseFilters(new HttpExceptionFilter())
export class PaggieReviewsController {
  constructor(private readonly paggieReviewsService: PaggieReviewsService) {}

  @Post()
  @ApiOperation({ summary: 'Criar uma nova avaliação (review) do Paggie' })
  @ApiBody({ type: CreatePaggieReviewDto })
  @ApiResponse({ status: 201, description: 'Avaliação criada com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  @Roles('ADMIN')
  create(@Body() createPaggieReviewDto: CreatePaggieReviewDto) {
    return this.paggieReviewsService.create(createPaggieReviewDto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Listar todas as avaliações do Paggie' })
  @ApiResponse({
    status: 200,
    description: 'Lista de avaliações retornada com sucesso.',
  })
  findAll() {
    return this.paggieReviewsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar uma avaliação específica pelo ID' })
  @ApiParam({ name: 'id', type: String, description: 'ID da avaliação' })
  @ApiResponse({
    status: 200,
    description: 'Avaliação encontrada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  @Public()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.paggieReviewsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar uma avaliação existente' })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'ID da avaliação a ser atualizada',
  })
  @ApiBody({ type: UpdatePaggieReviewDto })
  @ApiResponse({
    status: 200,
    description: 'Avaliação atualizada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  @Roles('ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePaggieReviewDto: UpdatePaggieReviewDto,
  ) {
    return this.paggieReviewsService.update(id, updatePaggieReviewDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Excluir uma avaliação' })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'ID da avaliação a ser removida',
  })
  @ApiResponse({ status: 200, description: 'Avaliação removida com sucesso.' })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  @Roles('ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.paggieReviewsService.remove(id);
  }
}
