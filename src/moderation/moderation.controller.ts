import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../config/security/roles.decorator';
import { CurrentUser } from '../config/security/current-user.decorator';
import { ModerationService } from './moderation.service';
import {
  REPORT_KINDS,
  ReportQueueQueryDto,
  ResolveReportDto,
  SetStatusDto,
} from './dto/moderation.dto';
import type { ReportKind } from './dto/moderation.dto';

@ApiTags('Moderação')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/moderation')
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('reports')
  @ApiOperation({ summary: 'Fila de denúncias (mais antigas primeiro)' })
  queue(@Query() query: ReportQueueQueryDto) {
    return this.moderation.queue(query);
  }

  @Get('reports/open-counts')
  @ApiOperation({ summary: 'Denúncias abertas por fila' })
  openCounts() {
    return this.moderation.openCounts();
  }

  @Post('reports/:kind/:id/resolve')
  @ApiParam({ name: 'kind', enum: REPORT_KINDS })
  @ApiOperation({
    summary: 'Resolve ou descarta uma denúncia; pode bloquear a loja',
  })
  resolve(
    @Param(
      'kind',
      new ParseEnumPipe({ business: 'business', product: 'product' }),
    )
    kind: ReportKind,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveReportDto,
  ) {
    return this.moderation.resolve(kind, id, dto);
  }

  @Patch('business/:id/status')
  @ApiOperation({ summary: 'Aprova, bloqueia ou reativa uma loja' })
  setBusinessStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetStatusDto,
  ) {
    return this.moderation.setBusinessStatus(id, dto.status);
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Bloqueia ou reativa um usuário' })
  setUserStatus(
    @CurrentUser('sub') actorId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetStatusDto,
  ) {
    return this.moderation.setUserStatus(id, dto.status, actorId);
  }
}
