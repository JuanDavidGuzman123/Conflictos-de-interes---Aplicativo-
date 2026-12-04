import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  ClasificarPersonaRequest,
  EstructuraGerenciaDetalle,
  EstructuraOrganizacionalResumen,
  OpcionesOrganizacion,
  PersonaOrganizacionalResumen,
  ReclasificacionResultado,
  UnidadOrganizacionalResumen,
} from '@conflictos/shared';
import { PrismaService } from '../prisma/prisma.service';
import { clasificarPersona, normalizarTextoOrganizacional } from './organizacion.clasificador';

interface UnidadBasica {
  id: string;
  codigo: string;
  nombre: string;
  tipo: 'GERENCIA' | 'AREA';
  padreId: string | null;
  orden: number;
}

interface ConteoUnidad {
  unidadId: string;
  personas: number;
  declaraciones: number;
}

interface PersonasFiltro {
  skip?: number;
  take?: number;
  q?: string;
  id?: string;
  gerencia?: string;
  unidad?: string;
  estado?: 'ASIGNADA' | 'PENDIENTE';
}

@Injectable()
export class OrganizacionService {
  constructor(private readonly prisma: PrismaService) {}

  async resumen(): Promise<EstructuraOrganizacionalResumen> {
    const [personas, declaracionesUnicas, pendientesPersonas, pendientesDeclaraciones, directos, jerarquia] =
      await Promise.all([
        this.prisma.persona.count(),
        this.contarDeclaracionesUnicas(),
        this.prisma.persona.count({
          where: {
            asignacionesOrganizacionales: {
              none: { vigente: true, unidadId: { not: null } },
            },
          },
        }),
        this.contarDeclaracionesPendientes(),
        this.contarDirectosPorUnidad(),
        this.cargarJerarquia(),
      ]);

    const mapaDirectos = new Map(directos.map((fila) => [fila.unidadId, fila]));
    const acumulado = new Map<string, { personas: number; declaraciones: number }>();

    for (const unidad of jerarquia.unidades) {
      const gerencia = jerarquia.gerenciaDe(unidad);
      if (!gerencia) continue;
      const conteo = mapaDirectos.get(unidad.id);
      if (!conteo) continue;
      const actual = acumulado.get(gerencia.id) ?? { personas: 0, declaraciones: 0 };
      actual.personas += conteo.personas;
      actual.declaraciones += conteo.declaraciones;
      acumulado.set(gerencia.id, actual);
    }

    const gerencias = jerarquia.unidades
      .filter((unidad) => unidad.tipo === 'GERENCIA')
      .sort((a, b) => a.orden - b.orden)
      .map((unidad) =>
        this.aResumen(
          unidad,
          jerarquia.porId,
          acumulado.get(unidad.id) ?? { personas: 0, declaraciones: 0 },
        ),
      );

    const declaracionesAsignadas = Math.max(0, declaracionesUnicas - pendientesDeclaraciones);
    return {
      generadoEn: new Date().toISOString(),
      totales: {
        personas,
        declaraciones: declaracionesUnicas,
        personasAsignadas: Math.max(0, personas - pendientesPersonas),
        personasPendientes: pendientesPersonas,
        declaracionesAsignadas,
        declaracionesPendientes: pendientesDeclaraciones,
        cobertura:
          declaracionesUnicas > 0
            ? Math.round((declaracionesAsignadas / declaracionesUnicas) * 1000) / 10
            : 0,
      },
      gerencias,
    };
  }

  async gerencia(codigo: string): Promise<EstructuraGerenciaDetalle> {
    const [jerarquia, directos] = await Promise.all([
      this.cargarJerarquia(),
      this.contarDirectosPorUnidad(),
    ]);
    const gerencia = jerarquia.porCodigo.get(codigo);
    if (!gerencia || gerencia.tipo !== 'GERENCIA') {
      throw new NotFoundException(`Gerencia ${codigo} no encontrada`);
    }

    const mapaDirectos = new Map(directos.map((fila) => [fila.unidadId, fila]));
    const raiz = mapaDirectos.get(gerencia.id) ?? { personas: 0, declaraciones: 0 };
    const areas = jerarquia.unidades
      .filter((unidad) => unidad.padreId === gerencia.id)
      .sort((a, b) => a.orden - b.orden)
      .map((unidad) =>
        this.aResumen(
          unidad,
          jerarquia.porId,
          mapaDirectos.get(unidad.id) ?? { personas: 0, declaraciones: 0 },
        ),
      );

    const acumulado = areas.reduce(
      (total, area) => ({
        personas: total.personas + area.personas,
        declaraciones: total.declaraciones + area.declaraciones,
      }),
      { personas: raiz.personas, declaraciones: raiz.declaraciones },
    );

    return {
      gerencia: this.aResumen(gerencia, jerarquia.porId, acumulado),
      areas,
    };
  }

