import {
  ArrowRight,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Panel } from '../components/ui';

type VistaAcceso = 'personas' | 'declaraciones' | 'revisiones' | 'sincronizacion';

interface Acceso {
  vista: VistaAcceso;
  etiqueta: string;
  descripcion: string;
  icono: LucideIcon;
  iconoClase: string;
}

const ACCESOS: Acceso[] = [
  {
    vista: 'personas',
    etiqueta: 'Personas',
    descripcion: 'Fichas consolidadas por cédula, nombre o código.',
    icono: Users,
    iconoClase: 'bg-emerald-50 text-emerald-700',
  },
  {
    vista: 'declaraciones',
    etiqueta: 'Declaraciones',
    descripcion: 'Filas persistentes, estados e historial de versiones.',
    icono: FileSpreadsheet,
    iconoClase: 'bg-lime-50 text-lime-700',
  },
  {
    vista: 'revisiones',
    etiqueta: 'Bandeja de revisión',
    descripcion: 'Casos ambiguos detectados durante la sincronización.',
    icono: ClipboardCheck,
    iconoClase: 'bg-amber-50 text-amber-700',
  },
  {
    vista: 'sincronizacion',
    etiqueta: 'Sincronización',
    descripcion: 'Ejecuciones del worker, hash del archivo y errores.',
    icono: RefreshCw,
    iconoClase: 'bg-teal-50 text-teal-700',
  },
];

export function Inicio({
  nombre,
  onIr,
}: {
  nombre: string;
  onIr: (vista: VistaAcceso) => void;
}) {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="h-1.5 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-200" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                Panel de trabajo
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                Inicio, {nombre}
              </h2>
              <p className="mt-3 text-sm leading-6 text-stone-600 sm:text-base">
                Consulta fichas consolidadas, explora declaraciones y atiende la cola de revisión.
                La matriz oficial se lee sin modificarse y cada dato conserva su origen.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => onIr('personas')} className="btn-primary">
                  <Users size={16} /> Buscar personas
                </button>
                <button type="button" onClick={() => onIr('revisiones')} className="btn-secondary">
                  <ClipboardCheck size={16} /> Ver revisiones
                </button>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800">
              <ShieldCheck size={20} />
              <span>
                Sesión activa
                <span className="block text-xs text-emerald-700/80">Rol administrador</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ACCESOS.map((acceso) => {
          const Icono = acceso.icono;
          return (
            <button
              key={acceso.vista}
              type="button"
              onClick={() => onIr(acceso.vista)}
              className="group rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50/40 hover:shadow-md"
            >
              <span
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${acceso.iconoClase}`}
              >
                <Icono size={19} />
              </span>
              <span className="mt-4 block font-semibold text-stone-900">{acceso.etiqueta}</span>
              <span className="mt-1 block text-sm leading-5 text-stone-500">
                {acceso.descripcion}
              </span>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition group-hover:gap-2">
                Abrir <ArrowRight size={13} />
              </span>
            </button>
          );
        })}
      </section>

      <Panel
        titulo="Notas operativas"
        descripcion="Reglas que se conservan en todas las consultas del aplicativo."
      >
        <ul className="grid gap-3 sm:grid-cols-3">
          <li className="flex gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-3">
            <Database className="mt-0.5 shrink-0 text-stone-400" size={16} />
            <span className="text-sm text-stone-600">
              El Excel fuente es de solo lectura; PostgreSQL conserva una copia trazable.
            </span>
          </li>
          <li className="flex gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-3">
            <FileSpreadsheet className="mt-0.5 shrink-0 text-stone-400" size={16} />
            <span className="text-sm text-stone-600">
              Una fila equivale a una declaración; las versiones anteriores no se descartan.
            </span>
          </li>
          <li className="flex gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-3">
            <LockKeyhole className="mt-0.5 shrink-0 text-stone-400" size={16} />
            <span className="text-sm text-stone-600">
              Las cédulas y fechas ambiguas permanecen en revisión; no se corrigen automáticamente.
            </span>
          </li>
        </ul>
      </Panel>
    </div>
  );
}
