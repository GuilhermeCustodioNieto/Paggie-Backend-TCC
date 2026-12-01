import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  Query,
  ForbiddenException,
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
import { Roles } from 'src/config/security/roles.decorator';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import { isAdmin, type AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Páginas')
@ApiBearerAuth('access-token')
@Controller('pages')
export class PagesController {
  constructor(
    private readonly pagesService: PagesService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Criar uma nova página' })
  @ApiResponse({
    status: 201,
    description: 'Página criada com sucesso',
    type: Page,
  })
  @ApiResponse({ status: 404, description: 'Site não encontrado' })
  @ApiBody({ type: CreatePageDto })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createPageDto: CreatePageDto,
  ) {
    await this.ownership.assert(user, 'site', createPageDto.siteId);
    return this.pagesService.create(createPageDto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar todas as páginas' })
  @ApiResponse({
    status: 200,
    description: 'Lista de páginas retornada',
    type: [Page],
  })
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('siteId', new ParseUUIDPipe({ optional: true })) siteId?: string,
  ) {
    // Rascunhos não são públicos: páginas de um site só para o dono [S11/S12].
    if (siteId) {
      await this.ownership.assert(user, 'site', siteId);
      return this.pagesService.findAll(siteId);
    }
    if (!isAdmin(user)) {
      throw new ForbiddenException('Informe o site (siteId)');
    }
    return this.pagesService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar uma página pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da página', type: String })
  @ApiResponse({ status: 200, description: 'Página encontrada', type: Page })
  @ApiResponse({ status: 404, description: 'Página não encontrada' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'page', id);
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
  @Roles('ADMIN')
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
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePageDto: UpdatePageDto,
  ) {
    await this.ownership.assert(user, 'page', id);
    if (updatePageDto.siteId) {
      await this.ownership.assert(user, 'site', updatePageDto.siteId);
    }
    return this.pagesService.update(id, updatePageDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover uma página pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da página', type: String })
  @ApiResponse({ status: 200, description: 'Página removida com sucesso' })
  @ApiResponse({ status: 404, description: 'Página não encontrada' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'page', id);
    return this.pagesService.remove(id);
  }
}
