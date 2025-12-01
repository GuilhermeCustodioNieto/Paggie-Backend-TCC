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
  UploadedFile,
  UseInterceptors,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { BusinessService } from './business.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
  ApiConsumes,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Business } from './entities/business.entity';
import type { Express } from 'express';
import { Public } from 'src/config/security/public.decorator';
import { Roles } from 'src/config/security/roles.decorator';

@ApiTags('Negócios')
@ApiBearerAuth('access-token')
@Controller('business')
@UseFilters(new HttpExceptionFilter())
export class BusinessController {
  constructor(private readonly businessService: BusinessService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Cria um novo negócio' })
  @ApiBody({ type: CreateBusinessDto })
  @ApiResponse({
    status: 201,
    description: 'Negócio criado com sucesso.',
    type: Business,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  @ApiResponse({
    status: 404,
    description: 'Categoria ou vendedor não encontrado.',
  })
  async create(@Body() createBusinessDto: CreateBusinessDto) {
    return await this.businessService.create(createBusinessDto);
  }

  @Patch('upload-logo/:id')
  @Roles('SELLER', 'ADMIN')
  @UseInterceptors(FileInterceptor('logo'))
  @ApiOperation({ summary: 'Faz upload da logo de um negócio' })
  @ApiParam({ name: 'id', description: 'ID do negócio', type: String })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Arquivo de logo',
    schema: {
      type: 'object',
      properties: {
        logo: { type: 'string', format: 'binary' },
      },
      required: ['logo'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Logo atualizada com sucesso.',
    type: Business,
  })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async uploadLogo(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return await this.businessService.updateLogo(id, file);
  }

  @Patch('upload-banner/:id')
  @Roles('SELLER', 'ADMIN')
  @UseInterceptors(FileInterceptor('banner'))
  @ApiOperation({ summary: 'Faz upload do banner de um negócio' })
  @ApiParam({ name: 'id', description: 'ID do negócio', type: String })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Arquivo de banner',
    schema: {
      type: 'object',
      properties: {
        banner: { type: 'string', format: 'binary' },
      },
      required: ['banner'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Banner atualizada com sucesso.',
    type: Business,
  })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async uploadBanner(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return await this.businessService.updateBanner(id, file);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Lista todos os negócios' })
  @ApiResponse({
    status: 200,
    description: 'Lista de negócios retornada com sucesso.',
    type: [Business],
  })
  async findAll() {
    return await this.businessService.findAll();
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Busca um negócio pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do negócio', type: String })
  @ApiResponse({
    status: 200,
    description: 'Negócio encontrado com sucesso.',
    type: Business,
  })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async findOne(@Param('id') id: string) {
    return await this.businessService.findOne(id);
  }

  @Get('/search/apply')
  @Public()
  @ApiOperation({ summary: 'Busca negócios filtrando por categorias e gênero' })
  @ApiResponse({
    status: 200,
    description: 'Resultado da busca filtrada.',
    type: [Business],
  })
  async search(@Query() filters: any) {
    const parsedFilters = {
      categories: filters.categories
        ? Array.isArray(filters.categories)
          ? filters.categories
          : filters.categories.split(',')
        : [],
      gender: filters.gender || null,
      search: filters.search || null,
    };

    return await this.businessService.search(parsedFilters);
  }

  @Get('/sellers-business/:id')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Busca os negócios pelo id do vendedor' })
  @ApiParam({ name: 'id', description: 'ID do vendedor', type: String })
  @ApiResponse({
    status: 200,
    description: 'Negócio encontrado com sucesso.',
    type: Business,
  })
  @ApiResponse({ status: 404, description: 'Negócios não encontrados.' })
  async findBusinessBySellerId(@Param('id') id: string) {
    return await this.businessService.findBusinessBySellerId(id);
  }

  @Patch(':id')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Atualiza os dados de um negócio' })
  @ApiParam({ name: 'id', description: 'ID do negócio', type: String })
  @ApiBody({ type: UpdateBusinessDto })
  @ApiResponse({
    status: 200,
    description: 'Negócio atualizado com sucesso.',
    type: Business,
  })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async update(
    @Param('id') id: string,
    @Body() updateBusinessDto: UpdateBusinessDto,
  ) {
    return await this.businessService.update(id, updateBusinessDto);
  }

  @Delete(':id')
  @Roles('SELLER', 'ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um negócio pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do negócio', type: String })
  @ApiResponse({
    status: 204,
    description: 'Negócio removido com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Negócio não encontrado.' })
  async remove(@Param('id') id: string) {
    return await this.businessService.remove(id);
  }
}
