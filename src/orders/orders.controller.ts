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
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order } from './entities/order.entity';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Roles } from 'src/config/security/roles.decorator';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import { isAdmin, type AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Pedidos')
@ApiBearerAuth('access-token')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria um novo pedido' })
  @ApiResponse({ status: 201, description: 'Pedido criado com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() createOrderDto: CreateOrderDto,
  ): Promise<Order> {
    const userId =
      isAdmin(user) && createOrderDto.userId ? createOrderDto.userId : user.sub;
    return this.ordersService.create({ ...createOrderDto, userId });
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Lista todos os pedidos' })
  @ApiResponse({
    status: 200,
    description: 'Lista de pedidos retornada com sucesso.',
  })
  findAll(@CurrentUser() user: AuthUser): Promise<Order[]> {
    return this.ordersService.findAll(isAdmin(user) ? undefined : user.sub);
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Busca um pedido pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do pedido', type: String })
  @ApiResponse({ status: 200, description: 'Pedido encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Pedido não encontrado.' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Order> {
    await this.ownership.assertAny(user, [
      ['order', id],
      ['orderSeller', id],
    ]);
    return this.ordersService.findOne(id);
  }

  @Patch(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Atualiza os dados de um pedido' })
  @ApiParam({ name: 'id', description: 'ID do pedido', type: String })
  @ApiResponse({
    status: 200,
    description: 'Pedido atualizado com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Pedido não encontrado.' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateOrderDto: UpdateOrderDto,
  ): Promise<Order> {
    // Status/pagamento: vendedor do negócio ou ADMIN; o comprador não [S15].
    await this.ownership.assert(user, 'orderSeller', id);
    return this.ordersService.update(id, updateOrderDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove um pedido pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do pedido', type: String })
  @ApiResponse({ status: 200, description: 'Pedido removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Pedido não encontrado.' })
  @Roles('ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.ordersService.remove(id);
  }

  // 📊 Estatísticas de vendas (antes no AdminService)

  @Get('stats/total-sales')
  @ApiOperation({ summary: 'Obtém o total de vendas realizadas' })
  @ApiResponse({
    status: 200,
    description: 'Total de vendas retornado com sucesso.',
  })
  @Roles('ADMIN')
  getSalesCount(): Promise<number> {
    return this.ordersService.countOrders();
  }

  @Get('stats/sales-by-seller')
  @ApiOperation({ summary: 'Obtém o total de vendas agrupado por vendedor' })
  @ApiResponse({
    status: 200,
    description: 'Contagem de vendas por vendedor retornada com sucesso.',
  })
  @Roles('ADMIN')
  countSalesBySeller(): Promise<any> {
    return this.ordersService.countSalesBySeller();
  }
}
