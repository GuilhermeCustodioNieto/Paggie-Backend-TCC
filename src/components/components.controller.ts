import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UploadedFiles,
  UseInterceptors,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ComponentsService } from './components.service';
import { CreateComponentDto } from './dto/create-component.dto';
import { UpdateComponentDto } from './dto/update-component.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiConsumes,
} from '@nestjs/swagger';
import { Component } from './entities/component.entity';
import { Public } from 'src/config/security/public.decorator';
import { AnyFilesInterceptor } from '@nestjs/platform-express';

@ApiTags('Componentes')
@Controller('components')
export class ComponentsController {
  constructor(private readonly componentsService: ComponentsService) {}

  @Public()
  @Post('bulk/:pageId')
  @UseInterceptors(AnyFilesInterceptor())
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Bulk upload de components.',
    schema: {
      type: 'object',
      properties: {
        components: { type: 'string', description: 'JSON array de components' },
      },
    },
  })
  async bulk(
    @Param('pageId', ParseUUIDPipe) pageId: string,
    @Body() body: any,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const components: CreateComponentDto[] =
      typeof body.components === 'string'
        ? JSON.parse(body.components)
        : body.components;

    return this.componentsService.bulkCreateOrUpdate(components, pageId, files);
  }

  @Post('upsert')
  async upsert(@Body() dto: CreateComponentDto) {
    return this.componentsService.createOrUpdateExplicitQuery(dto);
  }

  @Public()
  @Post()
  @UseInterceptors(AnyFilesInterceptor())
  @ApiConsumes('multipart/form-data')
  create(@Body() body: any, @UploadedFiles() files: Express.Multer.File[]) {
    const componentDto: CreateComponentDto =
      typeof body.component === 'string'
        ? JSON.parse(body.component)
        : (body.component ?? body);

    return this.componentsService.create(componentDto, files);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Listar todos os componentes' })
  @ApiResponse({
    status: 200,
    description: 'Lista de componentes retornada com sucesso',
    type: [Component],
  })
  findAll() {
    return this.componentsService.findAll();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Buscar um componente pelo ID' })
  @ApiParam({
    name: 'id',
    type: String,
    example: '1f3a3b5c-9d2e-4f8b-8c93-2c84efc5a9e1',
  })
  @ApiResponse({
    status: 200,
    description: 'Componente encontrado com sucesso',
    type: Component,
  })
  @ApiResponse({ status: 404, description: 'Componente não encontrado' })
  findOne(@Param('id') id: string) {
    return this.componentsService.findOne(id);
  }

  @Public()
  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar um componente existente' })
  @ApiParam({
    name: 'id',
    type: String,
    example: '1f3a3b5c-9d2e-4f8b-8c93-2c84efc5a9e1',
  })
  @ApiBody({ type: UpdateComponentDto })
  @ApiResponse({
    status: 200,
    description: 'Componente atualizado com sucesso',
    type: Component,
  })
  @ApiResponse({ status: 404, description: 'Componente não encontrado' })
  update(
    @Param('id') id: string,
    @Body() updateComponentDto: UpdateComponentDto,
  ) {
    return this.componentsService.update(id, updateComponentDto);
  }

  @Public()
  @Delete(':id')
  @ApiOperation({ summary: 'Remover um componente pelo ID' })
  @ApiParam({
    name: 'id',
    type: String,
    example: '1f3a3b5c-9d2e-4f8b-8c93-2c84efc5a9e1',
  })
  @ApiResponse({
    status: 200,
    description: 'Componente removido com sucesso',
  })
  @ApiResponse({ status: 404, description: 'Componente não encontrado' })
  remove(@Param('id') id: string) {
    return this.componentsService.remove(id);
  }
}
