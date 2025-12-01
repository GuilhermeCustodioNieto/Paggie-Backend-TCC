import {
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
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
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
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';

@ApiTags('Produtos')
@ApiBearerAuth('access-token')
@Controller('products')
@UseFilters(new HttpExceptionFilter())
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @Public()
  @UseInterceptors(FilesInterceptor('images'))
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
    @Body() body: any,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.productsService.create(body, files);
  }

  @Patch('upload-images/:id')
  @UseInterceptors(FilesInterceptor('images'))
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
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.productsService.uploadImages(id, files);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Lista todos os produtos' })
  @ApiResponse({
    status: 200,
    description: 'Lista de produtos retornada com sucesso.',
  })
  async findAll() {
    return this.productsService.findAll();
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Busca um produto pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiResponse({ status: 200, description: 'Produto encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async findOne(@Param('id') id: string) {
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
  @Public()
  @ApiOperation({ summary: 'Atualiza os da dos de um produto' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiResponse({ status: 200, description: 'Produto atualizado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um produto pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do produto', type: String })
  @ApiResponse({ status: 204, description: 'Produto removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  async remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
