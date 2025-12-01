import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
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
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Carrinho')
@ApiBearerAuth('access-token')
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  @ApiOperation({ summary: 'Cria um novo carrinho para um usuário' })
  @ApiBody({ type: CreateCartDto })
  @ApiResponse({
    status: 201,
    description: 'Carrinho criado com sucesso',
    type: Cart,
  })
  create(@Body() createCartDto: CreateCartDto) {
    return this.cartService.create(createCartDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os carrinhos' })
  @ApiResponse({ status: 200, description: 'Lista de carrinhos', type: [Cart] })
  findAll() {
    return this.cartService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um carrinho pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID do carrinho' })
  @ApiResponse({ status: 200, description: 'Carrinho encontrado', type: Cart })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  findOne(@Param('id') id: string) {
    return this.cartService.findOne(id);
  }

  @Get('user/:userId')
  @Public()
  @ApiOperation({
    summary: 'Busca o carrinho por ID do usuário com itens e total',
  })
  @ApiParam({ name: 'userId', type: 'string', description: 'ID do usuário' })
  @ApiResponse({
    status: 200,
    description: 'Carrinho retornado com itens e total',
  })
  getByUser(@Param('userId') userId: string) {
    return this.cartService.getViewByUserId(userId);
  }

  // Tornar explícito quando o ID é do carrinho
  @Get('by-id/:cartId')
  @ApiOperation({ summary: 'Busca um carrinho pelo ID do carrinho' })
  @ApiParam({ name: 'cartId', type: 'string', description: 'ID do carrinho' })
  @ApiResponse({ status: 200, description: 'Carrinho encontrado', type: Cart })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  findOneByCartId(@Param('cartId') cartId: string) {
    return this.cartService.findOne(cartId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza um carrinho pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID do carrinho' })
  @ApiBody({ type: UpdateCartDto })
  @ApiResponse({ status: 200, description: 'Carrinho atualizado', type: Cart })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  update(@Param('id') id: string, @Body() updateCartDto: UpdateCartDto) {
    return this.cartService.update(id, updateCartDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove um carrinho pelo ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'ID do carrinho' })
  @ApiResponse({ status: 200, description: 'Carrinho removido com sucesso' })
  @ApiResponse({ status: 404, description: 'Carrinho não encontrado' })
  remove(@Param('id') id: string) {
    return this.cartService.remove(id);
  }
}
