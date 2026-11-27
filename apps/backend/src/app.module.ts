import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { PersonasModule } from './personas/personas.module';
import { DeclaracionesModule } from './declaraciones/declaraciones.module';
import { RevisionesModule } from './revisiones/revisiones.module';
import { SincronizacionModule } from './sincronizacion/sincronizacion.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    HealthModule,
    PersonasModule,
    DeclaracionesModule,
    RevisionesModule,
    SincronizacionModule,
  ],
})
export class AppModule {}
