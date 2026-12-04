import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { basename, dirname } from 'node:path';
import { readFile, readdir, stat } from 'node:fs/promises';
import { Prisma, type Declaracion, type Persona, type PrismaClient } from '@prisma/client';
import {
  adquirirToken,
  configuracionLecturaValida,
  descargarArchivo,
  identificadorArchivo,
  leerConfigSharepoint,
  obtenerMetadatos,
  type ConfigSharepoint,
  adquirirTokenRest,
  configuracionRestValida,
  descargarArchivoRest,
  identificadorArchivoRest,
  leerConfigSharepointRest,
  obtenerMetadatosRest,
  type ConfigSharepointRest,
} from '@conflictos/graph-client';
import { leerExcel, type FilaLeida, type RevisionDetectada } from './excel.reader';
import { PrismaService } from './prisma.service';

const EXCEL_POR_DEFECTO =
  '/home/juandg/Descargas/0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx';
const CLAVE_BLOQUEO = BigInt(735193247);

type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

interface ArchivoVerificado {
  hash: string;
  tamano: bigint;
  mtime: Date;
  contenido: Buffer;
  nombre: string;
}

interface MapasSincronizacion {
  porCedula: Map<string, Persona>;
  porMarcador: Map<string, Persona>;
  declaraciones: Map<string, Declaracion>;
}

interface Contadores {
  insertadas: number;
  actualizadas: number;
  versionadas: number;
}

interface CamposDeclaracion {
  codigo: string | null;
  hojaOrigen: FilaLeida['hojaOrigen'];
  filaOrigen: number;
  numeroCarpeta: string | null;
  cedulaDeclarante: string | null;
  nombreDeclarante: string | null;
  cargoDeclarante: string | null;
  proceso: string | null;
  subproceso: string | null;
  municipio: string | null;
  fechaDeclaracion: Date | null;
  anioDeclarado: number | null;
  relacionoConflicto: string | null;
  nombreDeclarado: string | null;
  cedulaDeclarado: string | null;
  cargoDeclarado: string | null;
  tipoConflicto: string | null;
  impedimento: string | null;
  sitioVenta: string | null;
  existeConflicto: string | null;
  medicion: string | null;
  claveNatural: string;
  hashContenido: string;
  ocurrencia: number;
  varianteLayout: string;
  estadoDeclaracion: FilaLeida['estadoDeclaracion'];
  vistoEnUltimaSync: boolean;
  datosCrudos: Prisma.InputJsonValue;
  datosDeclaracion: Prisma.InputJsonValue;
}

function texto(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const resultado = String(valor).trim();
  return resultado === '' ? null : resultado;
}

