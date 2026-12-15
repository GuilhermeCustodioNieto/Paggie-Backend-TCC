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
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ReviewService } from './review.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';

import { CurrentUser } from 'src/config/security/current-user.decorator';
import type { AuthUser } from 'src/config/security/auth-user';
import { OwnershipService } from 'src/config/security/ownership.service';
@ApiTags('Avaliações')
@ApiBearerAuth('access-token')
@Controller('reviews')
export class ReviewController {
  constructor(
    private readonly reviewService: ReviewService,
    private readonly ownership: OwnershipService,
  ) {}

  @Post()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Cria uma nova avaliação' })
  @ApiResponse({ status: 201, description: 'Avaliação criada com sucesso.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos para criação.' })
  create(
    @CurrentUser('sub') userId: string,
    @Body() createReviewDto: CreateReviewDto,
  ) {
    return this.reviewService.create(userId, createReviewDto);
  }

  @Get()
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Lista todas as avaliações' })
  @ApiResponse({
    status: 200,
    description: 'Lista de avaliações retornada com sucesso.',
  })
  findAll(@Query() query: PaginationQueryDto) {
    return this.reviewService.findAll(query);
  }

  @Get(':id')
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Busca uma avaliação pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({
    status: 200,
    description: 'Avaliação encontrada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviewService.findOne(id);
  }

  @Patch(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Atualiza os dados de uma avaliação' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({
    status: 200,
    description: 'Avaliação atualizada com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateReviewDto: UpdateReviewDto,
  ) {
    await this.ownership.assert(user, 'review', id);
    return this.reviewService.update(id, updateReviewDto);
  }

  @Delete(':id')
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({ summary: 'Remove uma avaliação pelo ID' })
  @ApiParam({ name: 'id', description: 'ID da avaliação', type: String })
  @ApiResponse({
    status: 200,
    description: 'Avaliação removida com sucesso.',
  })
  @ApiResponse({ status: 404, description: 'Avaliação não encontrada.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.ownership.assert(user, 'review', id);
    return this.reviewService.remove(id);
  }
}
