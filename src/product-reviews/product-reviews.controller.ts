import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseFilters,
} from '@nestjs/common';
import { ProductReviewsService } from './product-reviews.service';
import { CreateProductReviewDto } from './dto/create-product-review.dto';
import { UpdateProductReviewDto } from './dto/update-product-review.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Avaliações de Produtos')
@ApiBearerAuth('access-token')
@Controller('product-reviews')
export class ProductReviewsController {
  constructor(private readonly productReviewsService: ProductReviewsService) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria uma nova avaliação de produto' })
  @ApiResponse({ status: 201, description: 'Avaliação criada com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  create(@Body() createProductReviewDto: CreateProductReviewDto) {
    return this.productReviewsService.create(createProductReviewDto);
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({ summary: 'Lista todas as avaliações de produtos' })
  @ApiResponse({
    status: 200,
    description: 'Lista de avaliações retornada com sucesso.',
  })
  findAll() {
    return this.productReviewsService.findAll();
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({ summary: 'Busca uma avaliação pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({
    status: 200,
    description: 'Avaliação encontrada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  findOne(@Param('id') id: string) {
    return this.productReviewsService.findOne(id);
  }

  @Patch(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Atualiza uma avaliação existente' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({
    status: 200,
    description: 'Avaliação atualizada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  update(
    @Param('id') id: string,
    @Body() updateProductReviewDto: UpdateProductReviewDto,
  ) {
    return this.productReviewsService.update(id, updateProductReviewDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove uma avaliação pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({ status: 200, description: 'Avaliação removida com sucesso.' })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  remove(@Param('id') id: string) {
    return this.productReviewsService.remove(id);
  }
}