function fechaDesdeIso(valor: unknown): Date | null {
  const textoValor = texto(valor);
  if (!textoValor) return null;
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(textoValor);
  if (!coincidencia) return null;
  const fecha = new Date(
    Number(coincidencia[1]),
    Number(coincidencia[2]) - 1,
    Number(coincidencia[3]),
  );
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function entero(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.trunc(numero) : null;
}

function json(valor: unknown): Prisma.InputJsonValue {
  return valor as Prisma.InputJsonValue;
}

function claveDeclaracion(fila: FilaLeida): string {
  return `${fila.hojaOrigen}|${fila.claveNatural}|${fila.ocurrencia}`;
}

function claveRevision(revision: RevisionDetectada): string {
  return createHash('md5')
    .update(
      JSON.stringify([
        revision.tipo,
        revision.hojaOrigen,
        revision.filaOrigen,
        revision.cedulaDetectada,
        revision.codigoDetectado,
        revision.motivo,
        revision.datosCrudos,
        revision.datosNormalizados,
      ]),
    )
    .digest('hex');
}

function tipoPersona(hoja: FilaLeida['hojaOrigen']): string {
  if (hoja === 'ADM_ACTIVOS' || hoja === 'ADM_RETIRADOS') return 'SERVIDOR';
  if (hoja === 'PASANTES_PRACTICANTES') return 'PASANTE';
  if (hoja === 'F_VENTA_NOMINA' || hoja === 'F_VENTA_RETIRADOS') return 'TERCERO_VENTA';
  if (hoja === 'OTROS_TERCEROS') return 'OTRO_TERCERO';
  return 'PENDIENTE';
}

function camposDeclaracion(fila: FilaLeida): CamposDeclaracion {
  const datos = fila.datosDeclaracion;
  return {
    codigo: texto(datos.codigo) ?? texto(datos.numeroCarpeta),
    hojaOrigen: fila.hojaOrigen,
    filaOrigen: fila.filaOrigen,
    numeroCarpeta: texto(datos.numeroCarpeta),
    cedulaDeclarante: fila.cedulaCruda,
    nombreDeclarante: texto(datos.nombreDeclarante),
    cargoDeclarante: texto(datos.cargoDeclarante),
    proceso: texto(datos.proceso),
    subproceso: texto(datos.subproceso),
    municipio: texto(datos.municipio),
    fechaDeclaracion: fechaDesdeIso(datos.fechaDeclaracion),
    anioDeclarado: entero(datos.anioDeclarado),
    relacionoConflicto: texto(datos.relacionoConflicto),
    nombreDeclarado: texto(datos.nombreDeclarado),
    cedulaDeclarado: texto(datos.cedulaDeclarado),
    cargoDeclarado: texto(datos.cargoDeclarado),
    tipoConflicto: texto(datos.tipoConflicto),
    impedimento: texto(datos.impedimento),
    sitioVenta: texto(datos.sitioVenta),
    existeConflicto: texto(datos.existeConflicto),
    medicion: texto(datos.medicion),
    claveNatural: fila.claveNatural,
    hashContenido: fila.hashContenido,
    ocurrencia: fila.ocurrencia,
    varianteLayout: fila.varianteLayout,
    estadoDeclaracion: fila.estadoDeclaracion,
    vistoEnUltimaSync: true,
    datosCrudos: json(fila.datosCrudos),
    datosDeclaracion: json(fila.datosDeclaracion),
  };
}

function normalizarNombreClave(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Z0-9]+/g, '')
    .toUpperCase();
}

function marcadorPorNombre(hojaOrigen: string, nombre: string | null): string {
  return `NOMBRE:${hojaOrigen}:${normalizarNombreClave(nombre ?? '')}`;
}