  async opciones(): Promise<OpcionesOrganizacion> {
    const jerarquia = await this.cargarJerarquia();
    return {
      unidades: [...jerarquia.unidades]
        .sort((a, b) => {
          const gerenciaA = jerarquia.gerenciaDe(a);
          const gerenciaB = jerarquia.gerenciaDe(b);
          if (gerenciaA?.orden !== gerenciaB?.orden) {
            return (gerenciaA?.orden ?? 0) - (gerenciaB?.orden ?? 0);
          }
          return a.orden - b.orden;
        })
        .map((unidad) => {
          const gerencia = jerarquia.gerenciaDe(unidad);
          return {
            id: unidad.id,
            codigo: unidad.codigo,
            nombre: unidad.nombre,
            tipo: unidad.tipo,
            padreCodigo: unidad.padreId ? jerarquia.porId.get(unidad.padreId)?.codigo ?? null : null,
            gerenciaCodigo: gerencia?.codigo ?? unidad.codigo,
            gerenciaNombre: gerencia?.nombre ?? unidad.nombre,
          };
        }),
    };
  }

  async personas(filtro: PersonasFiltro): Promise<PersonaOrganizacionalResumen[]> {
    const take = Math.min(100, Math.max(1, Math.trunc(filtro.take ?? 50) || 50));
    const skip = Math.max(0, Math.trunc(filtro.skip ?? 0) || 0);
    const jerarquia = await this.cargarJerarquia();

    const unidadesPermitidas = this.resolverUnidades(jerarquia, filtro.gerencia, filtro.unidad);
    const filtroAsignacion: Prisma.AsignacionOrganizacionalPersonaWhereInput = { vigente: true };
    if (unidadesPermitidas) filtroAsignacion.unidadId = { in: unidadesPermitidas };
    if (filtro.estado) filtroAsignacion.estado = filtro.estado;

    const condiciones: Prisma.PersonaWhereInput[] = [];
    if (filtro.estado === 'PENDIENTE') {
      condiciones.push({
        OR: [
          {
            asignacionesOrganizacionales: {
              some: { vigente: true, estado: 'PENDIENTE' },
            },
          },
          { asignacionesOrganizacionales: { none: { vigente: true } } },
        ],
      });
    } else {
      condiciones.push({ asignacionesOrganizacionales: { some: filtroAsignacion } });
    }
    if (filtro.id) condiciones.push({ id: filtro.id });
    if (filtro.q?.trim()) {
      const termino = filtro.q.trim();
      condiciones.push({
        OR: [
          { nombreCanonical: { contains: termino, mode: 'insensitive' } },
          { cedulaNormalizada: { contains: termino } },
          { cedulaCruda: { contains: termino, mode: 'insensitive' } },
        ],
      });
    }
    const where: Prisma.PersonaWhereInput = condiciones.length > 0 ? { AND: condiciones } : {};

    const personas = await this.prisma.persona.findMany({
      where,
      skip,
      take,
      orderBy: [{ nombreCanonical: 'asc' }],
      select: {
        id: true,
        cedulaNormalizada: true,
        nombreCanonical: true,
        categoriaOrigen: true,
        vistoEnUltimaSync: true,
        asignacionesOrganizacionales: {
          where: { vigente: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            estado: true,
            fuente: true,
            confianza: true,
            motivo: true,
            cargoDetectado: true,
            unidad: { select: { id: true, codigo: true, nombre: true, tipo: true } },
          },
        },
      },
    });

    return personas.map((persona) => {
      const asignacion = persona.asignacionesOrganizacionales[0];
      const unidad = asignacion?.unidad ?? null;
      const unidadBase = unidad ? jerarquia.porId.get(unidad.id) : undefined;
      const gerencia = unidadBase ? jerarquia.gerenciaDe(unidadBase) : null;
      return {
        id: persona.id,
        cedulaNormalizada: persona.cedulaNormalizada,
        nombreCanonical: persona.nombreCanonical,
        categoriaOrigen: persona.categoriaOrigen,
        vistoEnUltimaSync: persona.vistoEnUltimaSync,
        asignacion: asignacion
          ? {
              id: asignacion.id,
              estado: asignacion.estado,
              fuente: asignacion.fuente,
              confianza: asignacion.confianza,
              motivo: asignacion.motivo,
              cargoDetectado: asignacion.cargoDetectado,
              unidad,
              gerencia: gerencia
                ? {
                    id: gerencia.id,
                    codigo: gerencia.codigo,
                    nombre: gerencia.nombre,
                    tipo: gerencia.tipo,
                  }
                : null,
            }
          : null,
      };
    });
  }

