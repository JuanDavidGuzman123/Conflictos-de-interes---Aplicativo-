import {
  ArrowRight,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  LockKeyhole,
  Network,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Panel } from '../components/ui';

type VistaAcceso =
  | 'organizacion'
  | 'personas'
  | 'revisiones'
  | 'sincronizacion'
  | 'calidad'
  | 'sharepoint';

interface Acceso {
  vista: VistaAcceso;
  etiqueta: string;
  descripcion: string;
  icono: LucideIcon;
  iconoClase: string;
}

const ACCESOS_PRINCIPALES: Acceso[] = [
  {
    vista: 'organizacion',
    etiqueta: 'Gerencias',
    descripcion: 'Consulta gerencias, áreas, personas y cobertura de clasificación.',
    icono: Network,
    iconoClase: 'bg-lime-100 text-lime-800',
  },
  {
    vista: 'personas',
    etiqueta: 'Personas',
    descripcion: 'Busca por cédula, nombre o código y abre la ficha consolidada con sus declaraciones.',
    icono: Users,
    iconoClase: 'bg-emerald-50 text-emerald-700',
  },
  {
    vista: 'revisiones',
    etiqueta: 'Bandeja de revisión',
    descripcion: 'Atiende los casos ambiguos detectados durante la sincronización y registra la decisión.',
    icono: ClipboardCheck,
    iconoClase: 'bg-amber-50 text-amber-700',
  },
];

const ACCESOS_ADMIN: Acceso[] = [
  {
    vista: 'sincronizacion',
    etiqueta: 'Sincronización',
    descripcion: 'Ejecuta la carga, revisa el historial y corrige errores de procesamiento.',
    icono: RefreshCw,
    iconoClase: 'bg-teal-50 text-teal-700',
  },
  {
    vista: 'calidad',
    etiqueta: 'Calidad de datos',
    descripcion: 'Consulta duplicados, campos incompletos y cobertura por hoja.',
    icono: ShieldCheck,
    iconoClase: 'bg-emerald-50 text-emerald-700',
  },
];

const PASOS: Array<{ vista: VistaAcceso; titulo: string; detalle: string }> = [
  { vista: 'sincronizacion', titulo: 'Sincroniza', detalle: 'Actualiza la copia desde el Excel.' },
  { vista: 'revisiones', titulo: 'Revisa', detalle: 'Resuelve los casos pendientes.' },
  { vista: 'personas', titulo: 'Consulta', detalle: 'Abre la ficha consolidada.' },
];

function TarjetaAcceso({
  acceso,
  onIr,
  destacado = false,
}: {
  acceso: Acceso;
  onIr: (vista: VistaAcceso) => void;
  destacado?: boolean;
}) {
  const Icono = acceso.icono;
  return (
    <button
      type="button"
      onClick={() => onIr(acceso.vista)}
      className="group flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50/40 hover:shadow-md"
    >
      <span
        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${acceso.iconoClase}`}
      >
        <Icono size={19} />
      </span>
      <span className={`mt-4 block font-semibold text-stone-900 ${destacado ? 'text-lg' : ''}`}>
        {acceso.etiqueta}
      </span>
      <span className="mt-1 block text-sm leading-5 text-stone-500">{acceso.descripcion}</span>
      <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-emerald-700 transition group-hover:gap-2">
        Abrir <ArrowRight size={13} />
      </span>
    </button>
  );
}

export function Inicio({
  nombre,
  onIr,
}: {
  nombre: string;
  onIr: (vista: VistaAcceso) => void;
}) {
  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="h-1.5 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-200" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                Centro de trabajo
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                Inicio, {nombre}
              </h2>
              <p className="mt-3 text-sm leading-6 text-stone-600 sm:text-base">
                Consulta fichas consolidadas con sus declaraciones y atiende la cola de revisión.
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

            <div className="w-full rounded-2xl border border-stone-200 bg-stone-50/70 p-4 lg:max-w-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Flujo recomendado
                </p>
                <span className="rounded-full bg-white px-2 py-1 text-[10px] font-medium text-stone-500 ring-1 ring-stone-200">
                  3 pasos
                </span>
              </div>
              <ol className="mt-3 space-y-2">
                {PASOS.map((paso, indice) => (
                  <li key={paso.vista}>
                    <button
                      type="button"
                      onClick={() => onIr(paso.vista)}
                      className="group flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-white"
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800">
                        {indice + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-stone-800">
                          {paso.titulo}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-stone-500">
                          {paso.detalle}
                        </span>
                      </span>
                      <ArrowRight
                        size={14}
                        className="mt-1 shrink-0 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-600"
                      />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-stone-900">Trabajo diario</h3>
            <p className="text-sm text-stone-500">Las tareas que se usan con más frecuencia.</p>
          </div>
          <p className="text-xs text-stone-400">Empieza por consultar o revisar.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ACCESOS_PRINCIPALES.map((acceso) => (
            <TarjetaAcceso key={acceso.vista} acceso={acceso} onIr={onIr} destacado />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-stone-900">Administración</h3>
            <p className="text-sm text-stone-500">Control de la fuente, la calidad y la conexión.</p>
          </div>
          <p className="text-xs text-stone-400">Solo para tareas de mantenimiento.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ACCESOS_ADMIN.map((acceso) => (
            <TarjetaAcceso key={acceso.vista} acceso={acceso} onIr={onIr} />
          ))}
        </div>
      </section>

      <Panel
        titulo="Reglas del sistema"
        descripcion="Criterios que se mantienen en todas las consultas del aplicativo."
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
