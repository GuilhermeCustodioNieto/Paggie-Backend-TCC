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
  UseFilters,
  HttpCode,
  HttpStatus,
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
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Component Data')
@Public()
@Controller('component-data')
export class ComponentDataController {
  constructor(private readonly componentDataService: ComponentDataService) {}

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
  async create(@Body() createComponentDataDto: CreateComponentDataDto) {
    return await this.componentDataService.create(createComponentDataDto);
  }

  @Patch('upload-image/:id')
  @UseInterceptors(FileInterceptor('image'))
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
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return await this.componentDataService.updateImage(id, file);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os dados de componentes' })
  @ApiResponse({
    status: 200,
    description: 'Lista retornada com sucesso.',
    type: [ComponentData],
  })
  async findAll() {
    return await this.componentDataService.findAll();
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
  async findOne(@Param('id') id: string) {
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
    @Param('id') id: string,
    @Body() updateComponentDataDto: UpdateComponentDataDto,
  ) {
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
  async remove(@Param('id') id: string) {
    return await this.componentDataService.remove(id);
  }
}
