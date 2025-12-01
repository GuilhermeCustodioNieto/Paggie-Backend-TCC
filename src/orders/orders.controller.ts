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
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Pedidos')
@ApiBearerAuth('access-token')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria um novo pedido' })
  @ApiResponse({ status: 201, description: 'Pedido criado com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  create(@Body() createOrderDto: CreateOrderDto): Promise<Order> {
    return this.ordersService.create(createOrderDto);
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({ summary: 'Lista todos os pedidos' })
  @ApiResponse({
    status: 200,
    description: 'Lista de pedidos retornada com sucesso.',
  })
  findAll(): Promise<Order[]> {
    return this.ordersService.findAll();
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @Public()
  @ApiOperation({ summary: 'Busca um pedido pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do pedido', type: String })
  @ApiResponse({ status: 200, description: 'Pedido encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Pedido não encontrado.' })
  findOne(@Param('id') id: string): Promise<Order> {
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
  update(
    @Param('id') id: string,
    @Body() updateOrderDto: UpdateOrderDto,
  ): Promise<Order> {
    return this.ordersService.update(id, updateOrderDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove um pedido pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do pedido', type: String })
  @ApiResponse({ status: 200, description: 'Pedido removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Pedido não encontrado.' })
  remove(@Param('id') id: string): Promise<void> {
    return this.ordersService.remove(id);
  }

  // 📊 Estatísticas de vendas (antes no AdminService)

  @Get('stats/total-sales')
  @ApiOperation({ summary: 'Obtém o total de vendas realizadas' })
  @ApiResponse({
    status: 200,
    description: 'Total de vendas retornado com sucesso.',
  })
  getSalesCount(): Promise<number> {
    return this.ordersService.countOrders();
  }

  @Get('stats/sales-by-seller')
  @ApiOperation({ summary: 'Obtém o total de vendas agrupado por vendedor' })
  @ApiResponse({
    status: 200,
    description: 'Contagem de vendas por vendedor retornada com sucesso.',
  })
  countSalesBySeller(): Promise<any> {
    return this.ordersService.countSalesBySeller();
  }
}
