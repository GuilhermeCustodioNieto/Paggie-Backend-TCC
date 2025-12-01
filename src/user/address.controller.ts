import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { AddressService } from './address.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Endereços')
@ApiBearerAuth('access-token')
@Controller('addresses')
export class AddressController {
  constructor(private readonly addressService: AddressService) {}

  @Post()
  @ApiOperation({ summary: 'Cria um novo endereço' })
  @ApiResponse({ status: 201, description: 'Endereço criado com sucesso.' })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos para criação do endereço.',
  })
  create(@Body() createAddressDto: CreateAddressDto) {
    return this.addressService.create(createAddressDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os endereços' })
  @ApiResponse({
    status: 200,
    description: 'Lista de endereços retornada com sucesso.',
  })
  findAll() {
    return this.addressService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um endereço pelo ID' })
  @ApiParam({
    name: 'id',
    description: 'ID do endereço (UUID)',
    type: 'string',
  })
  @ApiResponse({ status: 200, description: 'Endereço encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Endereço não encontrado.' })
  findOne(@Param('id') id: string) {
    return this.addressService.findOne(id);
  }

  @Get('user/:userId')
  @ApiOperation({
    summary: 'Lista todos os endereços de um usuário específico',
  })
  @ApiParam({
    name: 'userId',
    description: 'ID do usuário (UUID)',
    type: 'string',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de endereços do usuário retornada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  findAllOfAUser(@Param('userId') userId: string) {
    return this.addressService.findAllOfAUser(userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza um endereço pelo ID' })
  @ApiParam({
    name: 'id',
    description: 'ID do endereço (UUID)',
    type: 'string',
  })
  @ApiResponse({ status: 200, description: 'Endereço atualizado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Endereço não encontrado.' })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos para atualização do endereço.',
  })
  update(@Param('id') id: string, @Body() updateAddressDto: UpdateAddressDto) {
    return this.addressService.update(id, updateAddressDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove um endereço pelo ID' })
  @ApiParam({
    name: 'id',
    description: 'ID do endereço (UUID)',
    type: 'string',
  })
  @ApiResponse({ status: 200, description: 'Endereço removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Endereço não encontrado.' })
  remove(@Param('id') id: string) {
    return this.addressService.remove(id);
  }
}
