import { PaginationQueryDto } from 'src/common/pagination';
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
  Query,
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
import { Roles } from 'src/config/security/roles.decorator';
import { imageUploadOptions } from 'src/config/security/upload.options';
import {
  parseComponent,
  parseComponents,
  parseVersion,
} from './dto/parse-components';
import { AnyFilesInterceptor } from '@nestjs/platform-express';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Componentes')
@Controller('components')
export class ComponentsController {
  constructor(
    private readonly componentsService: ComponentsService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post('bulk/:pageId')
  @UseInterceptors(AnyFilesInterceptor(imageUploadOptions(50)))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Bulk upload de components.',
    schema: {
      type: 'object',
      properties: {
        components: { type: 'string', description: 'JSON array de components' },
        version: {
          type: 'integer',
          description:
            'Versão da página lida pelo editor; se outra sessão salvou antes, responde 409',
        },
      },
    },
  })
  async bulk(
    @CurrentUser() user: AuthUser,
    @Param('pageId', ParseUUIDPipe) pageId: string,
    @Body() body: { components?: unknown; version?: unknown },
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    await this.ownership.assert(user, 'page', pageId);
    const components = parseComponents(body.components, pageId);
    await this.componentsService.assertIdsAvailableFor(
      components.map((c) => c.id),
      pageId,
    );

    return this.componentsService.bulkCreateOrUpdate(
      components,
      pageId,
      files,
      parseVersion(body.version),
    );
  }

  @Post('upsert')
  async upsert(@CurrentUser() user: AuthUser, @Body() dto: CreateComponentDto) {
    await this.ownership.assert(user, 'page', dto.pageId);
    await this.componentsService.assertIdsAvailableFor([dto.id], dto.pageId);
    return this.componentsService.createOrUpdateExplicitQuery(dto);
  }

  @Post()
  @UseInterceptors(AnyFilesInterceptor(imageUploadOptions(5)))
  @ApiConsumes('multipart/form-data')
  async create(
    @CurrentUser() user: AuthUser,
    @Body() body: { component?: unknown } & Record<string, unknown>,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const componentDto = parseComponent(body.component ?? body);
    await this.ownership.assert(user, 'page', componentDto.pageId);
    await this.componentsService.assertIdsAvailableFor(
      [componentDto.id],
      componentDto.pageId,
    );

    return this.componentsService.create(componentDto, files);
  }

  @Get()
  @ApiOperation({ summary: 'Listar todos os componentes' })
  @ApiResponse({
    status: 200,
    description: 'Lista de componentes retornada com sucesso',
    type: [Component],
  })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.componentsService.findAll(query);
  }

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
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'component', id);
    return this.componentsService.findOne(id);
  }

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
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateComponentDto: UpdateComponentDto,
  ) {
    await this.ownership.assert(user, 'component', id);
    if (updateComponentDto.pageId) {
      await this.ownership.assert(user, 'page', updateComponentDto.pageId);
    }
    return this.componentsService.update(id, updateComponentDto);
  }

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
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'component', id);
    return this.componentsService.remove(id);
  }
}
