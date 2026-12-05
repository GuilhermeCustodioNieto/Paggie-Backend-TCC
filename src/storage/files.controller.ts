import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Res,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../config/security/public.decorator';
import { MemoryStorage } from './memory.storage';
import { OBJECT_STORAGE, type ObjectStorage } from './storage';

/**
 * Serve as imagens quando não há bucket (desenvolvimento/testes, storage em
 * memória). Com S3/R2, as URLs apontam direto para o bucket/CDN e esta rota
 * responde 404.
 */
@ApiExcludeController()
@Controller('files')
export class FilesController {
  constructor(
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  @Public()
  @SkipThrottle()
  @Get('images/:kind/:name')
  serve(
    @Param('kind') kind: string,
    @Param('name') name: string,
    @Res() res: Response,
  ): void {
    const object =
      this.storage instanceof MemoryStorage
        ? this.storage.objects.get(`images/${kind}/${name}`)
        : undefined;
    if (!object) throw new NotFoundException('Arquivo não encontrado');
    res
      .type(object.contentType)
      .setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(object.body);
  }
}
