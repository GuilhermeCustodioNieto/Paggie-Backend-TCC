import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseFilters,
  HttpCode,
  HttpStatus,
  Query,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { LoginDto } from './dto/login.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from 'src/config/security/roles.decorator';

@ApiTags('Usuários')
@ApiBearerAuth('access-token')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post('signup')
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cadastra um novo usuário' })
  @ApiResponse({ status: 201, description: 'Usuário cadastrado com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para o cadastro.' })
  async signup(@Body() createUserDto: CreateUserDto) {
    return await this.userService.signUp(createUserDto);
  }

  @Post('login')
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Login de usuário' })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso.' })
  @ApiResponse({ status: 401, description: 'Credenciais inválidas.' })
  @HttpCode(HttpStatus.OK)
  async logIn(@Body() loginDto: LoginDto) {
    return await this.userService.logIn(loginDto.email, loginDto.password);
  }

  @Post('login-without-password')
  @ApiBearerAuth('access-token')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Login de usuário' })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso.' })
  @ApiResponse({ status: 401, description: 'Credenciais inválidas.' })
  @HttpCode(HttpStatus.OK)
  async loginWithoutPassword(@Body() loginDto: LoginDto) {
    return await this.userService.logInWithoutPassword(loginDto.email);
  }

  @Post()
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria um novo usuário' })
  @ApiResponse({ status: 201, description: 'Usuário criado com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  create(@Body() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }

  @Get()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Lista todos os usuários' })
  @ApiResponse({
    status: 200,
    description: 'Lista de usuários retornada com sucesso.',
  })
  findAll() {
    return this.userService.findAll();
  }

  @Get('dashboard')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({
    summary:
      'Lista usuários para a dashboard (accessLevel diferente de "INACTIVE")',
  })
  @ApiResponse({
    status: 200,
    description:
      'Lista de usuários (exceto nível de acesso Inativo) retornada com sucesso.',
  })
  findAllForDashboard() {
    return this.userService.findAllForDashboard();
  }

  @Get(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Busca um usuário pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do usuário', type: String })
  @ApiResponse({ status: 200, description: 'Usuário encontrado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  findOne(@Param('id') id: string) {
    return this.userService.findOne(id);
  }

  // 🔎 Filtros de busca (vindos do antigo AdminService)
  @Get('filter/name')
  @ApiOperation({ summary: 'Filtra usuários pelo nome' })
  @ApiQuery({ name: 'name', required: true, description: 'Nome do usuário' })
  @ApiResponse({ status: 200, description: 'Lista de usuários filtrada.' })
  async filterByName(@Query('name') name: string) {
    return this.userService.filterUserByName(name);
  }

  @Get('filter/email')
  @Public()
  @ApiOperation({ summary: 'Filtra usuários pelo e-mail' })
  @ApiQuery({ name: 'email', required: true, description: 'E-mail do usuário' })
  @ApiResponse({ status: 200, description: 'Lista de usuários filtrada.' })
  async filterByEmail(@Query('email') email: string) {
    return this.userService.filterUserByEmail(email);
  }

  @Get('filter/status')
  @ApiOperation({ summary: 'Filtra usuários pelo status' })
  @ApiQuery({
    name: 'status',
    required: true,
    description: 'Status do usuário (ACTIVE, INACTIVE, BLOCKED, etc.)',
  })
  @ApiResponse({ status: 200, description: 'Lista de usuários filtrada.' })
  async filterByStatus(@Query('status') status: string) {
    return this.userService.filterUserByStatus(status);
  }

  @Get('filter/access-level')
  @ApiOperation({ summary: 'Filtra usuários pelo nível de acesso' })
  @ApiQuery({
    name: 'level',
    required: true,
    enum: ['COMMON', 'ADMIN', 'SELLER'],
    description: 'Nível de acesso do usuário',
  })
  @ApiResponse({ status: 200, description: 'Lista de usuários filtrada.' })
  async filterByAccessLevel(
    @Query('level') level: 'COMMON' | 'ADMIN' | 'SELLER',
  ) {
    return this.userService.filterUserByAccessLevel(level);
  }

  @Patch(':id/status/:status')
  @ApiOperation({ summary: 'Atualiza o status do usuário' })
  @ApiParam({ name: 'id', description: 'ID do usuário', type: String })
  @ApiParam({
    name: 'status',
    description: 'Novo status do usuário',
    enum: ['ACTIVE', 'INACTIVE', 'UNDER_ANALYSIS', 'BLOCKED'],
  })
  @ApiResponse({ status: 200, description: 'Status atualizado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async updateUserStatus(
    @Param('id') id: string,
    @Param('status')
    status: 'ACTIVE' | 'INACTIVE' | 'UNDER_ANALYSIS' | 'BLOCKED',
  ) {
    return this.userService.updateStatus(id, status);
  }

  @Patch(':id/reset-password')
  @Public()
  @ApiOperation({ summary: 'Atualiza a senha do usuário' })
  @ApiResponse({ status: 200, description: 'Senha atualizada com sucesso.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async updatePassword(
    @Param('id') id: string,
    @Body() updatePasswordDto: UpdatePasswordDto,
  ) {
    return this.userService.updatePassword(id, updatePasswordDto);
  }

  @Patch(':id/recovery-password')
  @Public()
  @ApiOperation({ summary: 'Recupera a senha do usuário' })
  @ApiResponse({ status: 200, description: 'Senha atualizada com sucesso.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async recoveryPassword(
    @Param('id') id: string,
    @Body() updatePasswordDto: UpdatePasswordDto,
  ) {
    return this.userService.recoveryPassword(id, updatePasswordDto);
  }

  @Patch('upload-profile-photo/:id')
  @UseInterceptors(FileInterceptor('profile-photo'))
  @ApiOperation({ summary: 'Faz upload da imagem de usuário' })
  @ApiParam({ name: 'id', description: 'ID do usuário', type: String })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Arquivo da imagem de usuário',
    schema: {
      type: 'object',
      properties: {
        cover: { type: 'string', format: 'binary' },
      },
      required: ['cover'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Foto de perfil atualizada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async uploadCover(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return await this.userService.uploadImage(id, file);
  }

  @Patch(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Atualiza os dados de um usuário' })
  @ApiParam({ name: 'id', description: 'ID do usuário', type: String })
  @ApiResponse({ status: 200, description: 'Usuário atualizado com sucesso.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.userService.update(id, updateUserDto);
  }

  @Patch(':id/access-level/:level')
  @ApiOperation({ summary: 'Atualiza o nível de acesso de um usuário' })
  @ApiParam({ name: 'id', description: 'ID do usuário', type: String })
  @ApiParam({
    name: 'level',
    description: 'Nível de acesso',
    enum: ['COMMON', 'ADMIN', 'SELLER'],
  })
  @ApiResponse({
    status: 200,
    description: 'Nível de acesso atualizado com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  async setAccessLevel(
    @Param('id') id: string,
    @Param('level') level: 'COMMON' | 'ADMIN' | 'SELLER',
  ) {
    return this.userService.setAccessLevel(id, level);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove um usuário pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do usuário', type: String })
  @ApiResponse({ status: 200, description: 'Usuário removido com sucesso.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  remove(@Param('id') id: string) {
    return this.userService.remove(id);
  }
}
