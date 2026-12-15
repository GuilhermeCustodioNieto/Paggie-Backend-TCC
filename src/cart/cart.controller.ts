import { PaginationQueryDto } from 'src/common/pagination';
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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CartService } from './cart.service';
import { CreateCartDto } from './dto/create-cart.dto';
import { UpdateCartDto } from './dto/update-cart.dto';
import { Cart } from './entities/cart.entity';
import { Roles } from 'src/config/security/roles.decorator';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Carrinho')
@ApiBearerAuth('access-token')
@Controller('cart')
export class CartController {
  constructor(
    private readonly cartService: CartService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Cria um novo carrinho para um usuário' })
  @ApiBody({ type: CreateCartDto })
  @ApiResponse({
    status: 201,
    description: 'Carrinho criado com sucesso',
    type: Cart,
  })
  @Roles('ADMIN')
  create(@Body() createCartDto: CreateCartDto) {
    return this.cartService.create(createCartDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os carrinhos' })
  @ApiResponse({ status: 200, description: 'Lista de carrinhos', type: [Cart] })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.cartService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um carrinho pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID do carrinho' })
  @ApiResponse({ status: 200, description: 'Carrinho encontrado', type: Cart })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'cart', id);
    return this.cartService.findOne(id);
  }

  @Get('user/:userId')
  @ApiOperation({
    summary: 'Busca o carrinho por ID do usuário com itens e total',
  })
  @ApiParam({ name: 'userId', type: 'string', description: 'ID do usuário' })
  @ApiResponse({
    status: 200,
    description: 'Carrinho retornado com itens e total',
  })
  getByUser(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    this.ownership.assertSelf(user, userId);
    return this.cartService.getViewByUserId(userId);
  }

  // Tornar explícito quando o ID é do carrinho
  @Get('by-id/:cartId')
  @ApiOperation({ summary: 'Busca um carrinho pelo ID do carrinho' })
  @ApiParam({ name: 'cartId', type: 'string', description: 'ID do carrinho' })
  @ApiResponse({ status: 200, description: 'Carrinho encontrado', type: Cart })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  async findOneByCartId(
    @CurrentUser() user: AuthUser,
    @Param('cartId', ParseUUIDPipe) cartId: string,
  ) {
    await this.ownership.assert(user, 'cart', cartId);
    return this.cartService.findOne(cartId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza um carrinho pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID do carrinho' })
  @ApiBody({ type: UpdateCartDto })
  @ApiResponse({ status: 200, description: 'Carrinho atualizado', type: Cart })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  // Frete e cupom não vêm do cliente [S15]; ajuste manual só pelo ADMIN.
  @Roles('ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCartDto: UpdateCartDto,
  ) {
    return this.cartService.update(id, updateCartDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove um carrinho pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID do carrinho' })
  @ApiResponse({ status: 200, description: 'Carrinho removido com sucesso' })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  @Roles('ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.cartService.remove(id);
  }
}
