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
import { ProductReviewsService } from './product-reviews.service';
import { CreateProductReviewDto } from './dto/create-product-review.dto';
import { ListProductReviewsDto } from './dto/list-product-reviews.dto';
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

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Avaliações de Produtos')
@ApiBearerAuth('access-token')
@Controller('product-reviews')
export class ProductReviewsController {
  constructor(
    private readonly productReviewsService: ProductReviewsService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria uma nova avaliação de produto' })
  @ApiResponse({ status: 201, description: 'Avaliação criada com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createProductReviewDto: CreateProductReviewDto,
  ) {
    // Só quem comprou o item avalia [S12].
    await this.ownership.assert(
      user,
      'orderItem',
      createProductReviewDto.idOrderItem,
    );
    return this.productReviewsService.create(createProductReviewDto);
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({
    summary: 'Avaliações de um produto (paginadas, com a média)',
  })
  findAll(@Query() query: ListProductReviewsDto) {
    return this.productReviewsService.listByProduct(query);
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
  findOne(@Param('id', ParseUUIDPipe) id: string) {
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
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateProductReviewDto: UpdateProductReviewDto,
  ) {
    await this.ownership.assert(user, 'productReview', id);
    return this.productReviewsService.update(id, updateProductReviewDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove uma avaliação pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({ status: 200, description: 'Avaliação removida com sucesso.' })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'productReview', id);
    return this.productReviewsService.remove(id);
  }
}
