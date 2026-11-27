import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { SyncService } from './sync.service';

@Module({ providers: [PrismaService, SyncService] })
export class SyncModule {}
