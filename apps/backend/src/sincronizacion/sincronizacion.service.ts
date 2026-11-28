import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { spawn } from 'node:child_process';
import path from 'node:path';
import type {
  ComparativaSincronizacion,
  SincronizacionDetalle,
} from '@conflictos/shared';
import { PrismaService } from '../prisma/prisma.service';

type CampoConteo =
  | 'filasLeidas'
  | 'filasInsertadas'
  | 'filasActualizadas'
  | 'filasVersionadas'
  | 'duplicadosDetectados'
  | 'revisionesCreadas'
  | 'errores';

const CAMPOS: Array<{ campo: CampoConteo; etiqueta: string }> = [
  { campo: 'filasLeidas', etiqueta: 'Filas leídas' },
  { campo: 'filasInsertadas', etiqueta: 'Insertadas' },
  { campo: 'filasActualizadas', etiqueta: 'Actualizadas' },
  { campo: 'filasVersionadas', etiqueta: 'Versionadas' },
  { campo: 'duplicadosDetectados', etiqueta: 'Duplicados' },
  { campo: 'revisionesCreadas', etiqueta: 'Revisiones creadas' },
  { campo: 'errores', etiqueta: 'Errores' },
];

type RegistroSincronizacion = Awaited<
  ReturnType<SincronizacionService['findMany']>
>[number];

@Injectable()
export class SincronizacionService {
  private ejecutando = false;

  constructor(private readonly prisma: PrismaService) {}

  async findMany(take = 20) {
    return this.prisma.sincronizacion.findMany({
      take,
      orderBy: { inicio: 'desc' },
      include: { errores: { take: 20 } },
    });
  }

  async findOne(id: string) {
    const sincronizacion = await this.prisma.sincronizacion.findUnique({
      where: { id },
      include: { errores: true, revisiones: { take: 50 } },
    });
    if (!sincronizacion) throw new NotFoundException(`Sincronización ${id} no encontrada`);
    return sincronizacion;
  }

  async ultima() {
    return this.prisma.sincronizacion.findFirst({ orderBy: { inicio: 'desc' } });
  }

  async comparativa(): Promise<ComparativaSincronizacion> {
    const [actual, anterior] = await this.findMany(2);
    const serializar = (
      registro: RegistroSincronizacion | undefined,
    ): SincronizacionDetalle | null => {
      if (!registro) return null;
      return {
        id: registro.id,
        archivoRuta: registro.archivoRuta,
        archivoHash: registro.archivoHash,
        archivoTamano: registro.archivoTamano === null ? null : String(registro.archivoTamano),
        archivoMtime: registro.archivoMtime ? registro.archivoMtime.toISOString() : null,
        estado: registro.estado,
        inicio: registro.inicio.toISOString(),
        fin: registro.fin ? registro.fin.toISOString() : null,
        filasLeidas: registro.filasLeidas,
        filasInsertadas: registro.filasInsertadas,
        filasActualizadas: registro.filasActualizadas,
        filasVersionadas: registro.filasVersionadas,
        duplicadosDetectados: registro.duplicadosDetectados,
        revisionesCreadas: registro.revisionesCreadas,
        mensaje: registro.mensaje,
        errores: (registro.errores ?? []).map((error) => ({
          id: error.id,
          sincronizacionId: error.sincronizacionId,
          hojaOrigen: error.hojaOrigen,
          filaOrigen: error.filaOrigen,
          codigoError: error.codigoError,
          mensaje: error.mensaje,
          createdAt: error.createdAt.toISOString(),
        })),
      };
    };
    const valor = (registro: RegistroSincronizacion | undefined, campo: CampoConteo): number => {
      if (!registro) return 0;
      if (campo === 'errores') return registro.errores?.length ?? 0;
      return Number(registro[campo] ?? 0);
    };

    return {
      actual: serializar(actual),
      anterior: serializar(anterior),
      diferencias: CAMPOS.map(({ campo, etiqueta }) => {
        const valorActual = valor(actual, campo);
        const valorAnterior = valor(anterior, campo);
        return {
          campo,
          etiqueta,
          actual: valorActual,
          anterior: valorAnterior,
          delta: valorActual - valorAnterior,
        };
      }),
    };
  }

  async ejecutar(mensaje = 'Sincronización iniciada en segundo plano') {
    if (this.ejecutando) {
      throw new ConflictException('Ya hay una sincronización manual en curso');
    }
    const enCurso = await this.prisma.sincronizacion.findFirst({
      where: { estado: 'EN_CURSO' },
    });
    if (enCurso) {
      throw new ConflictException('Ya hay una sincronización en curso');
    }

    this.ejecutando = true;
    try {
      const raiz = path.resolve(__dirname, '../../../..');
      const hijo = spawn('npm', ['run', 'start:once', '-w', '@conflictos/sync-worker'], {
        cwd: raiz,
        env: process.env,
        detached: true,
        stdio: 'ignore',
      });
      const liberar = () => {
        this.ejecutando = false;
      };
      hijo.once('exit', liberar);
      hijo.once('error', liberar);
      hijo.unref();
      return { iniciada: true, mensaje };
    } catch (error) {
      this.ejecutando = false;
      throw error;
    }
  }

  async reintentar(id: string) {
    await this.findOne(id);
    return this.ejecutar('Reintento de sincronización iniciado');
  }
}
