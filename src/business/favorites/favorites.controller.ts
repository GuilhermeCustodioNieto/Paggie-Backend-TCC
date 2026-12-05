import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../config/security/current-user.decorator';
import { PaginationQueryDto } from '../../common/pagination';
import { FavoritesService } from './favorites.service';

@ApiTags('Favoritos')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'Minhas lojas favoritas (paginado)' })
  list(@CurrentUser('sub') userId: string, @Query() query: PaginationQueryDto) {
    return this.favorites.list(userId, query);
  }

  @Get('ids')
  @ApiOperation({ summary: 'IDs das lojas favoritas' })
  ids(@CurrentUser('sub') userId: string) {
    return this.favorites.ids(userId);
  }

  @Put(':businessId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Favorita uma loja (idempotente)' })
  add(
    @CurrentUser('sub') userId: string,
    @Param('businessId', ParseUUIDPipe) businessId: string,
  ) {
    return this.favorites.add(userId, businessId);
  }

  @Delete(':businessId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Desfavorita uma loja' })
  remove(
    @CurrentUser('sub') userId: string,
    @Param('businessId', ParseUUIDPipe) businessId: string,
  ) {
    return this.favorites.remove(userId, businessId);
  }
}
