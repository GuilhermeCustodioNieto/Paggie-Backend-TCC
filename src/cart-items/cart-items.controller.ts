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
  ParseUUIDPipe,
  Query,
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

import { CurrentUser } from 'src/config/security/current-user.decorator';
import { isAdmin, type AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
import { Roles } from 'src/config/security/roles.decorator';
@ApiTags('Itens do Carrinho')
@ApiBearerAuth('access-token')
@Controller('cart-items')
export class CartItemsController {
  constructor(
    private readonly cartItemsService: CartItemsService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({
    summary: 'Adiciona um produto ao carrinho (cria ou atualiza item)',
  })
  @ApiBody({ type: CreateCartItemDto })
  @ApiResponse({ status: 201, description: 'Item adicionado/atualizado' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() createCartItemDto: CreateCartItemDto,
  ) {
    // O carrinho é sempre o do usuário do token (ADMIN pode informar outro).
    const userId =
      isAdmin(user) && createCartItemDto.userId
        ? createCartItemDto.userId
        : user.sub;
    return this.cartItemsService.create({ ...createCartItemDto, userId });
  }

  @Get()
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.cartItemsService.findAll(query);
  }

  @Get(':itemId')
  @ApiParam({ name: 'itemId', description: 'ID do item do carrinho' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    await this.ownership.assert(user, 'cartItem', itemId);
    return this.cartItemsService.findOne(itemId);
  }

  @Patch(':itemId')
  @UseFilters(new HttpExceptionFilter())
  @ApiParam({ name: 'itemId', description: 'ID do item do carrinho' })
  @ApiOperation({ summary: 'Atualiza a quantidade do item do carrinho' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() updateCartItemDto: UpdateCartItemDto,
  ) {
    await this.ownership.assert(user, 'cartItem', itemId);
    return this.cartItemsService.update(itemId, updateCartItemDto);
  }

  @Delete(':itemId')
  @UseFilters(new HttpExceptionFilter())
  @ApiParam({ name: 'itemId', description: 'ID do item do carrinho' })
  @ApiOperation({ summary: 'Remove um item do carrinho' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    await this.ownership.assert(user, 'cartItem', itemId);
    return this.cartItemsService.remove(itemId);
  }
}