  async clasificarPersona(
    personaId: string,
    dto: ClasificarPersonaRequest,
    usuario: string,
  ): Promise<PersonaOrganizacionalResumen> {
    const persona = await this.prisma.persona.findUnique({ where: { id: personaId } });
    if (!persona) throw new NotFoundException(`Persona ${personaId} no encontrada`);

    const tieneDestino =
      Object.prototype.hasOwnProperty.call(dto, 'unidadId') ||
      Object.prototype.hasOwnProperty.call(dto, 'unidadCodigo');
    if (!tieneDestino) {
      throw new BadRequestException('Indica una unidad organizacional o null para dejarla pendiente');
    }

    const unidad = await this.resolverUnidadSolicitada(dto);
    const estado = unidad ? 'ASIGNADA' : 'PENDIENTE';
    const motivo = dto.motivo?.trim() || (unidad ? 'Clasificación administrativa' : 'Sin unidad asignada');
    const cargoTexto = dto.cargo?.trim() || null;
    const cargoNormalizado = cargoTexto ? normalizarTextoOrganizacional(cargoTexto) : '';

    await this.prisma.$transaction(async (tx) => {
      let cargoId: string | null = null;
      if (unidad && cargoTexto && cargoNormalizado) {
        const cargo = await tx.cargoOrganizacional.upsert({
          where: { nombreNormalizado: cargoNormalizado },
          update: { nombre: cargoTexto, unidadId: unidad.id, activo: true },
          create: {
            nombre: cargoTexto,
            nombreNormalizado: cargoNormalizado,
            unidadId: unidad.id,
          },
        });
        cargoId = cargo.id;
        await tx.cargoAlias.upsert({
          where: { aliasNormalizado: cargoNormalizado },
          update: { alias: cargoTexto, cargoId: cargo.id },
          create: {
            alias: cargoTexto,
            aliasNormalizado: cargoNormalizado,
            cargoId: cargo.id,
          },
        });
      }

      const ahora = new Date();
      await tx.asignacionOrganizacionalPersona.updateMany({
        where: { personaId, vigente: true },
        data: { vigente: false, vigenteHasta: ahora },
      });
      const asignacion = await tx.asignacionOrganizacionalPersona.create({
        data: {
          personaId,
          unidadId: unidad?.id ?? null,
          cargoId,
          estado,
          fuente: 'ADMINISTRATIVA',
          confianza: 100,
          motivo,
          cargoDetectado: cargoTexto,
          clasificadoPor: usuario,
        },
      });
      await tx.auditoria.create({
        data: {
          entidad: 'AsignacionOrganizacionalPersona',
          entidadId: asignacion.id,
          personaId,
          accion: 'CLASIFICACION_ORGANIZACIONAL',
          valorFinal: {
            unidadCodigo: unidad?.codigo ?? null,
            unidadNombre: unidad?.nombre ?? null,
            estado,
            cargo: cargoTexto,
            motivo,
          },
          razon: motivo,
          usuario,
        },
      });
    });

    const [resultado] = await this.personas({ id: personaId, take: 1 });
    if (resultado) return resultado;
    throw new NotFoundException(`No se pudo recuperar la persona ${personaId}`);
  }

