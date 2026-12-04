import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { PersonasModule } from './personas/personas.module';
import { DeclaracionesModule } from './declaraciones/declaraciones.module';
import { RevisionesModule } from './revisiones/revisiones.module';
import { SincronizacionModule } from './sincronizacion/sincronizacion.module';
import { ExportacionesModule } from './exportaciones/exportaciones.module';
import { CalidadModule } from './calidad/calidad.module';
import { OrganizacionModule } from './organizacion/organizacion.module';
import { SharepointModule } from './sharepoint/sharepoint.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    HealthModule,
    PersonasModule,
    DeclaracionesModule,
    RevisionesModule,
    SincronizacionModule,
    ExportacionesModule,
    CalidadModule,
    OrganizacionModule,
    SharepointModule,
  ],
})
export class AppModule {}
