import { PaginationQueryDto } from 'src/common/pagination';
import { SensitiveRateLimit } from 'src/config/security/rate-limit';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseFilters,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { AdminService } from './admin.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';
import { LoginAdminDto } from './dto/login-admin.dto';
import { ForgotPasswordAdminDto } from './dto/forgot-password-admin.dto';
import { UpdatePasswordDto } from '../user/dto/update-password.dto';
import { Roles } from 'src/config/security/roles.decorator';

@Controller('admin')
@ApiTags('Administradores')
@ApiBearerAuth('access-token')
@UseFilters(new HttpExceptionFilter())
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('login')
  @SensitiveRateLimit()
  @Public()
  @ApiOperation({
    summary: 'Login de administrador',
    description:
      'Realiza o login de um administrador utilizando e-mail e senha.',
  })
  @ApiBody({ type: LoginAdminDto })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso.' })
  @ApiResponse({ status: 401, description: 'Credenciais inválidas.' })
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginAdminDto) {
    return this.adminService.logIn(dto.email, dto.password);
  }

  @Post('forgot-password')
  @SensitiveRateLimit()
  @Public()
  @ApiOperation({
    summary: 'Esqueci minha senha',
    description: 'Envia um e-mail para redefinição de senha do administrador.',
  })
  @ApiBody({ type: ForgotPasswordAdminDto })
  @ApiResponse({
    status: 200,
    description: 'E-mail de redefinição enviado com sucesso.',
  })
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordAdminDto) {
    return this.adminService.forgotPassword(dto.email);
  }

  @Patch(':id/reset-password')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Trocar a própria senha',
    description: 'Exige a senha atual. Só o próprio administrador [S04].',
  })
  @ApiParam({ name: 'id', description: 'ID do administrador', type: String })
  @ApiBody({ type: UpdatePasswordDto })
  @ApiResponse({ status: 200, description: 'Senha redefinida com sucesso.' })
  @ApiResponse({ status: 401, description: 'Senha atual incorreta.' })
  async resetPassword(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePasswordDto,
  ) {
    return this.adminService.updatePassword(user, id, dto);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Criar administrador (apenas ADMIN) [S03]',
    description: 'Cria um novo administrador no sistema.',
  })
  @ApiBody({ type: CreateAdminDto })
  @ApiResponse({
    status: 201,
    description: 'Administrador criado com sucesso.',
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  async create(@Body() dto: CreateAdminDto) {
    return this.adminService.create(dto);
  }

  @Get()
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Listar administradores',
    description: 'Retorna todos os administradores cadastrados.',
  })
  @ApiResponse({ status: 200, description: 'Lista retornada com sucesso.' })
  @ApiResponse({ status: 403, description: 'Acesso negado.' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.adminService.findAll(query);
  }

  @Get('/dashboard-data')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Listar contagem de dados do sistema',
    description:
      'Retorna os dados ´quantidade de usuários, negócios, templates e vendedores.',
  })
  @ApiResponse({ status: 200, description: 'Lista retornada com sucesso.' })
  @ApiResponse({ status: 403, description: 'Acesso negado.' })
  async countItems() {
    return this.adminService.countData();
  }

  @Get(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Buscar administrador por ID',
    description: 'Retorna os dados de um administrador específico.',
  })
  @ApiParam({ name: 'id', description: 'ID do administrador', type: String })
  @ApiResponse({ status: 200, description: 'Administrador encontrado.' })
  @ApiResponse({ status: 404, description: 'Administrador não encontrado.' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Atualizar administrador',
    description: 'Atualiza as informações de um administrador existente.',
  })
  @ApiParam({ name: 'id', description: 'ID do administrador', type: String })
  @ApiBody({ type: UpdateAdminDto })
  @ApiResponse({
    status: 200,
    description: 'Administrador atualizado com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Administrador não encontrado.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminDto,
  ) {
    return this.adminService.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Remover administrador',
    description: 'Remove um administrador do sistema com base no ID.',
  })
  @ApiParam({ name: 'id', description: 'ID do administrador', type: String })
  @ApiResponse({
    status: 200,
    description: 'Administrador removido com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Administrador não encontrado.' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.remove(id);
  }
}
