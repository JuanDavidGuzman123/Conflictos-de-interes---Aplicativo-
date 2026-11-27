import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, ListOrdered } from 'lucide-react';
import type { HistorialItem } from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  EstadoCarga,
  formatearFecha,
  formatearNumero,
  hojaLabel,
  Panel,
  StatCard,
  textoOGuion,
} from '../components/ui';

export function Historial({
  personaId,
  onVolver,
}: {
  personaId: string;
  onVolver: () => void;
}) {
  const [historial, setHistorial] = useState<HistorialItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    setHistorial(null);
    setError(null);
    api
      .historial(personaId)
      .then((valor) => {
        if (activo) setHistorial(valor);
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [personaId]);

  const validas = historial?.filter((item) => item.estadoDeclaracion === 'VALIDA').length ?? 0;
  const pendientes =
    historial?.filter((item) => item.estadoDeclaracion === 'PENDIENTE_REVISION').length ?? 0;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onVolver}
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition hover:text-emerald-700"
      >
        <ArrowLeft size={16} /> Volver a la ficha
      </button>

      {historial ? (
        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard
            etiqueta="Registros"
            valor={formatearNumero(historial.length)}
            icono={ListOrdered}
            tono="principal"
            detalle="Declaraciones en la línea de tiempo"
          />
          <StatCard
            etiqueta="Válidas"
            valor={formatearNumero(validas)}
            icono={CheckCircle2}
            tono="verde"
            detalle="Sin observaciones de revisión"
          />
          <StatCard
            etiqueta="Pendientes"
            valor={formatearNumero(pendientes)}
            icono={AlertTriangle}
            tono="ambar"
            detalle="Requieren validación manual"
          />
        </section>
      ) : null}

      <Panel
        titulo="Historial derivado"
        descripcion="Línea de tiempo construida a partir de las declaraciones persistentes; no inventa fechas de ingreso o retiro."
      >
        <EstadoCarga error={error} cargando={historial === null && !error} />
        {historial ? (
          historial.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No hay declaraciones para esta persona.
            </p>
          ) : (
            <ol className="relative space-y-5 border-l border-stone-200 pl-6">
              {historial.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[35px] top-2 flex h-7 w-7 items-center justify-center rounded-full border-4 border-white bg-amber-100 text-amber-800 shadow-sm">
                    <CalendarClock size={13} />
                  </span>
                  <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-stone-100 px-1.5 text-xs font-semibold text-stone-500">
                          #{item.posicion}
                        </span>
                        <span className="font-semibold text-stone-900">
                          {formatearFecha(item.fechaDeclaracion)}
                        </span>
                        <Badge tono="principal">{hojaLabel(item.hojaOrigen)}</Badge>
                        {item.esDerivado ? <Badge tono="lima">Derivado</Badge> : null}
                      </div>
                      <Badge tono={item.estadoDeclaracion === 'VALIDA' ? 'verde' : 'ambar'}>
                        {item.estadoDeclaracion === 'VALIDA' ? 'Válida' : 'Pendiente'}
                      </Badge>
                    </div>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
                      <div>
                        <dt className="text-xs text-stone-500">Cargo</dt>
                        <dd className="mt-0.5 text-stone-900">
                          {textoOGuion(item.cargoDeclarante)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-stone-500">Proceso</dt>
                        <dd className="mt-0.5 text-stone-900">{textoOGuion(item.proceso)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-stone-500">Subproceso</dt>
                        <dd className="mt-0.5 text-stone-900">{textoOGuion(item.subproceso)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-stone-500">Municipio</dt>
                        <dd className="mt-0.5 text-stone-900">{textoOGuion(item.municipio)}</dd>
                      </div>
                    </dl>
                    <p className="mt-3 text-xs text-stone-400">
                      Registro derivado de la declaración persistida {item.id.slice(0, 8)}.
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )
        ) : null}
      </Panel>
    </div>
  );
}
