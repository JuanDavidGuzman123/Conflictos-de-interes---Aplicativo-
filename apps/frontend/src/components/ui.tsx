import type { ReactNode } from 'react';
import { AlertCircle, ChevronDown, Inbox, type LucideIcon } from 'lucide-react';
import type { HojaOrigen } from '@conflictos/shared';

const HOJA_LABELS: Record<HojaOrigen, string> = {
  ADM_ACTIVOS: 'ADM Activos',
  ADM_RETIRADOS: 'ADM Retirados',
  PASANTES_PRACTICANTES: 'Pasantes y practicantes',
  F_VENTA_NOMINA: 'F. Venta nómina',
  F_VENTA_RETIRADOS: 'F.V Retirados',
  OTROS_TERCEROS: 'Otros terceros',
  IDENTIFICACION: '1. Identificación',
};

export function hojaLabel(hoja: HojaOrigen): string {
  return HOJA_LABELS[hoja] ?? hoja;
}

export function formatearFecha(valor: string | null | undefined): string {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(fecha);
}

export function formatearFechaHora(valor: string | null | undefined): string {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha);
}

export function formatearNumero(valor: number): string {
  return new Intl.NumberFormat('es-CO').format(valor);
}

export function textoOGuion(valor: string | null | undefined): string {
  return valor && valor.trim() !== '' ? valor : '—';
}

export function iniciales(nombre: string | null | undefined): string {
  if (!nombre) return '—';
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '—';
  const primera = partes[0]?.[0] ?? '';
  const ultima = partes.length > 1 ? partes[partes.length - 1]?.[0] ?? '' : '';
  return `${primera}${ultima}`.toUpperCase();
}

type Tono = 'principal' | 'verde' | 'ambar' | 'rojo' | 'gris' | 'lima';

const TONOS: Record<Tono, { badge: string; icono: string; texto: string }> = {
  principal: {
    badge: 'bg-lime-50 text-lime-800 ring-lime-600/10',
    icono: 'bg-lime-50 text-lime-700',
    texto: 'text-lime-800',
  },
  verde: {
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
    icono: 'bg-emerald-50 text-emerald-600',
    texto: 'text-emerald-700',
  },
  ambar: {
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/10',
    icono: 'bg-amber-50 text-amber-700',
    texto: 'text-amber-800',
  },
  rojo: {
    badge: 'bg-red-50 text-red-700 ring-red-600/10',
    icono: 'bg-red-50 text-red-600',
    texto: 'text-red-700',
  },
  gris: {
    badge: 'bg-stone-100 text-stone-700 ring-stone-600/10',
    icono: 'bg-stone-100 text-stone-600',
    texto: 'text-stone-700',
  },
  lima: {
    badge: 'bg-yellow-50 text-yellow-800 ring-yellow-600/10',
    icono: 'bg-yellow-50 text-yellow-700',
    texto: 'text-yellow-800',
  },
};

export function Badge({ children, tono = 'gris' }: { children: ReactNode; tono?: Tono }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${TONOS[tono].badge}`}
    >
      {children}
    </span>
  );
}

export function Panel({
  titulo,
  descripcion,
  acciones,
  children,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-stone-900 sm:text-lg">{titulo}</h2>
          {descripcion ? <p className="mt-1 text-sm text-stone-500">{descripcion}</p> : null}
        </div>
        {acciones}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

export function StatCard({
  etiqueta,
  valor,
  icono: Icono,
  tono,
  detalle,
}: {
  etiqueta: string;
  valor: string;
  icono: LucideIcon;
  tono: Tono;
  detalle?: string;
}) {
  return (
    <article className="group rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-stone-500">{etiqueta}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-stone-900">{valor}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONOS[tono].icono}`}>
          <Icono size={20} />
        </span>
      </div>
      {detalle ? <p className="mt-3 text-xs text-stone-400">{detalle}</p> : null}
    </article>
  );
}

export function EstadoCarga({ error, cargando }: { error: string | null; cargando: boolean }) {
  if (cargando) {
    return (
      <div className="space-y-3" role="status" aria-label="Cargando información">
        {[0, 1, 2].map((fila) => (
          <div key={fila} className="h-14 animate-pulse rounded-xl bg-stone-100" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
        <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={18} />
        <div>
          <p className="text-sm font-semibold text-red-800">No se pudo cargar la información</p>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      </div>
    );
  }
  return null;
}

export function Tabla({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-100">
      <table className="min-w-full border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function Cabecera({ columnas }: { columnas: string[] }) {
  return (
    <thead className="bg-stone-50/90">
      <tr className="border-b border-stone-200 text-[11px] uppercase tracking-[0.12em] text-stone-500">
        {columnas.map((columna) => (
          <th key={columna} className="whitespace-nowrap px-3 py-3 font-semibold">
            {columna}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function FilaVacia({ columnas, mensaje }: { columnas: number; mensaje: string }) {
  return (
    <tbody>
      <tr>
        <td colSpan={columnas} className="px-3 py-12 text-center">
          <div className="flex flex-col items-center gap-2 text-stone-500">
            <Inbox className="text-stone-300" size={28} />
            <p className="text-sm">{mensaje}</p>
          </div>
        </td>
      </tr>
    </tbody>
  );
}

export function Paginacion({
  mostrados,
  hayMas,
  cargando,
  onCargarMas,
}: {
  mostrados: number;
  hayMas: boolean;
  cargando: boolean;
  onCargarMas: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 text-sm text-stone-500">
      <span>Mostrando {formatearNumero(mostrados)} registros</span>
      {hayMas ? (
        <button
          type="button"
          onClick={onCargarMas}
          disabled={cargando}
          className="btn-secondary"
        >
          {cargando ? 'Cargando…' : 'Cargar más'}
          <ChevronDown size={16} />
        </button>
      ) : (
        <span className="text-xs text-stone-400">No hay más resultados</span>
      )}
    </div>
  );
}

export function BloqueJson({ titulo, valor }: { titulo: string; valor: unknown }) {
  return (
    <details className="mt-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3">
      <summary className="cursor-pointer text-sm font-medium text-stone-700 transition hover:text-stone-900">
        {titulo}
      </summary>
      <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-white p-3 text-xs text-stone-600">
        {JSON.stringify(valor, null, 2)}
      </pre>
    </details>
  );
}
