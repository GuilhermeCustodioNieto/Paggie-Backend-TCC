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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SiteService } from './site.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { Site } from './entities/site.entity';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';
import { Roles } from 'src/config/security/roles.decorator';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Sites')
@ApiBearerAuth('access-token')
@Controller('site')
@UseFilters(new HttpExceptionFilter())
export class SiteController {
  constructor(
    private readonly siteService: SiteService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({
    summary: 'Cria um novo site vinculado a um negócio existente',
    description:
      'Cria automaticamente um site para o negócio especificado e gera uma página inicial (index).',
  })
  @ApiBody({ type: CreateSiteDto })
  @ApiResponse({
    status: 201,
    description: 'Site criado com sucesso.',
    type: Site,
  })
  @ApiResponse({
    status: 404,
    description: 'Negócio não encontrado.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos para criação do site.',
  })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createSiteDto: CreateSiteDto,
  ) {
    await this.ownership.assert(user, 'business', createSiteDto.businessId);
    return await this.siteService.create(createSiteDto);
  }

  @Get()
  @Public()
  @ApiOperation({
    summary: 'Lista todos os sites',
    description: 'Retorna todos os sites com suas páginas e negócio vinculado.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de sites retornada com sucesso.',
    type: [Site],
  })
  async findAll() {
    return await this.siteService.findAll();
  }

  @Get('/find-all-optimized')
  @Public()
  @ApiOperation({
    summary: 'Lista todos os sites de forma otimizada',
    description: 'Retorna todos os sites com suas páginas e negócio vinculado.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de sites retornada com sucesso.',
    type: [Site],
  })
  async findAllOptimized() {
    return await this.siteService.findAllOptimized();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Busca um site pelo ID',
    description: 'Retorna as informações de um site específico.',
  })
  @ApiParam({ name: 'id', description: 'ID do site', type: String })
  @ApiResponse({
    status: 200,
    description: 'Site encontrado com sucesso.',
    type: Site,
  })
  @ApiResponse({
    status: 404,
    description: 'Site não encontrado.',
  })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'site', id);
    return await this.siteService.findOne(id);
  }

  @Get('getByName/:name')
  @Public()
  @ApiOperation({
    summary: 'Busca um site pelo nome',
    description: 'Retorna as informações de um site específico.',
  })
  @ApiParam({ name: 'name', description: 'nome do site', type: String })
  @ApiResponse({
    status: 200,
    description: 'Site encontrado com sucesso.',
    type: Site,
  })
  @ApiResponse({
    status: 404,
    description: 'Site não encontrado.',
  })
  async findOneByName(@Param('name') name: string) {
    return await this.siteService.findOneByName(name);
  }

  @Get('/render-site/:url')
  @Public()
  @ApiOperation({
    summary: 'Busca um site pela URL e renderiza ele',
    description: 'Renderiza um site específico.',
  })
  @ApiParam({ name: 'url', description: 'URL do site', type: String })
  @ApiResponse({
    status: 200,
    description: 'Site encontrado com sucesso.',
    type: Site,
  })
  @ApiResponse({
    status: 404,
    description: 'Site não encontrado.',
  })
  async renderSite(@Param('url') url: string) {
    return await this.siteService.renderSite(url);
  }

  @Patch(':id')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({
    summary: 'Atualiza os dados de um site',
    description:
      'Permite atualizar propriedades do site, como título, domínio, descrição, etc.',
  })
  @ApiParam({ name: 'id', description: 'ID do site', type: String })
  @ApiBody({ type: UpdateSiteDto })
  @ApiResponse({
    status: 200,
    description: 'Site atualizado com sucesso.',
    type: Site,
  })
  @ApiResponse({
    status: 404,
    description: 'Site não encontrado.',
  })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateSiteDto: UpdateSiteDto,
  ) {
    await this.ownership.assert(user, 'site', id);
    if (updateSiteDto.businessId) {
      await this.ownership.assert(user, 'business', updateSiteDto.businessId);
    }
    return await this.siteService.update(id, updateSiteDto);
  }

  @Delete(':id')
  @Roles('SELLER', 'ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove um site pelo ID',
    description:
      'Remove o site e todas as páginas associadas a ele. Apenas o vendedor dono do negócio pode realizar essa ação.',
  })
  @ApiParam({ name: 'id', description: 'ID do site', type: String })
  @ApiResponse({
    status: 204,
    description: 'Site removido com sucesso.',
  })
  @ApiResponse({
    status: 404,
    description: 'Site não encontrado.',
  })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'site', id);
    return await this.siteService.remove(id);
  }
}
