import {
  Body,
  Controller,
  ForbiddenException,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SiteService } from './site.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { UpdateSlugDto } from './dto/update-slug.dto';
import { Public } from '../config/security/public.decorator';
import { Roles } from '../config/security/roles.decorator';
import { CurrentUser } from '../config/security/current-user.decorator';
import type { AuthUser } from '../config/security/auth-user';
import { OwnershipService } from '../config/security/ownership.service';
import { PaginationQueryDto } from '../common/pagination';
import { TemplatesService } from './templates.service';
import { ApplyTemplateDto } from './dto/apply-template.dto';
import { TypeSite } from './entities/TypeSite';
import { isAdmin } from '../config/security/auth-user';

@ApiTags('Sites')
@ApiBearerAuth('access-token')
@Controller('site')
export class SiteController {
  constructor(
    private readonly siteService: SiteService,
    private readonly ownership: OwnershipService,
    private readonly templates: TemplatesService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Cria o site (rascunho) de um negócio do usuário' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createSiteDto: CreateSiteDto,
  ) {
    await this.ownership.assert(user, 'business', createSiteDto.businessId);
    return this.siteService.create(createSiteDto);
  }

  @Get()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Lista os sites (paginado, sem conteúdo)' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.siteService.findAll(query);
  }

  @Get('find-all-optimized')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Tabela de sites do painel admin' })
  findAllOptimized(@Query() query: PaginationQueryDto) {
    return this.siteService.findAllOptimized(query);
  }

  @Get('public/published')
  @Public()
  @ApiOperation({ summary: 'Sites publicados e suas páginas (sitemap)' })
  listPublished() {
    return this.siteService.listPublished();
  }

  @Get('public/:slug')
  @Public()
  @ApiOperation({
    summary: 'Página inicial de um site publicado (render público/SSR)',
  })
  @ApiResponse({
    status: 404,
    description: 'Site inexistente ou não publicado.',
  })
  renderIndex(@Param('slug') slug: string) {
    return this.siteService.renderPublic(slug);
  }

  @Get('public/:slug/:pageSlug')
  @Public()
  @ApiOperation({ summary: 'Página interna de um site publicado' })
  renderPage(@Param('slug') slug: string, @Param('pageSlug') pageSlug: string) {
    return this.siteService.renderPublic(slug, pageSlug);
  }

  @Get('templates')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Catálogo de templates, com o que o plano libera' })
  listTemplates(@CurrentUser() user: AuthUser) {
    return this.templates.list(user.sub, isAdmin(user));
  }

  @Get('templates/:id/preview')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Pré-visualiza a página inicial de um template' })
  previewTemplate(@Param('id', ParseUUIDPipe) id: string) {
    return this.siteService.renderTemplate(id);
  }

  @Get('templates/:id/preview/:pageSlug')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Pré-visualiza uma página de um template' })
  previewTemplatePage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('pageSlug') pageSlug: string,
  ) {
    return this.siteService.renderTemplate(id, pageSlug);
  }

  @Get('slug-available/:slug')
  @ApiOperation({ summary: 'Confere se um endereço de site está livre' })
  slugAvailable(@Param('slug') slug: string) {
    return this.siteService.slugAvailable(slug);
  }

  /** @deprecated use `GET /site/public/:slug`. */
  @Get('getByName/:name')
  @Public()
  @ApiOperation({
    summary: 'Obsoleto: use /site/public/:slug',
    deprecated: true,
  })
  findOneByName(@Param('name') name: string) {
    return this.siteService.renderPublic(name);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Site completo para o editor (dono ou ADMIN)' })
  @ApiParam({ name: 'id', description: 'ID do site', type: String })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'site', id);
    return this.siteService.findOne(id);
  }

  @Post(':id/apply-template')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({
    summary: 'Substitui as páginas do site por uma cópia do template',
  })
  @ApiResponse({ status: 403, description: 'Template fora do plano.' })
  async applyTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplyTemplateDto,
  ) {
    await this.ownership.assert(user, 'site', id);
    await this.templates.apply(id, dto.templateId, user.sub, isAdmin(user));
    return this.siteService.findOne(id);
  }

  @Patch(':id/slug')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Troca o endereço (slug) do site' })
  @ApiResponse({ status: 400, description: 'Formato inválido ou reservado.' })
  @ApiResponse({ status: 409, description: 'Endereço já em uso.' })
  async updateSlug(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSlugDto,
  ) {
    await this.ownership.assert(user, 'site', id);
    return this.siteService.updateSlug(id, dto.slug);
  }

  @Patch(':id')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Publica/despublica o site (type)' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateSiteDto: UpdateSiteDto,
  ) {
    await this.ownership.assert(user, 'site', id);
    // Só o admin transforma um site em template do catálogo.
    if (updateSiteDto.type === TypeSite.TEMPLATE && !isAdmin(user)) {
      throw new ForbiddenException('Só o administrador cria templates');
    }
    return this.siteService.update(id, updateSiteDto);
  }

  @Delete(':id')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Remove o site' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'site', id);
    return this.siteService.remove(id);
  }
}
