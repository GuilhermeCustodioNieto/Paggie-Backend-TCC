import {
  Query,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseFilters,
  UseInterceptors,
  UploadedFiles,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ListProductsDto } from './dto/list-products.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';
import { imageUploadOptions } from 'src/config/security/upload.options';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Produtos')
@ApiBearerAuth('access-token')
@Controller('products')
@UseFilters(new HttpExceptionFilter())
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @UseInterceptors(FilesInterceptor('images', 10, imageUploadOptions(10)))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Criação de produto com imagens',
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        price: { type: 'number' },
        businessId: { type: 'string' },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateProductDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    await this.ownership.assert(user, 'business', body.businessId);
    return this.productsService.create(body, files);
  }

  @Patch('upload-images/:id')
  @UseInterceptors(FilesInterceptor('images', 10, imageUploadOptions(10)))
  @ApiOperation({ summary: 'Faz upload de múltiplas imagens do produto' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Arquivos de imagens (múltiplos)',
    schema: {
      type: 'object',
      properties: {
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Imagens enviadas com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async uploadImages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    await this.ownership.assert(user, 'product', id);
    return this.productsService.uploadImages(id, files);
  }

  @Get()
  @Public()
  @ApiOperation({
    summary: 'Lista produtos (paginado; filtra por negócio e nome)',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de produtos retornada com sucesso.',
  })
  async findAll(@Query() query: ListProductsDto) {
    return this.productsService.findAll(query);
  }

  @Delete(':id/images/:imageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove uma imagem do produto' })
  async removeImage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    await this.ownership.assert(user, 'product', id);
    return this.productsService.removeImage(id, imageId);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Busca um produto pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiResponse({ status: 200, description: 'Produto encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Get('/name/:name')
  @Public()
  @ApiOperation({ summary: 'Busca um produto pelo nome' })
  @ApiParam({ name: 'name', description: 'Nome do produto', type: String })
  @ApiResponse({ status: 200, description: 'Produto encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async findOneByName(@Param('name') name: string) {
    return this.productsService.findOneByName(name);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza os da dos de um produto' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiResponse({ status: 200, description: 'Produto atualizado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    await this.ownership.assert(user, 'product', id);
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um produto pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiResponse({ status: 204, description: 'Produto removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'product', id);
    return this.productsService.remove(id);
  }
}
