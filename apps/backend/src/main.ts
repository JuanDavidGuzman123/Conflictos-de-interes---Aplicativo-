import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';

(BigInt.prototype as unknown as { toJSON(this: bigint): string }).toJSON = function (this: bigint) {
  return this.toString();
};

async function bootstrap(): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  const app = await NestFactory.create(AppModule);
  if (process.env.HTTPS_ONLY === 'true') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.HSTS_ENABLED === 'true') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const esSeguro = req.secure || req.get('x-forwarded-proto') === 'https';
    if (process.env.HTTPS_ONLY === 'true' && !esSeguro) {
      const base =
        process.env.PUBLIC_ORIGIN || `https://${req.get('host') ?? `localhost:${port}`}`;
      res.redirect(308, `${base.replace(/\/$/, '')}${req.originalUrl}`);
      return;
    }

    next();
  });

  app.enableCors({ origin: true, credentials: true });
  await app.listen(port);
}

void bootstrap();
