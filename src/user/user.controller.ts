import { SensitiveRateLimit } from 'src/config/security/rate-limit';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  ParseEnumPipe,
  ForbiddenException,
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
import { Public } from 'src/config/security/public.decorator';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from 'src/config/security/roles.decorator';
import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
import { AuthService } from 'src/auth/auth.service';
import { Status } from './entities/status';
import { EmailQueryDto } from './dto/email-query.dto';
import {
  EmailFilterQueryDto,
  NameFilterQueryDto,
} from './dto/filter-query.dto';
import { ListUsersQueryDto, SignupsQueryDto } from './dto/list-users.dto';
import { imageUploadOptions } from 'src/config/security/upload.options';

enum AccessLevelName {
  COMMON = 'COMMON',
  ADMIN = 'ADMIN',
  SELLER = 'SELLER',
}

@ApiTags('Usuários')
@ApiBearerAuth('access-token')
@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly auth: AuthService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post('signup')
  @SensitiveRateLimit()
  @Public()
  @ApiOperation({ summary: 'Cadastra um novo usuário (e-mail já validado)' })
  @ApiResponse({ status: 201, description: 'Usuário cadastrado com sucesso.' })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos ou e-mail não validado.',
  })
  async signup(@Body() createUserDto: CreateUserDto) {
    return await this.userService.signUp(createUserDto);
  }

  @Get('email-available')
  @SensitiveRateLimit()
  @Public()
  @ApiOperation({ summary: 'Informa se o e-mail ainda pode ser cadastrado' })
  @ApiQuery({ name: 'email', required: true })
  emailAvailable(@Query() query: EmailQueryDto) {
    return this.userService.isEmailAvailable(query.email);
  }

  @Post('login')
  @SensitiveRateLimit()
  @Public()
  @ApiOperation({ summary: 'Login de usuário' })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso.' })
  @ApiResponse({ status: 401, description: 'Credenciais inválidas.' })
  @HttpCode(HttpStatus.OK)
  async logIn(@Body() loginDto: LoginDto) {
    return await this.auth.login(loginDto.email, loginDto.password);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Cria um usuário (painel administrativo)' })
  @ApiResponse({ status: 201, description: 'Usuário criado com sucesso.' })
  create(@Body() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }

  @Get()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Lista todos os usuários' })
  findAll(@Query() query: ListUsersQueryDto) {
    return this.userService.findAll(query);
  }

  @Get('dashboard')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Lista usuários não inativos (dashboard), paginada e filtrada',
  })
  findAllForDashboard(@Query() query: ListUsersQueryDto) {
    return this.userService.findAllForDashboard(query);
  }

  @Get('stats/summary')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Contadores do painel de usuários (sem inativos)' })
  summary() {
    return this.userService.summary();
  }

  @Get('stats/signups')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Cadastros por dia nos últimos `days` dias' })
  signups(@Query() query: SignupsQueryDto) {
    return this.userService.signupsPerDay(query.days);
  }

  @Get('me')
  @ApiOperation({ summary: 'Dados do usuário autenticado' })
  me(@CurrentUser() user: AuthUser) {
    return this.userService.findOne(user.sub);
  }

  @Get('filter/name')
  @Roles('ADMIN')
  async filterByName(@Query() query: NameFilterQueryDto) {
    return this.userService.filterUserByName(query.name);
  }

  @Get('filter/email')
  @Roles('ADMIN')
  async filterByEmail(@Query() query: EmailFilterQueryDto) {
    return this.userService.filterUserByEmail(query.email);
  }

  @Get('filter/status')
  @Roles('ADMIN')
  @ApiQuery({ name: 'status', required: true, enum: Status })
  async filterByStatus(
    @Query('status', new ParseEnumPipe(Status)) status: Status,
  ) {
    return this.userService.filterUserByStatus(status);
  }

  @Get('filter/access-level')
  @Roles('ADMIN')
  @ApiQuery({ name: 'level', required: true, enum: AccessLevelName })
  async filterByAccessLevel(
    @Query('level', new ParseEnumPipe(AccessLevelName)) level: AccessLevelName,
  ) {
    return this.userService.filterUserByAccessLevel(level);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um usuário pelo ID (o próprio ou ADMIN)' })
  @ApiParam({ name: 'id', type: String })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    this.ownership.assertSelf(user, id);
    return this.userService.findOne(id);
  }

  @Patch(':id/status/:status')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Atualiza o status do usuário' })
  @ApiParam({ name: 'status', enum: Status })
  async updateUserStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('status', new ParseEnumPipe(Status)) status: Status,
  ) {
    return this.userService.updateStatus(id, status);
  }

  @Patch(':id/reset-password')
  @ApiOperation({ summary: 'Troca a própria senha (exige a senha atual)' })
  @ApiResponse({ status: 200, description: 'Senha atualizada com sucesso.' })
  @ApiResponse({ status: 401, description: 'Senha atual incorreta.' })
  async updatePassword(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePasswordDto,
  ) {
    if (user.sub !== id) {
      throw new ForbiddenException('Só é possível trocar a própria senha');
    }
    this.userService.assertPasswordConfirmation(dto);
    return this.auth.changePassword(id, dto.password, dto.newPassword);
  }

  @Patch('upload-profile-photo/:id')
  @UseInterceptors(FileInterceptor('profile-photo', imageUploadOptions()))
  @ApiOperation({ summary: 'Faz upload da imagem de usuário' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { 'profile-photo': { type: 'string', format: 'binary' } },
      required: ['profile-photo'],
    },
  })
  async uploadCover(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    this.ownership.assertSelf(user, id);
    return await this.userService.uploadImage(id, file);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Atualiza os dados de um usuário (o próprio ou ADMIN)',
  })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    this.ownership.assertSelf(user, id);
    return this.userService.update(id, updateUserDto);
  }

  @Patch(':id/access-level/:level')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Atualiza o nível de acesso de um usuário' })
  @ApiParam({ name: 'level', enum: AccessLevelName })
  async setAccessLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('level', new ParseEnumPipe(AccessLevelName)) level: AccessLevelName,
  ) {
    return this.userService.setAccessLevel(id, level);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove um usuário (o próprio ou ADMIN)' })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    this.ownership.assertSelf(user, id);
    return this.userService.remove(id);
  }
}
