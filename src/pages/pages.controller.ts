import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { PagesService } from './pages.service';
import { CreatePageDto } from './dto/create-page.dto';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Page } from './entities/page.entity';

import { TypePage } from './entities/TypePage';
import { UpdatePageDto } from './dto/update-page.dto';
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Páginas')
@ApiBearerAuth('access-token')
@Controller('pages')
export class PagesController {
  constructor(private readonly pagesService: PagesService) {}

  @Post()
  @ApiOperation({ summary: 'Criar uma nova página' })
  @ApiResponse({
    status: 201,
    description: 'Página criada com sucesso',
    type: Page,
  })
  @ApiResponse({ status: 404, description: 'Site não encontrado' })
  @ApiBody({ type: CreatePageDto })
  create(@Body() createPageDto: CreatePageDto) {
    return this.pagesService.create(createPageDto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Listar todas as páginas' })
  @ApiResponse({
    status: 200,
    description: 'Lista de páginas retornada',
    type: [Page],
  })
  findAll() {
    return this.pagesService.findAll();
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Buscar uma página pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da página', type: String })
  @ApiResponse({ status: 200, description: 'Página encontrada', type: Page })
  @ApiResponse({ status: 404, description: 'Página não encontrada' })
  findOne(@Param('id') id: string) {
    return this.pagesService.findOne(id);
  }

  @Get('type/:type')
  @ApiOperation({ summary: 'Buscar página pelo tipo' })
  @ApiParam({
    name: 'type',
    enum: TypePage,
    description: 'Tipo da página (CUSTOMER_VIEW ou TEMPLATE_VIEW)',
  })
  @ApiResponse({ status: 200, description: 'Página encontrada', type: Page })
  @ApiResponse({ status: 404, description: 'Página não encontrada' })
  findByType(@Param('type') type: TypePage) {
    return this.pagesService.findByType(type);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar uma página pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da página', type: String })
  @ApiBody({ type: UpdatePageDto })
  @ApiResponse({
    status: 200,
    description: 'Página atualizada com sucesso',
    type: Page,
  })
  @ApiResponse({ status: 404, description: 'Página não encontrada' })
  update(@Param('id') id: string, @Body() updatePageDto: UpdatePageDto) {
    return this.pagesService.update(id, updatePageDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover uma página pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da página', type: String })
  @ApiResponse({ status: 200, description: 'Página removida com sucesso' })
  @ApiResponse({ status: 404, description: 'Página não encontrada' })
  remove(@Param('id') id: string) {
    return this.pagesService.remove(id);
  }
}
