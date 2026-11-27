import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HojaOrigen } from '@conflictos/shared';
import type { CoincidenciaPersona } from '@conflictos/shared';

@Injectable()
export class PersonasService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(skip = 0, take = 50, q?: string) {
    const limite = Math.min(Math.max(take, 1), 100);
    if (!q?.trim()) {
      return this.prisma.persona.findMany({
        skip,
        take: limite,
        orderBy: { updatedAt: 'desc' },
      });
    }

    const termino = q.trim();
    const { ids, coincidencias } = await this.buscarIds(termino, limite);
    const paginaIds = ids.slice(skip, skip + limite);
    const personas = await this.prisma.persona.findMany({
      where: { id: { in: paginaIds } },
      take: limite,
    });
    const posiciones = new Map(ids.map((id, indice) => [id, indice]));

    return personas
      .sort(
        (a, b) =>
          (posiciones.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (posiciones.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      )
      .map((persona) => ({ ...persona, coincidencia: coincidencias.get(persona.id) }));
  }

  private async buscarIds(
    termino: string,
    limite: number,
  ): Promise<{ ids: string[]; coincidencias: Map<string, CoincidenciaPersona> }> {
    const ids: string[] = [];
    const coincidencias = new Map<string, CoincidenciaPersona>();
    const agregar = (id: string | null | undefined, tipo: CoincidenciaPersona) => {
      if (!id || coincidencias.has(id)) return;
      coincidencias.set(id, tipo);
      ids.push(id);
    };

    const soloDigitos = /^\d+$/.test(termino);
    const digitos = termino.replace(/\D/g, '');
    const pareceCodigo = /[A-Za-z]/.test(termino) && /\d/.test(termino);

    if (soloDigitos) {
      const exactas = await this.prisma.persona.findMany({
        where: { cedulaNormalizada: termino },
        select: { id: true },
        take: limite,
      });
      exactas.forEach((persona) => agregar(persona.id, 'CEDULA'));
    }

    if (pareceCodigo) {
      const codigos = await this.prisma.declaracion.findMany({
        where: {
          OR: [
            { codigo: { equals: termino } },
            { numeroCarpeta: { equals: termino } },
          ],
        },
        select: { personaId: true },
        take: limite,
      });
      codigos.forEach((declaracion) => agregar(declaracion.personaId, 'CODIGO'));
    }

    const nombresExactos = await this.prisma.persona.findMany({
      where: { OR: [{ nombreCanonical: { equals: termino } }, { nombres: { has: termino } }] },
      select: { id: true },
      take: limite,
    });
    nombresExactos.forEach((persona) => agregar(persona.id, 'NOMBRE'));

    if (ids.length < limite) {
      const nombresParciales = await this.prisma.persona.findMany({
        where: {
          OR: [
            { nombreCanonical: { contains: termino, mode: 'insensitive' } },
            { nombres: { has: termino } },
          ],
        },
        select: { id: true },
        take: limite,
      });
      nombresParciales.forEach((persona) => agregar(persona.id, 'NOMBRE'));
    }

    if (ids.length < limite) {
      const declaracionesPorNombre = await this.prisma.declaracion.findMany({
        where: {
          OR: [
            { nombreDeclarante: { contains: termino, mode: 'insensitive' } },
            { nombreDeclarado: { contains: termino, mode: 'insensitive' } },
          ],
        },
        select: { personaId: true },
        take: limite,
      });
      declaracionesPorNombre.forEach((declaracion) => agregar(declaracion.personaId, 'NOMBRE'));
    }

    if (ids.length < limite && pareceCodigo) {
      const codigosParciales = await this.prisma.declaracion.findMany({
        where: {
          OR: [
            { codigo: { contains: termino, mode: 'insensitive' } },
            { numeroCarpeta: { contains: termino, mode: 'insensitive' } },
          ],
        },
        select: { personaId: true },
        take: limite,
      });
      codigosParciales.forEach((declaracion) => agregar(declaracion.personaId, 'CODIGO'));
    }

    if (ids.length < limite && digitos.length >= 4) {
      const cedulasParciales = await this.prisma.persona.findMany({
        where: {
          OR: [
            { cedulaNormalizada: { contains: digitos } },
            { cedulaCruda: { contains: termino, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
        take: limite,
      });
      cedulasParciales.forEach((persona) => agregar(persona.id, 'FUZZY'));
    }

    return { ids: ids.slice(0, limite), coincidencias };
  }

  async findOne(id: string) {
    return this.prisma.persona.findUnique({
      where: { id },
      include: {
        declaraciones: { orderBy: { fechaDeclaracion: 'desc' }, take: 100 },
        revisiones: { where: { estado: 'PENDIENTE' }, take: 50 },
      },
    });
  }

  async findByCedula(cedula: string) {
    return this.prisma.persona.findFirst({ where: { cedulaNormalizada: cedula } });
  }

  async categorias(id: string): Promise<HojaOrigen[]> {
    const persona = await this.prisma.persona.findUnique({ where: { id } });
    return (persona?.categoriaOrigen ?? []) as HojaOrigen[];
  }
}
