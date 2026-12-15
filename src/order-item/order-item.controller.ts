import { PaginationQueryDto } from 'src/common/pagination';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  UseFilters,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { OrderItemService } from './order-item.service';
import { CreateOrderItemDto } from './dto/create-order-item.dto';
import { UpdateOrderItemDto } from './dto/update-order-item.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrderItem } from './entities/order-item.entity';
import { Roles } from 'src/config/security/roles.decorator';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Itens do Pedido')
@ApiBearerAuth('access-token')
@Controller('order-item')
@UseFilters(new HttpExceptionFilter())
export class OrderItemController {
  constructor(
    private readonly orderItemService: OrderItemService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Cria um item do pedido' })
  @ApiResponse({
    status: 201,
    description: 'Item criado com sucesso.',
    type: OrderItem,
  })
  @ApiBody({ type: CreateOrderItemDto })
  @Roles('ADMIN')
  async create(@Body() createOrderItemDto: CreateOrderItemDto) {
    return this.orderItemService.create(createOrderItemDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os itens do pedido' })
  @ApiResponse({
    status: 200,
    description: 'Lista de itens retornada com sucesso.',
    type: OrderItem,
    isArray: true,
  })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.orderItemService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um item por ID' })
  @ApiParam({ name: 'id', description: 'ID do item', type: String })
  @ApiResponse({
    status: 200,
    description: 'Item encontrado.',
    type: OrderItem,
  })
  @ApiResponse({ status: 404, description: 'Item não encontrado.' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'orderItem', id);
    return this.orderItemService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualiza um item do pedido' })
  @ApiParam({ name: 'id', description: 'ID do item', type: String })
  @ApiBody({ type: UpdateOrderItemDto })
  @ApiResponse({
    status: 200,
    description: 'Item atualizado com sucesso.',
    type: OrderItem,
  })
  @Roles('ADMIN')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateOrderItemDto: UpdateOrderItemDto,
  ) {
    return this.orderItemService.update(id, updateOrderItemDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove um item do pedido' })
  @ApiParam({ name: 'id', description: 'ID do item', type: String })
  @ApiResponse({ status: 200, description: 'Item removido com sucesso.' })
  @Roles('ADMIN')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.orderItemService.remove(id);
  }
}
