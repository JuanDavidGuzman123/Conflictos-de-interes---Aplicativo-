import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { HojaOrigen, EstadoDeclaracion } from '@conflictos/shared';

@Injectable()
export class DeclaracionesService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    skip = 0,
    take = 50,
    personaId?: string,
    hojaOrigen?: HojaOrigen,
    estado?: EstadoDeclaracion,
  ) {
    const where: Prisma.DeclaracionWhereInput = {};
    if (personaId) where.personaId = personaId;
    if (hojaOrigen) where.hojaOrigen = hojaOrigen;
    if (estado) where.estadoDeclaracion = estado;

    return this.prisma.declaracion.findMany({
      where,
      skip,
      take,
      orderBy: [{ fechaDeclaracion: 'desc' }, { filaOrigen: 'asc' }],
    });
  }

  async versiones(id: string) {
    const declaration = await this.prisma.declaracion.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!declaration) throw new NotFoundException('Declaración no encontrada');
    return this.prisma.versionDeclaracion.findMany({
      where: { declaracionId: id },
      orderBy: { numeroVersion: 'desc' },
    });
  }

  async findOne(id: string) {
    const declaration = await this.prisma.declaracion.findUnique({
      where: { id },
      include: { versiones: { orderBy: { numeroVersion: 'desc' } } },
    });
    if (!declaration) throw new NotFoundException('Declaración no encontrada');
    return declaration;
  }


  async historial(personaId: string) {
    const declaraciones = await this.prisma.declaracion.findMany({
      where: { personaId },
      orderBy: { fechaDeclaracion: 'asc' },
      select: {
        id: true,
        fechaDeclaracion: true,
        nombreDeclarante: true,
        cedulaDeclarante: true,
        cargoDeclarante: true,
        nombreDeclarado: true,
        tipoConflicto: true,
        cargoDeclarado: true,
        proceso: true,
        subproceso: true,
        municipio: true,
        hojaOrigen: true,
        estadoDeclaracion: true,
      },
    });

    return declaraciones.map(
      (
        item: {
          id: string;
          fechaDeclaracion: Date | null;
          nombreDeclarante: string | null;
          cedulaDeclarante: string | null;
          cargoDeclarante: string | null;
          nombreDeclarado: string | null;
          tipoConflicto: string | null;
          cargoDeclarado: string | null;
          proceso: string | null;
          subproceso: string | null;
          municipio: string | null;
          hojaOrigen: unknown;
          estadoDeclaracion: unknown;
        },
        index: number,
      ) => ({
        ...item,
        posicion: index + 1,
        esDerivado: true,
      }),
    );
  }
}
