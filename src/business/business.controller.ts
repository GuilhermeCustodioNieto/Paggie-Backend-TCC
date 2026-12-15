import { DashboardQueryDto, DashboardService } from './dashboard.service';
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
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SearchBusinessDto } from './dto/search-business.dto';
import {
  AdminBusinessQueryDto,
  CreatedPerDayQueryDto,
} from './dto/admin-business-query.dto';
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
import { CurrentUser } from 'src/config/security/current-user.decorator';
import { isAdmin, type AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
import { imageUploadOptions } from 'src/config/security/upload.options';

@ApiTags('Negócios')
@ApiBearerAuth('access-token')
@Controller('business')
@UseFilters(new HttpExceptionFilter())
export class BusinessController {
  constructor(
    private readonly businessService: BusinessService,
    private readonly ownership: OwnershipService,
    private readonly dashboardService: DashboardService,
  ) {}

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
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createBusinessDto: CreateBusinessDto,
  ) {
    // Vendedor sempre cria para si mesmo; só ADMIN escolhe o vendedor [S12].
    if (isAdmin(user)) {
      if (!createBusinessDto.sellerId) {
        throw new ForbiddenException('Informe o vendedor do negócio');
      }
    } else {
      createBusinessDto.sellerId = await this.businessService.sellerIdOfUser(
        user.sub,
      );
    }
    if (createBusinessDto.addressId) {
      await this.ownership.assert(user, 'address', createBusinessDto.addressId);
    }
    return await this.businessService.create(createBusinessDto);
  }

  @Patch('upload-logo/:id')
  @Roles('SELLER', 'ADMIN')
  @UseInterceptors(FileInterceptor('logo', imageUploadOptions()))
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
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    await this.ownership.assert(user, 'business', id);
    return await this.businessService.updateLogo(id, file);
  }

  @Patch('upload-banner/:id')
  @Roles('SELLER', 'ADMIN')
  @UseInterceptors(FileInterceptor('banner', imageUploadOptions()))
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
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    await this.ownership.assert(user, 'business', id);
    return await this.businessService.updateBanner(id, file);
  }

  @Get()
  @Public()
  @ApiOperation({
    summary: 'Vitrine: negócios ativos com site publicado (paginada)',
  })
  storefront(@Query() query: SearchBusinessDto) {
    return this.businessService.storefront(query);
  }

  /** @deprecated use `GET /business` com os mesmos filtros. */
  @Get('/search/apply')
  @Public()
  @ApiOperation({ summary: 'Obsoleto: use GET /business', deprecated: true })
  search(@Query() query: SearchBusinessDto) {
    return this.businessService.storefront(query);
  }

  @Get('stats/summary')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Negócios por status (painel do admin)' })
  summaryForAdmin() {
    return this.businessService.summaryForAdmin();
  }

  @Get('stats/created')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Negócios criados por dia nos últimos `days` dias' })
  createdPerDay(@Query() query: CreatedPerDayQueryDto) {
    return this.businessService.createdPerDay(query.days);
  }

  @Get('admin/list')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Negócios de todos os status (fila de aprovação)' })
  listForAdmin(@Query() query: AdminBusinessQueryDto) {
    return this.businessService.listForAdmin(query);
  }

  @Get(':id/details')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Negócio completo para o painel (dono ou ADMIN)' })
  async findDetails(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'business', id);
    return this.businessService.findOne(id);
  }

  @Get(':id/dashboard')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({ summary: 'Métricas do painel do vendedor' })
  async dashboard(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DashboardQueryDto,
  ) {
    await this.ownership.assert(user, 'business', id);
    return this.dashboardService.forBusiness(id, query.days);
  }

  @Get(':id')
  @Public()
  @ApiOperation({
    summary: 'Página pública do negócio (sem documento nem endereço completo)',
  })
  @ApiResponse({
    status: 404,
    description: 'Inexistente, inativo ou sem site publicado.',
  })
  findPublic(@Param('id', ParseUUIDPipe) id: string) {
    return this.businessService.findPublic(id);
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
  async findBusinessBySellerId(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'seller', id);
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
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateBusinessDto: UpdateBusinessDto,
  ) {
    await this.ownership.assert(user, 'business', id);
    // Status do negócio (aprovação/bloqueio) é decisão da moderação.
    if (updateBusinessDto.status !== undefined && !isAdmin(user)) {
      throw new ForbiddenException('Apenas administradores alteram o status');
    }
    if (updateBusinessDto.addressId) {
      await this.ownership.assert(user, 'address', updateBusinessDto.addressId);
    }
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
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'business', id);
    return await this.businessService.remove(id);
  }
}
