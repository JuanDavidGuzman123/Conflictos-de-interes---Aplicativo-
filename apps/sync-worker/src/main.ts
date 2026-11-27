import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SyncModule } from './sync.module';
import { SyncService } from './sync.service';

async function bootstrap(): Promise<void> {
  const context = await NestFactory.createApplicationContext(SyncModule);
  const service = context.get(SyncService);
  const interval = Number(process.env.SYNC_INTERVAL_MS ?? 60000);

  await service.run();
  setInterval(() => {
    void service.run().catch((error: unknown) => {
      const mensaje = error instanceof Error ? error.message : String(error);
      console.error(`Error en ciclo de sincronización: ${mensaje}`);
    });
  }, interval);
}

void bootstrap();
