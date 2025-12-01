import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  UseFilters,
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
import { Public } from 'src/config/security/public.decorator';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';

@ApiTags('Itens do Pedido')
@ApiBearerAuth('access-token')
@Controller('order-item')
@UseFilters(new HttpExceptionFilter())
export class OrderItemController {
  constructor(private readonly orderItemService: OrderItemService) {}

  @Post()
  @Public()
  @ApiOperation({ summary: 'Cria um item do pedido' })
  @ApiResponse({
    status: 201,
    description: 'Item criado com sucesso.',
    type: OrderItem,
  })
  @ApiBody({ type: CreateOrderItemDto })
  async create(@Body() createOrderItemDto: CreateOrderItemDto) {
    return this.orderItemService.create(createOrderItemDto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Lista todos os itens do pedido' })
  @ApiResponse({
    status: 200,
    description: 'Lista de itens retornada com sucesso.',
    type: OrderItem,
    isArray: true,
  })
  async findAll() {
    return this.orderItemService.findAll();
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Busca um item por ID' })
  @ApiParam({ name: 'id', description: 'ID do item', type: String })
  @ApiResponse({
    status: 200,
    description: 'Item encontrado.',
    type: OrderItem,
  })
  @ApiResponse({ status: 404, description: 'Item não encontrado.' })
  async findOne(@Param('id') id: string) {
    return this.orderItemService.findOne(id);
  }

  @Put(':id')
  @Public()
  @ApiOperation({ summary: 'Atualiza um item do pedido' })
  @ApiParam({ name: 'id', description: 'ID do item', type: String })
  @ApiBody({ type: UpdateOrderItemDto })
  @ApiResponse({
    status: 200,
    description: 'Item atualizado com sucesso.',
    type: OrderItem,
  })
  async update(
    @Param('id') id: string,
    @Body() updateOrderItemDto: UpdateOrderItemDto,
  ) {
    return this.orderItemService.update(id, updateOrderItemDto);
  }

  @Delete(':id')
  @Public()
  @ApiOperation({ summary: 'Remove um item do pedido' })
  @ApiParam({ name: 'id', description: 'ID do item', type: String })
  @ApiResponse({ status: 200, description: 'Item removido com sucesso.' })
  async remove(@Param('id') id: string) {
    return this.orderItemService.remove(id);
  }
}
