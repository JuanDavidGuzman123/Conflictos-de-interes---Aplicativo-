import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SyncModule } from './sync.module';
import { SyncService } from './sync.service';

async function ejecutar(): Promise<void> {
  const contexto = await NestFactory.createApplicationContext(SyncModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    await contexto.get(SyncService).run();
  } finally {
    await contexto.close();
  }
}

void ejecutar().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
