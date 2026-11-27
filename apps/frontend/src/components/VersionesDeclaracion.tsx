import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { VersionDeclaracionDetalle } from '@conflictos/shared';
import { api } from '../api';
import { Badge, BloqueJson, EstadoCarga, formatearFecha } from './ui';

export function VersionesDeclaracion({
  declaracionId,
  onCerrar,
}: {
  declaracionId: string;
  onCerrar: () => void;
}) {
  const [versiones, setVersiones] = useState<VersionDeclaracionDetalle[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    setVersiones(null);
    setError(null);
    api
      .versionesDeclaracion(declaracionId)
      .then((valor) => {
        if (activo) setVersiones(valor);
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [declaracionId]);

  useEffect(() => {
    const manejar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', manejar);
    return () => window.removeEventListener('keydown', manejar);
  }, [onCerrar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-versiones"
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4">
          <div>
            <h2 id="titulo-versiones" className="text-lg font-semibold text-stone-900">
              Versiones de la declaración
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Historial inmutable generado por la sincronización. La versión más reciente aparece
              primero.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar versiones"
            className="rounded-lg p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <EstadoCarga error={error} cargando={versiones === null && !error} />
          {versiones?.map((version, indice) => (
            <details
              key={version.id}
              open={indice === 0}
              className="rounded-xl border border-stone-200 bg-stone-50/60"
            >
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-stone-900">
                    Versión {version.numeroVersion}
                  </span>
                  <Badge tono={indice === 0 ? 'verde' : 'gris'}>
                    {indice === 0 ? 'Actual' : 'Histórica'}
                  </Badge>
                </div>
                <span className="text-xs text-stone-500">{formatearFecha(version.createdAt)}</span>
              </summary>
              <div className="space-y-3 border-t border-stone-200 px-4 py-4">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">
                      Motivo
                    </dt>
                    <dd className="mt-1 text-sm text-stone-700">
                      {version.motivo ?? 'Sin motivo registrado'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">
                      Hash SHA-256
                    </dt>
                    <dd className="mt-1 break-all font-mono text-xs text-stone-600">
                      {version.hashContenido}
                    </dd>
                  </div>
                </dl>
                <BloqueJson titulo="Datos de la versión" valor={version.datosDeclaracion} />
              </div>
            </details>
          ))}
          {versiones?.length === 0 ? (
            <p className="rounded-xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
              No hay versiones registradas para esta declaración.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
