import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { SharePointEstado } from '@conflictos/shared';
import { Public } from '../auth/public.decorator';
import { SharepointService } from './sharepoint.service';

@Controller('sharepoint')
export class SharepointController {
  constructor(private readonly service: SharepointService) {}

  @Get('estado')
  estado(): Promise<SharePointEstado> {
    return this.service.estado();
  }

  @Get('consentir')
  consentir(): { url: string } {
    return this.service.consentir();
  }

  @Public()
  @Get('callback')
  callback(
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() respuesta: Response,
  ): void {
    respuesta.redirect(this.service.callback(state, error));
  }
}
