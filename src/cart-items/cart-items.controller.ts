import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseFilters,
} from '@nestjs/common';
import { CartItemsService } from './cart-items.service';
import { CreateCartItemDto } from './dto/create-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';

@ApiTags('Itens do Carrinho')
@ApiBearerAuth('access-token')
@Controller('cart-items')
export class CartItemsController {
  constructor(private readonly cartItemsService: CartItemsService) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({
    summary: 'Adiciona um produto ao carrinho (cria ou atualiza item)',
  })
  @ApiBody({ type: CreateCartItemDto })
  @ApiResponse({ status: 201, description: 'Item adicionado/atualizado' })
  create(@Body() createCartItemDto: CreateCartItemDto) {
    return this.cartItemsService.create(createCartItemDto);
  }

  @Get()
  findAll() {
    return this.cartItemsService.findAll();
  }

  @Get(':itemId')
  @ApiParam({ name: 'itemId', description: 'ID do item do carrinho' })
  findOne(@Param('itemId') itemId: string) {
    return this.cartItemsService.findOne(itemId);
  }

  @Patch(':itemId')
  @UseFilters(new HttpExceptionFilter())
  @ApiParam({ name: 'itemId', description: 'ID do item do carrinho' })
  @ApiOperation({ summary: 'Atualiza a quantidade do item do carrinho' })
  update(
    @Param('itemId') itemId: string,
    @Body() updateCartItemDto: UpdateCartItemDto,
  ) {
    return this.cartItemsService.update(itemId, updateCartItemDto);
  }

  @Delete(':itemId')
  @UseFilters(new HttpExceptionFilter())
  @ApiParam({ name: 'itemId', description: 'ID do item do carrinho' })
  @ApiOperation({ summary: 'Remove um item do carrinho' })
  remove(@Param('itemId') itemId: string) {
    return this.cartItemsService.remove(itemId);
  }
}
