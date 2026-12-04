import { Injectable } from '@nestjs/common';
import type { CalidadResumen } from '@conflictos/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CalidadService {
  constructor(private readonly prisma: PrismaService) {}

  async resumen(): Promise<CalidadResumen> {
    const [
      personas,
      declaraciones,
      revisionesPendientes,
      versiones,
      declaracionesIncompletas,
      declaracionesSinRelacion,
      gruposCedula,
      gruposNombre,
      cobertura,
      revisionesPorTipo,
    ] = await Promise.all([
      this.prisma.persona.count(),
      this.prisma.declaracion.count(),
      this.prisma.revision.count({ where: { estado: 'PENDIENTE' } }),
      this.prisma.versionDeclaracion.count(),
      this.prisma.declaracion.count({
        where: {
          OR: [
            { nombreDeclarante: null },
            { cedulaDeclarante: null },
            { cargoDeclarante: null },
            { fechaDeclaracion: null },
          ],
        },
      }),
      this.prisma.declaracion.count({
        where: {
          OR: [
            { relacionoConflicto: null },
            {
              AND: [
                { relacionoConflicto: 'SI' },
                { OR: [{ nombreDeclarado: null }, { tipoConflicto: null }] },
              ],
            },
          ],
        },
      }),
      this.prisma.persona.groupBy({
        by: ['cedulaNormalizada'],
        where: { cedulaNormalizada: { not: null } },
        _count: { _all: true },
        having: { cedulaNormalizada: { _count: { gt: 1 } } },
      }),
      this.prisma.persona.groupBy({
        by: ['nombreCanonical'],
        where: { nombreCanonical: { not: null } },
        _count: { _all: true },
        having: { nombreCanonical: { _count: { gt: 1 } } },
      }),
      this.prisma.declaracion.groupBy({
        by: ['hojaOrigen'],
        _count: { _all: true },
      }),
      this.prisma.revision.groupBy({
        by: ['tipoRevision'],
        where: { estado: 'PENDIENTE' },
        _count: { _all: true },
      }),
    ]);

    const duplicadosCedula = gruposCedula
      .filter((grupo) => grupo.cedulaNormalizada !== null)
      .map((grupo) => ({ cedula: grupo.cedulaNormalizada as string, total: grupo._count._all }))
      .sort((a, b) => b.total - a.total);

    const duplicadosNombre = gruposNombre
      .filter((grupo) => grupo.nombreCanonical !== null)
      .map((grupo) => ({ nombre: grupo.nombreCanonical as string, total: grupo._count._all }))
      .sort((a, b) => b.total - a.total);

    return {
      generadoEn: new Date().toISOString(),
      totales: {
        personas,
        declaraciones,
        revisionesPendientes,
        versiones,
      },
      alertas: {
        cedulasDuplicadas: duplicadosCedula.length,
        nombresDuplicados: duplicadosNombre.length,
        declaracionesIncompletas,
        declaracionesSinRelacion,
      },
      duplicadosCedula,
      duplicadosNombre,
      coberturaPorHoja: cobertura
        .map((grupo) => ({ hoja: grupo.hojaOrigen, total: grupo._count._all }))
        .sort((a, b) => b.total - a.total),
      revisionesPorTipo: revisionesPorTipo
        .map((grupo) => ({ tipo: grupo.tipoRevision, total: grupo._count._all }))
        .sort((a, b) => b.total - a.total),
    };
  }
}
