import { PaginationQueryDto } from 'src/common/pagination';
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
  Query,
} from '@nestjs/common';
import { SellerService } from './seller.service';
import { CreateSellerDto } from './dto/create-seller.dto';
import { UpdateSellerDto } from './dto/update-seller.dto';
import { UpdateSellerPlanDto } from './dto/update-seller-plan.dto';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Seller } from './entities/seller.entity';
import { UpgradeSellerDto } from './dto/upgrade-seller.dto';
import { Roles } from 'src/config/security/roles.decorator';
import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';

@ApiTags('Vendedores')
@ApiBearerAuth('access-token')
@Controller('sellers')
@UseFilters(new HttpExceptionFilter())
export class SellerController {
  constructor(
    private readonly sellerService: SellerService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @Roles('ADMIN')
  @UseFilters(new HttpExceptionFilter())
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Cria um novo vendedor a partir de um usuário existente',
  })
  @ApiBody({ type: CreateSellerDto })
  @ApiResponse({
    status: 201,
    description: 'Vendedor criado com sucesso.',
    type: Seller,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async create(@Body() createSellerDto: CreateSellerDto) {
    return this.sellerService.create(createSellerDto);
  }

  @Post('upgrade')
  @UseFilters(new HttpExceptionFilter())
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Atualiza um usuário existente para vendedor' })
  @ApiResponse({
    status: 200,
    description: 'Usuário atualizado para vendedor com sucesso.',
    type: Seller,
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos para atualização.',
  })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async upgrade(
    @CurrentUser() user: AuthUser,
    @Body() upgradeSellerDto: UpgradeSellerDto,
  ) {
    // O usuário promovido é sempre o do token [S05].
    return this.sellerService.newRegister(user.sub, upgradeSellerDto);
  }

  @Get()
  @Roles('ADMIN')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Lista todos os vendedores' })
  @ApiResponse({
    status: 200,
    description: 'Lista de vendedores retornada com sucesso.',
    type: [Seller],
  })
  findAll(@Query() query: PaginationQueryDto) {
    return this.sellerService.findAll(query);
  }

  @Get('stats/plans')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Quantidade de vendedores por plano' })
  countByPlan() {
    return this.sellerService.countByPlan();
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Busca um vendedor pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do vendedor', type: String })
  @ApiResponse({
    status: 200,
    description: 'Vendedor encontrado com sucesso.',
    type: Seller,
  })
  @ApiResponse({ status: 404, description: 'Vendedor não encontrado.' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'seller', id);
    return this.sellerService.findOne(id);
  }

  @Patch(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Atualiza os dados de um vendedor' })
  @ApiParam({ name: 'id', description: 'ID do vendedor', type: String })
  @ApiBody({ type: UpdateSellerDto })
  @ApiResponse({
    status: 200,
    description: 'Vendedor atualizado com sucesso.',
    type: Seller,
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos para atualização.',
  })
  @ApiResponse({ status: 404, description: 'Vendedor não encontrado.' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateSellerDto: UpdateSellerDto,
  ) {
    await this.ownership.assert(user, 'seller', id);
    return this.sellerService.update(id, updateSellerDto);
  }

  @Patch(':id/plan')
  @UseFilters(new HttpExceptionFilter())
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Atualiza o plano do vendedor' })
  @ApiParam({ name: 'id', description: 'ID do vendedor', type: String })
  @ApiBody({ type: UpdateSellerPlanDto })
  @ApiResponse({
    status: 200,
    description: 'Plano atualizado com sucesso.',
    type: Seller,
  })
  async updatePlan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateSellerPlanDto,
  ) {
    await this.ownership.assert(user, 'seller', id);
    return this.sellerService.updatePlan(id, body.planId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove um vendedor pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do vendedor', type: String })
  @ApiResponse({ status: 204, description: 'Vendedor removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Vendedor não encontrado.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'seller', id);
    return this.sellerService.remove(id);
  }
}
