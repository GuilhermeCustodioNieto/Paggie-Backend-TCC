import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
} from '@nestjs/common';
import { CategoryService } from './category.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Category } from './entities/category.entity';
import { Public } from 'src/config/security/public.decorator';
import { Roles } from 'src/config/security/roles.decorator';

@ApiTags('Categorias de Negócios')
@ApiBearerAuth('access-token')
@Controller('category')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Post()
  @ApiOperation({ summary: 'Cria uma nova categoria' })
  @ApiBody({ type: CreateCategoryDto })
  @ApiResponse({
    status: 201,
    description: 'Categoria criada com sucesso',
    type: Category,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos' })
  @Roles('ADMIN')
  async create(@Body() createCategoryDto: CreateCategoryDto) {
    return await this.categoryService.create(createCategoryDto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Retorna todas as categorias' })
  @ApiResponse({
    status: 200,
    description: 'Lista de categorias',
    type: [Category],
  })
  async findAll() {
    return await this.categoryService.findAll();
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Retorna uma categoria pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID da categoria' })
  @ApiResponse({
    status: 200,
    description: 'Categoria encontrada',
    type: Category,
  })
  @ApiResponse({ status: 404, description: 'Categoria não encontrada' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return await this.categoryService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza uma categoria pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID da categoria' })
  @ApiBody({ type: UpdateCategoryDto })
  @ApiResponse({
    status: 200,
    description: 'Categoria atualizada',
    type: Category,
  })
  @ApiResponse({ status: 404, description: 'Categoria não encontrada' })
  @Roles('ADMIN')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ) {
    return await this.categoryService.update(id, updateCategoryDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove uma categoria pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID da categoria' })
  @ApiResponse({ status: 200, description: 'Categoria removida' })
  @ApiResponse({ status: 404, description: 'Categoria não encontrada' })
  @Roles('ADMIN')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return await this.categoryService.remove(id);
  }
}
