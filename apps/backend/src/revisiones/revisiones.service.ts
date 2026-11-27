import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  esEstadoRevision,
  esTipoRevision,
  EstadoRevision,
  TipoRevision,
} from '@conflictos/shared';

export interface ResolverRevisionDto {
  estado: EstadoRevision;
  resolucion?: string;
  resueltoPor?: string;
}

@Injectable()
export class RevisionesService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(skip = 0, take = 50, estado?: string, tipo?: string) {
    if (estado !== undefined && !esEstadoRevision(estado)) {
      throw new BadRequestException(`Estado de revisión inválido: ${estado}`);
    }
    if (tipo !== undefined && !esTipoRevision(tipo)) {
      throw new BadRequestException(`Tipo de revisión inválido: ${tipo}`);
    }

    const where: Prisma.RevisionWhereInput = {};
    if (estado) where.estado = estado as EstadoRevision;
    if (tipo) where.tipoRevision = tipo as TipoRevision;

    return this.prisma.revision.findMany({
      where,
      skip: Math.max(0, Math.trunc(skip) || 0),
      take: Math.min(500, Math.max(1, Math.trunc(take) || 50)),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const revision = await this.prisma.revision.findUnique({ where: { id } });
    if (!revision) throw new NotFoundException(`Revisión ${id} no encontrada`);
    return revision;
  }

  async resolver(id: string, dto: ResolverRevisionDto) {
    if (!esEstadoRevision(dto?.estado)) {
      throw new BadRequestException(`Estado de revisión inválido: ${String(dto?.estado)}`);
    }

    const pendiente = dto.estado === 'PENDIENTE';
    return this.prisma.revision.update({
      where: { id },
      data: {
        estado: dto.estado,
        resolucion: pendiente ? null : dto.resolucion?.trim() || null,
        resueltoPor: pendiente ? null : dto.resueltoPor?.trim() || 'admin',
        resueltoEn: pendiente ? null : new Date(),
      },
    });
  }
}