  async reclasificar(usuario: string): Promise<ReclasificacionResultado> {
    const [jerarquia, cargos, personas] = await Promise.all([
      this.cargarJerarquia(),
      this.prisma.cargoOrganizacional.findMany({
        select: { id: true, nombreNormalizado: true },
      }),
      this.prisma.persona.findMany({
        select: {
          id: true,
          declaraciones: {
            select: {
              proceso: true,
              subproceso: true,
              cargoDeclarante: true,
              hojaOrigen: true,
              fechaDeclaracion: true,
            },
          },
        },
      }),
    ]);

    const unidadesPorCodigo = new Map(
      jerarquia.unidades.map((unidad) => [unidad.codigo, unidad.id]),
    );
    const cargosPorNombre = new Map(cargos.map((cargo) => [cargo.nombreNormalizado, cargo.id]));
    const protegidas = new Set(
      (
        await this.prisma.asignacionOrganizacionalPersona.findMany({
          where: { vigente: true, fuente: 'ADMINISTRATIVA' },
          select: { personaId: true },
        })
      ).map((asignacion) => asignacion.personaId),
    );

    const nuevas: Prisma.AsignacionOrganizacionalPersonaCreateManyInput[] = [];
    let asignadas = 0;
    let pendientes = 0;

    for (const persona of personas) {
      if (protegidas.has(persona.id)) continue;
      const clasificacion = clasificarPersona(persona.declaraciones);
      const unidadId = clasificacion.codigo
        ? unidadesPorCodigo.get(clasificacion.codigo) ?? null
        : null;
      const cargoNormalizado = clasificacion.cargoDetectado
        ? normalizarTextoOrganizacional(clasificacion.cargoDetectado)
        : '';
      const estado = unidadId ? 'ASIGNADA' : 'PENDIENTE';
      if (unidadId) asignadas += 1;
      else pendientes += 1;

      nuevas.push({
        personaId: persona.id,
        unidadId,
        cargoId: cargoNormalizado ? cargosPorNombre.get(cargoNormalizado) ?? null : null,
        estado,
        fuente: 'AUTOMATICA',
        confianza: clasificacion.confianza,
        motivo: clasificacion.motivo,
        cargoDetectado: clasificacion.cargoDetectado,
        clasificadoPor: usuario,
      });
    }

    const ahora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.asignacionOrganizacionalPersona.updateMany({
        where: { vigente: true, fuente: { not: 'ADMINISTRATIVA' } },
        data: { vigente: false, vigenteHasta: ahora },
      });
      if (nuevas.length > 0) {
        await tx.asignacionOrganizacionalPersona.createMany({ data: nuevas });
      }
    });

    return {
      personas: asignadas + pendientes,
      asignadas,
      pendientes,
    };
  }

  private async resolverUnidadSolicitada(dto: ClasificarPersonaRequest) {
    if (dto.unidadCodigo?.trim()) {
      const unidad = await this.prisma.unidadOrganizacional.findUnique({
        where: { codigo: dto.unidadCodigo.trim() },
      });
      if (!unidad) throw new NotFoundException(`Unidad ${dto.unidadCodigo} no encontrada`);
      return unidad;
    }
    if (dto.unidadId) {
      const unidad = await this.prisma.unidadOrganizacional.findUnique({
        where: { id: dto.unidadId },
      });
      if (!unidad) throw new NotFoundException(`Unidad ${dto.unidadId} no encontrada`);
      return unidad;
    }
    return null;
  }

  private resolverUnidades(
    jerarquia: Jerarquia,
    gerenciaCodigo?: string,
    unidadCodigo?: string,
  ): string[] | undefined {
    const raiz = unidadCodigo
      ? jerarquia.porCodigo.get(unidadCodigo)
      : gerenciaCodigo
        ? jerarquia.porCodigo.get(gerenciaCodigo)
        : undefined;
    if (!raiz) {
      if (gerenciaCodigo) throw new NotFoundException(`Gerencia ${gerenciaCodigo} no encontrada`);
      if (unidadCodigo) throw new NotFoundException(`Unidad ${unidadCodigo} no encontrada`);
      return undefined;
    }

    const ids = new Set<string>([raiz.id]);
    let cambio = true;
    while (cambio) {
      cambio = false;
      for (const unidad of jerarquia.unidades) {
        if (unidad.padreId && ids.has(unidad.padreId) && !ids.has(unidad.id)) {
          ids.add(unidad.id);
          cambio = true;
        }
      }
    }
    return [...ids];
  }

  private async contarDeclaracionesUnicas(): Promise<number> {
    const filas = await this.prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::int AS total
      FROM (
        SELECT DISTINCT "hojaOrigen", "claveNatural"
        FROM "Declaracion"
      ) AS unicas
    `;
    return filas[0]?.total ?? 0;
  }

  private async contarDeclaracionesPendientes(): Promise<number> {
    const filas = await this.prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::int AS total
      FROM (
        SELECT DISTINCT "hojaOrigen", "claveNatural", "personaId"
        FROM "Declaracion"
      ) AS unicas
      WHERE NOT EXISTS (
        SELECT 1
        FROM "AsignacionOrganizacionalPersona" asignacion
        WHERE asignacion."personaId" = unicas."personaId"
          AND asignacion.vigente = true
          AND asignacion."unidadId" IS NOT NULL
      )
    `;
    return filas[0]?.total ?? 0;
  }

  private async contarDirectosPorUnidad(): Promise<ConteoUnidad[]> {
    return this.prisma.$queryRaw<ConteoUnidad[]>`
      WITH unicas AS (
        SELECT DISTINCT "hojaOrigen", "claveNatural", "personaId"
        FROM "Declaracion"
      ),
      actuales AS (
        SELECT "personaId", "unidadId"
        FROM "AsignacionOrganizacionalPersona"
        WHERE vigente = true AND "unidadId" IS NOT NULL
      )
      SELECT actuales."unidadId" AS "unidadId",
             COUNT(DISTINCT actuales."personaId")::int AS personas,
             COUNT(DISTINCT (unicas."hojaOrigen"::text || '|' || unicas."claveNatural"))::int AS declaraciones
      FROM actuales
      LEFT JOIN unicas ON unicas."personaId" = actuales."personaId"
      GROUP BY actuales."unidadId"
    `;
  }

  private async cargarJerarquia(): Promise<Jerarquia> {
    const unidades = await this.prisma.unidadOrganizacional.findMany({
      where: { activa: true },
      orderBy: [{ orden: 'asc' }, { nombre: 'asc' }],
      select: {
        id: true,
        codigo: true,
        nombre: true,
        tipo: true,
        padreId: true,
        orden: true,
      },
    });
    const porId = new Map(unidades.map((unidad) => [unidad.id, unidad]));
    const porCodigo = new Map(unidades.map((unidad) => [unidad.codigo, unidad]));

    const gerenciaDe = (unidad: UnidadBasica): UnidadBasica | null => {
      let actual: UnidadBasica | undefined = unidad;
      const visitadas = new Set<string>();
      while (actual && !visitadas.has(actual.id)) {
        if (actual.tipo === 'GERENCIA') return actual;
        visitadas.add(actual.id);
        actual = actual.padreId ? porId.get(actual.padreId) : undefined;
      }
      return actual?.tipo === 'GERENCIA' ? actual : null;
    };

    return { unidades, porId, porCodigo, gerenciaDe };
  }

  private aResumen(
    unidad: UnidadBasica,
    porId: Map<string, UnidadBasica>,
    conteo: { personas: number; declaraciones: number },
  ): UnidadOrganizacionalResumen {
    const padre = unidad.padreId ? porId.get(unidad.padreId) : undefined;
    return {
      id: unidad.id,
      codigo: unidad.codigo,
      nombre: unidad.nombre,
      tipo: unidad.tipo,
      padreCodigo: padre?.codigo ?? null,
      personas: conteo.personas,
      declaraciones: conteo.declaraciones,
    };
  }
}

interface Jerarquia {
  unidades: UnidadBasica[];
  porId: Map<string, UnidadBasica>;
  porCodigo: Map<string, UnidadBasica>;
  gerenciaDe: (unidad: UnidadBasica) => UnidadBasica | null;
}
