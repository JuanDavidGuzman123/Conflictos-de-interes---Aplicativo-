import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HojaOrigen } from '@conflictos/shared';
import type {
  CoincidenciaPersona,
  FiltroEstadoPersona,
  OrdenPersonas,
} from '@conflictos/shared';

type PersonaOrdenable = {
  nombreCanonical: string | null;
  cedulaNormalizada: string | null;
  updatedAt: Date;
};

function compararPersonas(
  a: PersonaOrdenable,
  b: PersonaOrdenable,
  orden: OrdenPersonas,
): number {
  if (orden === 'NOMBRE') {
    return (a.nombreCanonical ?? '~').localeCompare(b.nombreCanonical ?? '~', 'es');
  }
  if (orden === 'CEDULA') {
    return (a.cedulaNormalizada ?? '~').localeCompare(b.cedulaNormalizada ?? '~', 'es');
  }
  return b.updatedAt.getTime() - a.updatedAt.getTime();
}

@Injectable()
export class PersonasService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    skip = 0,
    take = 50,
    q?: string,
    categoria?: HojaOrigen,
    estado?: FiltroEstadoPersona,
    orden: OrdenPersonas = 'RELEVANCIA',
  ) {
    const limite = Math.min(Math.max(take, 1), 100);
    const where: { categoriaOrigen?: { has: HojaOrigen }; vistoEnUltimaSync?: boolean } = {};
    if (categoria) where.categoriaOrigen = { has: categoria };
    if (estado) where.vistoEnUltimaSync = estado === 'VIGENTE';

    if (!q?.trim()) {
      const ordenEfectivo = orden === 'RELEVANCIA' ? 'RECIENTE' : orden;
      return this.prisma.persona.findMany({
        skip,
        take: limite,
        where,
        orderBy: this.ordenPrisma(ordenEfectivo),
      });
    }

    const termino = q.trim();
    const { ids, coincidencias } = await this.buscarIds(termino, limite, categoria, estado);
    const idsOrdenados = await this.ordenarIds(ids, orden);
    const paginaIds = idsOrdenados.slice(skip, skip + limite);
    const personas = await this.prisma.persona.findMany({
      where: { id: { in: paginaIds } },
      take: limite,
    });
    const posiciones = new Map(idsOrdenados.map((id, indice) => [id, indice]));

    return personas
      .sort(
        (a, b) =>
          (posiciones.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (posiciones.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      )
      .map((persona) => ({ ...persona, coincidencia: coincidencias.get(persona.id) }));
  }

  private ordenPrisma(orden: OrdenPersonas) {
    if (orden === 'NOMBRE') return { nombreCanonical: 'asc' as const };
    if (orden === 'CEDULA') return { cedulaNormalizada: 'asc' as const };
    return { updatedAt: 'desc' as const };
  }

  private async ordenarIds(ids: string[], orden: OrdenPersonas): Promise<string[]> {
    if (orden === 'RELEVANCIA') return ids;
    const personas = await this.prisma.persona.findMany({
      where: { id: { in: ids } },
      select: { id: true, nombreCanonical: true, cedulaNormalizada: true, updatedAt: true },
    });
    return personas.sort((a, b) => compararPersonas(a, b, orden)).map((persona) => persona.id);
  }

  private async buscarIds(
    termino: string,
    limite: number,
    categoria?: HojaOrigen,
    estado?: FiltroEstadoPersona,
  ): Promise<{ ids: string[]; coincidencias: Map<string, CoincidenciaPersona> }> {
    const ids: string[] = [];
    const coincidencias = new Map<string, CoincidenciaPersona>();
    const busqueda = categoria ? Math.min(limite * 5, 500) : limite;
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
        take: busqueda,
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
        take: busqueda,
      });
      codigos.forEach((declaracion) => agregar(declaracion.personaId, 'CODIGO'));
    }

    const nombresExactos = await this.prisma.persona.findMany({
      where: { OR: [{ nombreCanonical: { equals: termino } }, { nombres: { has: termino } }] },
      select: { id: true },
      take: busqueda,
    });
    nombresExactos.forEach((persona) => agregar(persona.id, 'NOMBRE'));

    if (ids.length < busqueda) {
      const nombresParciales = await this.prisma.persona.findMany({
        where: {
          OR: [
            { nombreCanonical: { contains: termino, mode: 'insensitive' } },
            { nombres: { has: termino } },
          ],
        },
        select: { id: true },
        take: busqueda,
      });
      nombresParciales.forEach((persona) => agregar(persona.id, 'NOMBRE'));
    }

    if (ids.length < busqueda) {
      const declaracionesPorNombre = await this.prisma.declaracion.findMany({
        where: {
          OR: [
            { nombreDeclarante: { contains: termino, mode: 'insensitive' } },
            { nombreDeclarado: { contains: termino, mode: 'insensitive' } },
          ],
        },
        select: { personaId: true },
        take: busqueda,
      });
      declaracionesPorNombre.forEach((declaracion) => agregar(declaracion.personaId, 'NOMBRE'));
    }

    if (ids.length < busqueda && pareceCodigo) {
      const codigosParciales = await this.prisma.declaracion.findMany({
        where: {
          OR: [
            { codigo: { contains: termino, mode: 'insensitive' } },
            { numeroCarpeta: { contains: termino, mode: 'insensitive' } },
          ],
        },
        select: { personaId: true },
        take: busqueda,
      });
      codigosParciales.forEach((declaracion) => agregar(declaracion.personaId, 'CODIGO'));
    }

    if (ids.length < busqueda && digitos.length >= 4) {
      const cedulasParciales = await this.prisma.persona.findMany({
        where: {
          OR: [
            { cedulaNormalizada: { contains: digitos } },
            { cedulaCruda: { contains: termino, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
        take: busqueda,
      });
      cedulasParciales.forEach((persona) => agregar(persona.id, 'FUZZY'));
    }

    let filtrados = ids;
    if (categoria || estado) {
      const permitidos = await this.prisma.persona.findMany({
        where: {
          id: { in: ids },
          ...(categoria ? { categoriaOrigen: { has: categoria } } : {}),
          ...(estado ? { vistoEnUltimaSync: estado === 'VIGENTE' } : {}),
        },
        select: { id: true },
      });
      const idsPermitidos = new Set(permitidos.map((persona) => persona.id));
      filtrados = ids.filter((id) => idsPermitidos.has(id));
    }

    return { ids: filtrados.slice(0, busqueda), coincidencias };
  }

  async findOne(id: string) {
    return this.prisma.persona.findUnique({
      where: { id },
      include: {
        declaraciones: { orderBy: { fechaDeclaracion: 'desc' }, take: 100 },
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
