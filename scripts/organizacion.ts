import { readFileSync } from 'node:fs';
import { Prisma } from '@prisma/client';
import { PrismaClient } from '@prisma/client';
import { UNIDADES_CATALOGO } from '../apps/backend/src/organizacion/organizacion.catalogo';
import {
  clasificarCargo,
  clasificarPersona,
  normalizarTextoOrganizacional,
} from '../apps/backend/src/organizacion/organizacion.clasificador';

function cargarEnv(): void {
  try {
    const contenido = readFileSync(new URL('../.env', import.meta.url), 'utf8');
    for (const linea of contenido.split(/\r?\n/)) {
      const recorte = linea.trim();
      if (!recorte || recorte.startsWith('#')) continue;
      const separador = recorte.indexOf('=');
      if (separador < 0) continue;
      const clave = recorte.slice(0, separador).trim();
      const valor = recorte.slice(separador + 1).trim().replace(/^"(.*)"$/, '$1');
      if (!process.env[clave]) process.env[clave] = valor;
    }
  } catch {}
}

async function sembrarCatalogo(prisma: PrismaClient): Promise<Map<string, string>> {
  for (const unidad of UNIDADES_CATALOGO) {
    await prisma.unidadOrganizacional.upsert({
      where: { codigo: unidad.codigo },
      update: {
        nombre: unidad.nombre,
        tipo: unidad.tipo,
        orden: unidad.orden,
        activa: true,
      },
      create: {
        codigo: unidad.codigo,
        nombre: unidad.nombre,
        tipo: unidad.tipo,
        orden: unidad.orden,
      },
    });
  }

  const unidades = await prisma.unidadOrganizacional.findMany({
    select: { id: true, codigo: true },
  });
  const porCodigo = new Map(unidades.map((unidad) => [unidad.codigo, unidad.id]));

  for (const unidad of UNIDADES_CATALOGO) {
    const padreId = unidad.padreCodigo ? porCodigo.get(unidad.padreCodigo) ?? null : null;
    await prisma.unidadOrganizacional.update({
      where: { codigo: unidad.codigo },
      data: { padreId },
    });
  }

  return porCodigo;
}

async function sembrarCargos(
  prisma: PrismaClient,
  unidadesPorCodigo: Map<string, string>,
): Promise<Map<string, string>> {
  const declaraciones = await prisma.declaracion.findMany({
    distinct: ['cargoDeclarante'],
    select: { cargoDeclarante: true },
  });

  const aliasPorCargo = new Map<string, { nombre: string; alias: Set<string>; codigo: string | null }>();
  for (const declaracion of declaraciones) {
    const nombre = declaracion.cargoDeclarante?.trim();
    if (!nombre) continue;
    const normalizado = normalizarTextoOrganizacional(nombre);
    if (!normalizado) continue;
    const actual = aliasPorCargo.get(normalizado) ?? {
      nombre,
      alias: new Set<string>(),
      codigo: clasificarCargo(nombre),
    };
    actual.alias.add(nombre);
    aliasPorCargo.set(normalizado, actual);
  }

  for (const [nombreNormalizado, cargo] of aliasPorCargo) {
    const unidadId = cargo.codigo ? unidadesPorCodigo.get(cargo.codigo) ?? null : null;
    const registro = await prisma.cargoOrganizacional.upsert({
      where: { nombreNormalizado },
      update: { nombre: cargo.nombre, unidadId, activo: true },
      create: {
        nombre: cargo.nombre,
        nombreNormalizado,
        unidadId,
      },
    });
    for (const alias of cargo.alias) {
      const aliasNormalizado = normalizarTextoOrganizacional(alias);
      if (!aliasNormalizado) continue;
      await prisma.cargoAlias.upsert({
        where: { aliasNormalizado },
        update: { alias, cargoId: registro.id },
        create: { alias, aliasNormalizado, cargoId: registro.id },
      });
    }
  }

  const cargos = await prisma.cargoOrganizacional.findMany({
    select: { id: true, nombreNormalizado: true },
  });
  return new Map(cargos.map((cargo) => [cargo.nombreNormalizado, cargo.id]));
}

async function main(): Promise<void> {
  cargarEnv();
  const prisma = new PrismaClient();

  try {
    const unidadesPorCodigo = await sembrarCatalogo(prisma);
    const cargosPorNombre = await sembrarCargos(prisma, unidadesPorCodigo);

    const [personas, administradas] = await Promise.all([
      prisma.persona.findMany({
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
      prisma.asignacionOrganizacionalPersona.findMany({
        where: { vigente: true, fuente: 'ADMINISTRATIVA' },
        select: { personaId: true },
      }),
    ]);

    const protegidas = new Set(administradas.map((asignacion) => asignacion.personaId));
    const nuevas: Prisma.AsignacionOrganizacionalPersonaCreateManyInput[] = [];
    const codigosDesconocidos = new Map<string, number>();
    let asignadas = 0;
    let pendientes = 0;
    let preservadas = 0;

    for (const persona of personas) {
      if (protegidas.has(persona.id)) {
        preservadas += 1;
        continue;
      }
      const clasificacion = clasificarPersona(persona.declaraciones);
      let unidadId = clasificacion.codigo
        ? unidadesPorCodigo.get(clasificacion.codigo) ?? null
        : null;
      if (clasificacion.codigo && !unidadId) {
        codigosDesconocidos.set(
          clasificacion.codigo,
          (codigosDesconocidos.get(clasificacion.codigo) ?? 0) + 1,
        );
      }
      if (!unidadId) {
        pendientes += 1;
      } else {
        asignadas += 1;
      }
      const cargoNormalizado = clasificacion.cargoDetectado
        ? normalizarTextoOrganizacional(clasificacion.cargoDetectado)
        : '';

      nuevas.push({
        personaId: persona.id,
        unidadId,
        cargoId: cargoNormalizado ? cargosPorNombre.get(cargoNormalizado) ?? null : null,
        estado: unidadId ? 'ASIGNADA' : 'PENDIENTE',
        fuente: 'AUTOMATICA',
        confianza: clasificacion.confianza,
        motivo: clasificacion.motivo,
        cargoDetectado: clasificacion.cargoDetectado,
        clasificadoPor: 'sistema',
      });
    }

    const ahora = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.asignacionOrganizacionalPersona.updateMany({
        where: { vigente: true, fuente: { not: 'ADMINISTRATIVA' } },
        data: { vigente: false, vigenteHasta: ahora },
      });
      if (nuevas.length > 0) {
        await tx.asignacionOrganizacionalPersona.createMany({ data: nuevas });
      }
    });

    process.stdout.write(
      [
        `Unidades organizacionales: ${UNIDADES_CATALOGO.length}`,
        `Cargos normalizados: ${cargosPorNombre.size}`,
        `Personas procesadas: ${asignadas + pendientes}`,
        `Asignadas: ${asignadas}`,
        `Pendientes: ${pendientes}`,
        `Administrativas preservadas: ${preservadas}`,
        codigosDesconocidos.size > 0
          ? `Códigos sin unidad: ${[...codigosDesconocidos.entries()].map(([codigo, total]) => `${codigo} (${total})`).join(', ')}`
          : null,
      ]
        .filter(Boolean)
        .join('\n') + '\n',
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});
