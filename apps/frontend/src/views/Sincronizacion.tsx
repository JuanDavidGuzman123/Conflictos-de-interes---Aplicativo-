import { useEffect, useState } from 'react';
import { AlertCircle, Play, RefreshCw, RotateCcw } from 'lucide-react';
import type {
  ComparativaSincronizacion,
  EstadoSincronizacion,
  SincronizacionDetalle,
} from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  Cabecera,
  EstadoCarga,
  FilaVacia,
  formatearFechaHora,
  formatearNumero,
  Panel,
  Tabla,
} from '../components/ui';

function tonoEstado(estado: EstadoSincronizacion): 'verde' | 'ambar' | 'rojo' | 'gris' {
  if (estado === 'COMPLETADA') return 'verde';
  if (estado === 'EN_CURSO') return 'ambar';
  if (estado === 'FALLIDA') return 'rojo';
  return 'gris';
}

export function Sincronizacion() {
  const [sincronizaciones, setSincronizaciones] = useState<SincronizacionDetalle[] | null>(null);
  const [seleccionada, setSeleccionada] = useState<SincronizacionDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [comparativa, setComparativa] = useState<ComparativaSincronizacion | null>(null);
  const [ejecutando, setEjecutando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    Promise.all([api.sincronizaciones(20), api.comparativaSincronizacion()])
      .then(([valor, comparacion]) => {
        if (activo) {
          setSincronizaciones(valor);
          setSeleccionada(valor[0] ?? null);
          setComparativa(comparacion);
        }
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [recarga]);

  function recargar() {
    setSincronizaciones(null);
    setError(null);
    setRecarga((valor) => valor + 1);
  }

  async function ejecutar() {
    setEjecutando(true);
    setAviso(null);
    setError(null);
    try {
      const respuesta = await api.ejecutarSincronizacion();
      setAviso(respuesta.mensaje);
      window.setTimeout(recargar, 1500);
      window.setTimeout(recargar, 6000);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setEjecutando(false);
    }
  }

  async function reintentar(id: string) {
    setEjecutando(true);
    setAviso(null);
    setError(null);
    try {
      const respuesta = await api.reintentarSincronizacion(id);
      setAviso(respuesta.mensaje);
      window.setTimeout(recargar, 1500);
      window.setTimeout(recargar, 6000);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setEjecutando(false);
    }
  }

  return (
    <div className="space-y-6">
      {aviso ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {aviso}
        </div>
      ) : null}
      {comparativa ? (
        <Panel
          titulo="Comparativa de la última ejecución"
          descripcion="Diferencias frente a la ejecución anterior inmediata."
          acciones={
            <button
              type="button"
              onClick={() => void ejecutar()}
              disabled={ejecutando}
              className="btn-primary"
            >
              {ejecutando ? (
                <RefreshCw className="animate-spin" size={16} />
              ) : (
                <Play size={16} />
              )}
              {ejecutando ? 'Iniciando…' : 'Ejecutar ahora'}
            </button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {comparativa.diferencias.map((diferencia) => (
              <div
                key={diferencia.campo}
                className="rounded-xl border border-stone-100 bg-stone-50/60 p-3"
              >
                <p className="text-xs text-stone-500">{diferencia.etiqueta}</p>
                <p className="mt-1 text-xl font-semibold text-stone-900">
                  {formatearNumero(diferencia.actual)}
                </p>
                <p
                  className={`mt-1 text-xs ${
                    diferencia.delta > 0
                      ? 'text-emerald-700'
                      : diferencia.delta < 0
                        ? 'text-red-600'
                        : 'text-stone-400'
                  }`}
                >
                  {diferencia.delta > 0 ? '+' : ''}
                  {formatearNumero(diferencia.delta)} vs. anterior
                </p>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <Panel
          titulo="Sincronizaciones"
        descripcion={`Historial de ejecuciones del worker sobre el Excel fuente.${
          sincronizaciones ? ` ${formatearNumero(sincronizaciones.length)} ejecuciones cargadas.` : ''
        }`}
        acciones={
          <button type="button" onClick={recargar} className="btn-secondary">
            <RefreshCw className={sincronizaciones === null ? 'animate-spin' : ''} size={16} />
            Actualizar
          </button>
        }
      >
        <EstadoCarga error={error} cargando={sincronizaciones === null && !error} />
        {sincronizaciones ? (
          <Tabla>
            <Cabecera
              columnas={['Inicio', 'Fin', 'Estado', 'Filas', 'Revisiones', 'Errores', '']}
            />
            {sincronizaciones.length === 0 ? (
              <FilaVacia columnas={7} mensaje="Todavía no hay sincronizaciones registradas." />
            ) : (
              <tbody>
                {sincronizaciones.map((sincronizacion) => (
                  <tr
                    key={sincronizacion.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => setSeleccionada(sincronizacion)}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Enter' || evento.key === ' ') {
                        evento.preventDefault();
                        setSeleccionada(sincronizacion);
                      }
                    }}
                    className={`cursor-pointer border-b border-stone-100 transition last:border-b-0 hover:bg-stone-50 focus:bg-emerald-50/60 ${
                      seleccionada?.id === sincronizacion.id ? 'bg-emerald-50' : ''
                    }`}
                  >
                    <td className="px-3 py-3">{formatearFechaHora(sincronizacion.inicio)}</td>
                    <td className="px-3 py-3 text-stone-500">
                      {formatearFechaHora(sincronizacion.fin)}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tono={tonoEstado(sincronizacion.estado)}>
                        {sincronizacion.estado}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">{formatearNumero(sincronizacion.filasLeidas)}</td>
                    <td className="px-3 py-3">
                      {formatearNumero(sincronizacion.revisionesCreadas)}
                    </td>
                    <td className="px-3 py-3">
                      {formatearNumero(sincronizacion.errores?.length ?? 0)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {sincronizacion.estado === 'FALLIDA' ||
                      sincronizacion.estado === 'ABORTADA' ? (
                        <button
                          type="button"
                          onClick={(evento) => {
                            evento.stopPropagation();
                            void reintentar(sincronizacion.id);
                          }}
                          disabled={ejecutando}
                          title="Reintentar sincronización"
                          aria-label="Reintentar sincronización"
                          className="rounded-lg p-1.5 text-amber-600 transition hover:bg-amber-50 hover:text-amber-800 disabled:opacity-50"
                        >
                          <RotateCcw size={15} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </Tabla>
        ) : null}
      </Panel>

      <Panel
        titulo="Detalle de la ejecución"
        descripcion="Métricas y errores de la sincronización seleccionada."
      >
        {seleccionada ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tono={tonoEstado(seleccionada.estado)}>{seleccionada.estado}</Badge>
              <span className="text-xs text-stone-500">
                {formatearFechaHora(seleccionada.inicio)}
              </span>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Filas leídas</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {formatearNumero(seleccionada.filasLeidas)}
                </dd>
              </div>
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Insertadas</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {formatearNumero(seleccionada.filasInsertadas)}
                </dd>
              </div>
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Actualizadas</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {formatearNumero(seleccionada.filasActualizadas)}
                </dd>
              </div>
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Versionadas</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {formatearNumero(seleccionada.filasVersionadas)}
                </dd>
              </div>
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Duplicados</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {formatearNumero(seleccionada.duplicadosDetectados)}
                </dd>
              </div>
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Revisiones creadas</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {formatearNumero(seleccionada.revisionesCreadas)}
                </dd>
              </div>
            </dl>
            <div className="mt-4 break-all rounded-lg bg-stone-50 p-3 font-mono text-[11px] text-stone-500">
              SHA-256: {seleccionada.archivoHash}
            </div>
            {seleccionada.mensaje ? (
              <p className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
                {seleccionada.mensaje}
              </p>
            ) : null}
            {seleccionada.errores && seleccionada.errores.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {seleccionada.errores.map((entrada) => (
                  <li
                    key={entrada.id}
                    className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3"
                  >
                    <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={14} />
                    <div className="text-sm">
                      <p className="font-medium text-red-700">{entrada.codigoError}</p>
                      <p className="text-red-900">{entrada.mensaje}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p className="py-8 text-center text-sm text-stone-500">Selecciona una sincronización.</p>
        )}
        </Panel>
      </div>
    </div>
  );
}
