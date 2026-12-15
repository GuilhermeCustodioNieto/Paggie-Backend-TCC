import { PaginationQueryDto } from 'src/common/pagination';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UploadedFile,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiConsumes,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ComponentDataService } from './component-data.service';
import { CreateComponentDataDto } from './dto/create-component-data.dto';
import { UpdateComponentDataDto } from './dto/update-component-data.dto';
import { ComponentData } from './entities/component-data.entity';
import type { Express } from 'express';
import { Roles } from 'src/config/security/roles.decorator';
import { imageUploadOptions } from 'src/config/security/upload.options';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Component Data')
@ApiBearerAuth('access-token')
@Controller('component-data')
export class ComponentDataController {
  constructor(
    private readonly componentDataService: ComponentDataService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Cria um novo conjunto de dados de componente' })
  @ApiBody({ type: CreateComponentDataDto })
  @ApiResponse({
    status: 201,
    description: 'Component data criado com sucesso.',
    type: ComponentData,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  @ApiResponse({ status: 404, description: 'Componente não encontrado.' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createComponentDataDto: CreateComponentDataDto,
  ) {
    await this.ownership.assert(
      user,
      'component',
      createComponentDataDto.componentId,
    );
    return await this.componentDataService.create(createComponentDataDto);
  }

  @Patch('upload-image/:id')
  @UseInterceptors(FileInterceptor('image', imageUploadOptions()))
  @ApiOperation({
    summary: 'Faz upload ou atualização da imagem do ComponentData',
  })
  @ApiParam({ name: 'id', description: 'ID do ComponentData', type: String })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Arquivo de imagem',
    schema: {
      type: 'object',
      properties: {
        image: { type: 'string', format: 'binary' },
      },
      required: ['image'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Imagem atualizada com sucesso.',
    type: ComponentData,
  })
  @ApiResponse({ status: 404, description: 'ComponentData não encontrado.' })
  async uploadImage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    await this.ownership.assert(user, 'componentData', id);
    return await this.componentDataService.updateImage(id, file);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os dados de componentes' })
  @ApiResponse({
    status: 200,
    description: 'Lista retornada com sucesso.',
    type: [ComponentData],
  })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.componentDataService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um conjunto de dados de componente pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do ComponentData', type: String })
  @ApiResponse({
    status: 200,
    description: 'ComponentData encontrado com sucesso.',
    type: ComponentData,
  })
  @ApiResponse({ status: 404, description: 'ComponentData não encontrado.' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'componentData', id);
    return await this.componentDataService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza os dados de um ComponentData' })
  @ApiParam({ name: 'id', description: 'ID do ComponentData', type: String })
  @ApiBody({ type: UpdateComponentDataDto })
  @ApiResponse({
    status: 200,
    description: 'ComponentData atualizado com sucesso.',
    type: ComponentData,
  })
  @ApiResponse({ status: 404, description: 'ComponentData não encontrado.' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateComponentDataDto: UpdateComponentDataDto,
  ) {
    await this.ownership.assert(user, 'componentData', id);
    if (updateComponentDataDto.componentId !== undefined) {
      await this.ownership.assert(
        user,
        'component',
        updateComponentDataDto.componentId,
      );
    }
    return await this.componentDataService.update(id, updateComponentDataDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um conjunto de dados de componente' })
  @ApiParam({ name: 'id', description: 'ID do ComponentData', type: String })
  @ApiResponse({
    status: 204,
    description: 'ComponentData removido com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'ComponentData não encontrado.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'componentData', id);
    return await this.componentDataService.remove(id);
  }
}
