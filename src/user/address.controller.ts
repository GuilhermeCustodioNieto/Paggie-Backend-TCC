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

import { CurrentUser } from 'src/config/security/current-user.decorator';
import { isAdmin, type AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
import { Roles } from 'src/config/security/roles.decorator';
@ApiTags('Endereços')
@ApiBearerAuth('access-token')
@Controller('addresses')
export class AddressController {
  constructor(
    private readonly addressService: AddressService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Cria um novo endereço' })
  @ApiResponse({ status: 201, description: 'Endereço criado com sucesso.' })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos para criação do endereço.',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() createAddressDto: CreateAddressDto,
  ) {
    const userId =
      isAdmin(user) && createAddressDto.userId
        ? createAddressDto.userId
        : user.sub;
    return this.addressService.create({ ...createAddressDto, userId });
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os endereços' })
  @ApiResponse({
    status: 200,
    description: 'Lista de endereços retornada com sucesso.',
  })
  @Roles('ADMIN')
  findAll(@Query() query: PaginationQueryDto) {
    return this.addressService.findAll(query);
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
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'address', id);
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
  findAllOfAUser(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    this.ownership.assertSelf(user, userId);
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
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAddressDto: UpdateAddressDto,
  ) {
    await this.ownership.assert(user, 'address', id);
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
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'address', id);
    return this.addressService.remove(id);
  }
}