function marcadorPersona(fila: FilaLeida): string {
  if (fila.cedulaNormalizada) return `CEDULA:${fila.cedulaNormalizada}`;
  if (fila.nombreCanonical) return marcadorPorNombre(fila.hojaOrigen, fila.nombreCanonical);
  return `FILA:${fila.hojaOrigen}:${fila.filaOrigen}`;
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);
  private ejecutando = false;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async run(): Promise<void> {
    if (this.ejecutando) {
      this.logger.warn('Ya hay una sincronización en curso; se omite este ciclo');
      return;
    }

    this.ejecutando = true;
    const config = leerConfigSharepoint();
    const configRest = leerConfigSharepointRest();
    const usarGraph = configuracionLecturaValida(config);
    const usarRest = !usarGraph && configuracionRestValida(configRest);
    const usarSharepoint = usarGraph || usarRest;
    const ruta = usarGraph
      ? identificadorArchivo(config)
      : usarRest
        ? identificadorArchivoRest(configRest)
        : (process.env.EXCEL_PATH ?? EXCEL_POR_DEFECTO);
    let hash = 'desconocido';
    let nombreArchivo = basename(ruta);

    try {
      const archivo = usarGraph
        ? await this.verificarArchivoSharepoint(config)
        : usarRest
          ? await this.verificarArchivoSharepointRest(configRest)
          : await this.verificarArchivo(ruta);
      if (!archivo) {
        hash = usarSharepoint ? 'desconocido' : await this.hashSeguro(ruta);
        await this.registrarFallo(ruta, hash, 'Archivo ausente, bloqueado o inestable');
        return;
      }
      hash = archivo.hash;
      nombreArchivo = archivo.nombre;

      const lectura = await leerExcel(archivo.contenido);
      this.logger.log(
        `Excel leído: ${lectura.hojasLeidas.length} hojas, ${lectura.filasLeidas} filas, ${lectura.revisiones.length} revisiones detectadas`,
      );

      await this.prisma.$transaction(
        async (txCrudo) => {
          const tx = txCrudo as unknown as Tx;
          const bloqueo = await tx.$queryRaw<Array<{ adquirido: boolean }>>`
            SELECT pg_try_advisory_xact_lock(${CLAVE_BLOQUEO}) AS adquirido
          `;
          if (!bloqueo[0]?.adquirido) {
            this.logger.warn('No se obtuvo el bloqueo de sincronización');
            return;
          }

          const sincronizacion = await tx.sincronizacion.create({
            data: {
              archivoRuta: ruta,
              archivoHash: archivo.hash,
              archivoTamano: archivo.tamano,
              archivoMtime: archivo.mtime,
              estado: 'EN_CURSO',
            },
          });

          const mapas = await this.cargarMapas(tx);
          const contadores: Contadores = { insertadas: 0, actualizadas: 0, versionadas: 0 };
          const personasVistas = new Set<string>();
          const declaracionesVistas = new Set<string>();
          const personaPorFila = new Map<string, string>();
          const declaracionPorFila = new Map<string, string>();
          const auditorias: Prisma.AuditoriaCreateManyInput[] = [];

          for (const fila of lectura.filas) {
            const persona = await this.obtenerPersona(tx, fila, mapas);
            personasVistas.add(persona.id);
            personaPorFila.set(`${fila.hojaOrigen}|${fila.filaOrigen}`, persona.id);

            const campos = camposDeclaracion(fila);
            const clave = claveDeclaracion(fila);
            const existente = mapas.declaraciones.get(clave);

            if (!existente) {
              const creada = await tx.declaracion.create({
                data: { ...campos, personaId: persona.id },
              });
              mapas.declaraciones.set(clave, creada);
              declaracionesVistas.add(creada.id);
              declaracionPorFila.set(`${fila.hojaOrigen}|${fila.filaOrigen}`, creada.id);
              contadores.insertadas += 1;

              await tx.versionDeclaracion.create({
                data: {
                  declaracionId: creada.id,
                  numeroVersion: 1,
                  hashContenido: fila.hashContenido,
                  datosDeclaracion: json(fila.datosDeclaracion),
                  motivo: 'Versión inicial',
                  sincronizacionId: sincronizacion.id,
                },
              });

              auditorias.push({
                sincronizacionId: sincronizacion.id,
                personaId: persona.id,
                declaracionId: creada.id,
                entidad: 'Declaracion',
                entidadId: creada.id,
                accion: 'INSERT',
                valorCrudo: json(fila.datosCrudos),
                valorFinal: json(fila.datosDeclaracion),
                razon: 'Declaración nueva',
                usuario: 'sync-worker',
              });
              continue;
            }

            declaracionesVistas.add(existente.id);
            declaracionPorFila.set(`${fila.hojaOrigen}|${fila.filaOrigen}`, existente.id);

            if (existente.hashContenido === fila.hashContenido) {
              if (!existente.vistoEnUltimaSync) {
                await tx.declaracion.update({
                  where: { id: existente.id },
                  data: { vistoEnUltimaSync: true },
                });
              }
              continue;
            }

            const ultimaVersion = await tx.versionDeclaracion.findFirst({
              where: { declaracionId: existente.id },
              orderBy: { numeroVersion: 'desc' },
            });
            const numeroVersion = (ultimaVersion?.numeroVersion ?? 0) + 1;

            await tx.declaracion.update({
              where: { id: existente.id },
              data: campos,
            });
            await tx.versionDeclaracion.create({
              data: {
                declaracionId: existente.id,
                numeroVersion,
                hashContenido: fila.hashContenido,
                datosDeclaracion: json(fila.datosDeclaracion),
                motivo: 'Cambio detectado en la sincronización',
                sincronizacionId: sincronizacion.id,
              },
            });

            mapas.declaraciones.set(clave, { ...existente, ...campos } as Declaracion);
            contadores.actualizadas += 1;
            contadores.versionadas += 1;
            auditorias.push({
              sincronizacionId: sincronizacion.id,
              personaId: persona.id,
              declaracionId: existente.id,
              entidad: 'Declaracion',
              entidadId: existente.id,
              accion: 'UPDATE',
              valorCrudo: json(existente.datosDeclaracion),
              valorFinal: json(fila.datosDeclaracion),
              razon: `Nueva versión ${numeroVersion}`,
              usuario: 'sync-worker',
            });
          }

          const revisionesData = lectura.revisiones.map((revision) => ({
            claveRevision: claveRevision(revision),
            tipoRevision: revision.tipo,
            estado: 'PENDIENTE' as const,
            hojaOrigen: revision.hojaOrigen,
            filaOrigen: revision.filaOrigen || null,
            cedulaDetectada: revision.cedulaDetectada,
            codigoDetectado: revision.codigoDetectado,
            personaId: revision.cedulaDetectada
              ? (mapas.porCedula.get(revision.cedulaDetectada)?.id ?? null)
              : null,
            declaracionId:
              declaracionPorFila.get(`${revision.hojaOrigen}|${revision.filaOrigen}`) ?? null,
            sincronizacionId: sincronizacion.id,
            motivo: revision.motivo,
            datosCrudos: json(revision.datosCrudos),
            datosNormalizados: json(revision.datosNormalizados),
          }));
          const revisionesAntes = await tx.revision.count();
          if (revisionesData.length > 0) {
            await tx.revision.createMany({ data: revisionesData, skipDuplicates: true });
          }
          const revisionesNuevas = (await tx.revision.count()) - revisionesAntes;
          if (auditorias.length > 0) {
            await tx.auditoria.createMany({ data: auditorias });
          }

          const duplicados = revisionesData.filter(
            (revision) => revision.tipoRevision === 'DUPLICADO',
          ).length;

          await tx.sincronizacion.update({
            where: { id: sincronizacion.id },
            data: {
              estado: 'COMPLETADA',
              fin: new Date(),
              filasLeidas: lectura.filasLeidas,
              filasInsertadas: contadores.insertadas,
              filasActualizadas: contadores.actualizadas,
              filasVersionadas: contadores.versionadas,
              duplicadosDetectados: duplicados,
              revisionesCreadas: revisionesNuevas,
              mensaje: `Sincronización completada desde ${nombreArchivo}${
                usarSharepoint ? ' (SharePoint)' : ''
              }`,
            },
          });

          if (personasVistas.size > 0) {
            await tx.persona.updateMany({
              where: { id: { notIn: Array.from(personasVistas) }, vistoEnUltimaSync: true },
              data: { vistoEnUltimaSync: false },
            });
          }
          if (declaracionesVistas.size > 0) {
            await tx.declaracion.updateMany({
              where: { id: { notIn: Array.from(declaracionesVistas) }, vistoEnUltimaSync: true },
              data: { vistoEnUltimaSync: false },
            });
          }

          this.logger.log(
            `Sincronización ${sincronizacion.id} completada: ${contadores.insertadas} insertadas, ${contadores.actualizadas} actualizadas, ${contadores.versionadas} versionadas, ${revisionesNuevas} revisiones`,
          );
        },
        { timeout: 600000 },
      );
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      this.logger.error(`Sincronización fallida: ${mensaje}`);
      await this.registrarFallo(ruta, hash, mensaje);
    } finally {
      this.ejecutando = false;
    }
  }

  private async verificarArchivo(ruta: string): Promise<ArchivoVerificado | null> {
    const primero = await stat(ruta).catch(() => null);
    if (!primero?.isFile() || primero.size < 1024) return null;

    const directorio = dirname(ruta);
    const nombre = basename(ruta);
    const temporales = await readdir(directorio).catch(() => []);
    if (
      temporales.some(
        (archivo) =>
          archivo === `~$${nombre}` ||
          archivo.startsWith(`.${nombre}.`) ||
          /\.(tmp|part|lock)$/i.test(archivo),
      )
    ) {
      return null;
    }

    const bufferUno = await readFile(ruta);
    const hashUno = createHash('sha256').update(bufferUno).digest('hex');
    await new Promise((resolver) => setTimeout(resolver, 250));
    const segundo = await stat(ruta).catch(() => null);
    if (!segundo || segundo.size !== primero.size || segundo.mtimeMs !== primero.mtimeMs) {
      return null;
    }
    const bufferDos = await readFile(ruta);
    const hashDos = createHash('sha256').update(bufferDos).digest('hex');
    if (hashDos !== hashUno) return null;

    return {
      hash: hashUno,
      tamano: BigInt(segundo.size),
      mtime: segundo.mtime,
      contenido: bufferDos,
      nombre: basename(ruta),
    };
  }

  private async verificarArchivoSharepoint(
    config: ConfigSharepoint,
  ): Promise<ArchivoVerificado | null> {
    const token = await adquirirToken(config);
    const primero = await obtenerMetadatos(config, token);
    if (primero.tamano <= BigInt(0)) return null;

    const contenido = await descargarArchivo(config, token);
    if (contenido.length < 1024) return null;
    const hash = createHash('sha256').update(contenido).digest('hex');

    await new Promise((resolver) => setTimeout(resolver, 250));
    const segundo = await obtenerMetadatos(config, await adquirirToken(config));
    if (
      segundo.tamano !== primero.tamano ||
      segundo.modificado.getTime() !== primero.modificado.getTime()
    ) {
      return null;
    }

    return {
      hash,
      tamano: segundo.tamano,
      mtime: segundo.modificado,
      contenido,
      nombre: primero.nombre,
    };
  }

  private async verificarArchivoSharepointRest(
    config: ConfigSharepointRest,
  ): Promise<ArchivoVerificado | null> {
    const token = await adquirirTokenRest(config);
    const primero = await obtenerMetadatosRest(config, token);
    if (primero.tamano <= BigInt(0)) return null;

    const contenido = await descargarArchivoRest(config, token);
    if (contenido.length < 1024) return null;
    const hash = createHash('sha256').update(contenido).digest('hex');

    await new Promise((resolver) => setTimeout(resolver, 250));
    const segundo = await obtenerMetadatosRest(config, await adquirirTokenRest(config));
    if (
      segundo.tamano !== primero.tamano ||
      segundo.modificado.getTime() !== primero.modificado.getTime()
    ) {
      return null;
    }

    return {
      hash,
      tamano: segundo.tamano,
      mtime: segundo.modificado,
      contenido,
      nombre: primero.nombre,
    };
  }

  private async hashSeguro(ruta: string): Promise<string> {
    try {
      const buffer = await readFile(ruta);
      return createHash('sha256').update(buffer).digest('hex');
    } catch {
      return 'desconocido';
    }
  }

  private async cargarMapas(
    tx: Tx,
  ): Promise<MapasSincronizacion> {
    const mapas: MapasSincronizacion = {
      porCedula: new Map(),
      porMarcador: new Map(),
      declaraciones: new Map(),
    };

    const personas = await tx.persona.findMany();
    for (const persona of personas) {
      if (persona.cedulaNormalizada) {
        mapas.porCedula.set(persona.cedulaNormalizada, persona);
      }
      if (
        persona.cedulaCruda?.startsWith('COD:') ||
        persona.cedulaCruda?.startsWith('FILA:')
      ) {
        mapas.porMarcador.set(persona.cedulaCruda, persona);
      }
      if (persona.nombreCanonical) {
        mapas.porMarcador.set(
          marcadorPorNombre(persona.categoriaOrigen[0] ?? '', persona.nombreCanonical),
          persona,
        );
      }
    }

    const declaraciones = await tx.declaracion.findMany();
    for (const declaracion of declaraciones) {
      const clave = `${declaracion.hojaOrigen}|${declaracion.claveNatural}|${declaracion.ocurrencia}`;
      mapas.declaraciones.set(clave, declaracion);
    }

    return mapas;
  }

  private async obtenerPersona(
    tx: Tx,
    fila: FilaLeida,
    mapas: MapasSincronizacion,
  ): Promise<Persona> {
    const marcador = marcadorPersona(fila);
    const existente = fila.cedulaNormalizada
      ? mapas.porCedula.get(fila.cedulaNormalizada)
      : mapas.porMarcador.get(marcador);

    if (!existente) {
      const creada = await tx.persona.create({
        data: {
          cedulaNormalizada: fila.cedulaNormalizada,
          cedulaCruda: fila.cedulaCruda ?? marcador,
          nombres: fila.nombreDeclarante ? [fila.nombreDeclarante] : [],
          nombreCanonical: fila.nombreCanonical,
          cargoActual: fila.cargoActual,
          tipoPersona: tipoPersona(fila.hojaOrigen),
          categoriaOrigen: { set: [fila.hojaOrigen] },
          estadoOrigen: fila.estadoOrigen,
          vistoEnUltimaSync: true,
        },
      });
      if (fila.cedulaNormalizada) {
        mapas.porCedula.set(fila.cedulaNormalizada, creada);
      } else {
        mapas.porMarcador.set(marcador, creada);
      }
      return creada;
    }

    const categorias = Array.from(new Set([...existente.categoriaOrigen, fila.hojaOrigen]));
    const nombres = fila.nombreDeclarante
      ? Array.from(new Set([...existente.nombres, fila.nombreDeclarante]))
      : existente.nombres;
    const actualizada = await tx.persona.update({
      where: { id: existente.id },
      data: {
        nombres: { set: nombres },
        nombreCanonical: existente.nombreCanonical ?? fila.nombreCanonical,
        cargoActual: existente.cargoActual ?? fila.cargoActual,
        tipoPersona: existente.tipoPersona ?? tipoPersona(fila.hojaOrigen),
        categoriaOrigen: { set: categorias },
        estadoOrigen: existente.estadoOrigen ?? fila.estadoOrigen,
        vistoEnUltimaSync: true,
      },
    });
    if (fila.cedulaNormalizada) {
      mapas.porCedula.set(fila.cedulaNormalizada, actualizada);
    } else {
      mapas.porMarcador.set(marcador, actualizada);
    }
    return actualizada;
  }

  private async registrarFallo(
    ruta: string,
    hash: string,
    mensaje: string,
  ): Promise<void> {
    let detalleRegistro: string | null = null;
    try {
      const sincronizacion = await this.prisma.sincronizacion.create({
        data: {
          archivoRuta: ruta,
          archivoHash: hash,
          estado: 'FALLIDA',
          fin: new Date(),
          mensaje,
        },
      });
      await this.prisma.errorSincronizacion.create({
        data: {
          sincronizacionId: sincronizacion.id,
          codigoError: 'SYNC_ERROR',
          mensaje,
        },
      });
    } catch (error) {
      detalleRegistro = error instanceof Error ? error.message : String(error);
      this.logger.error(`No se pudo registrar el fallo en PostgreSQL: ${detalleRegistro}`);
    }

    const detalle = detalleRegistro
      ? `${mensaje} | No se pudo registrar en PostgreSQL: ${detalleRegistro}`
      : mensaje;
    await this.enviarAlerta('Sincronización fallida', detalle);
  }

  private async enviarAlerta(titulo: string, detalle: string): Promise<void> {
    const url = process.env.ALERT_WEBHOOK_URL?.trim();
    if (!url) return;

    try {
      const respuesta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo,
          detalle,
          origen: 'conflictos-sync-worker',
          fecha: new Date().toISOString(),
        }),
      });
      if (!respuesta.ok) {
        this.logger.warn(`Webhook de alertas respondió ${respuesta.status}`);
      }
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      this.logger.warn(`No se pudo enviar la alerta: ${mensaje}`);
    }
  }
}
