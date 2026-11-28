import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Filter,
  ListOrdered,
  X,
} from 'lucide-react';
import type { EstadoDeclaracion, HistorialItem } from '@conflictos/shared';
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

export function Historial({ personaId }: { personaId: string }) {
  const [historial, setHistorial] = useState<HistorialItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [relacion, setRelacion] = useState('');
  const [estado, setEstado] = useState<EstadoDeclaracion | ''>('');
  const [texto, setTexto] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');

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

  const relaciones = useMemo(
    () =>
      Array.from(new Set((historial ?? []).map((item) => item.tipoConflicto).filter(Boolean))).sort(
        (a, b) => (a ?? '').localeCompare(b ?? '', 'es'),
      ),
    [historial],
  );
  const historialFiltrado = useMemo(() => {
    let lista = historial ?? [];
    const termino = texto.trim().toLowerCase();
    if (relacion) lista = lista.filter((item) => item.tipoConflicto === relacion);
    if (estado) lista = lista.filter((item) => item.estadoDeclaracion === estado);
    if (termino) {
      lista = lista.filter((item) =>
        `${item.nombreDeclarante ?? ''} ${item.cedulaDeclarante ?? ''} ${item.nombreDeclarado ?? ''} ${item.cargoDeclarado ?? ''} ${item.proceso ?? ''}`
          .toLowerCase()
          .includes(termino),
      );
    }
    if (desde) {
      lista = lista.filter((item) => (item.fechaDeclaracion ?? '').slice(0, 10) >= desde);
    }
    if (hasta) {
      lista = lista.filter((item) => (item.fechaDeclaracion ?? '').slice(0, 10) <= hasta);
    }
    return lista;
  }, [historial, relacion, estado, texto, desde, hasta]);

  const validas = historial?.filter((item) => item.estadoDeclaracion === 'VALIDA').length ?? 0;
  const pendientes =
    historial?.filter((item) => item.estadoDeclaracion === 'PENDIENTE_REVISION').length ?? 0;

  return (
    <div className="space-y-6">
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
        titulo="Historial de declaraciones"
        descripcion={`${historialFiltrado.length} de ${historial?.length ?? 0} registros visibles.`}
        acciones={
          <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2 lg:grid-cols-3 xl:w-[36rem]">
            <label className="relative sm:col-span-2 lg:col-span-3">
              <Filter
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                size={15}
              />
              <input
                value={texto}
                onChange={(evento) => setTexto(evento.target.value)}
                placeholder="Declarante, declarado, proceso…"
                aria-label="Filtrar historial"
                className="field pl-9 pr-9"
              />
              {texto ? (
                <button
                  type="button"
                  onClick={() => setTexto('')}
                  aria-label="Limpiar filtro"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                >
                  <X size={14} />
                </button>
              ) : null}
            </label>
            <select
              value={relacion}
              onChange={(evento) => setRelacion(evento.target.value)}
              aria-label="Filtrar por relación"
              className="field"
            >
              <option value="">Todas las relaciones</option>
              {relaciones.map((valor) => (
                <option key={valor} value={valor ?? ''}>
                  {valor}
                </option>
              ))}
            </select>
            <select
              value={estado}
              onChange={(evento) => setEstado(evento.target.value as EstadoDeclaracion | '')}
              aria-label="Filtrar por estado"
              className="field"
            >
              <option value="">Todos los estados</option>
              <option value="VALIDA">Válidas</option>
              <option value="PENDIENTE_REVISION">Pendientes</option>
            </select>
            <input
              type="date"
              value={desde}
              onChange={(evento) => setDesde(evento.target.value)}
              aria-label="Fecha desde"
              className="field"
            />
            <input
              type="date"
              value={hasta}
              onChange={(evento) => setHasta(evento.target.value)}
              aria-label="Fecha hasta"
              className="field"
            />
          </div>
        }
      >
        <EstadoCarga error={error} cargando={historial === null && !error} />
        {historial ? (
          historialFiltrado.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No hay declaraciones que coincidan con los filtros.
            </p>
          ) : (
            <ol className="relative space-y-5 border-l border-stone-200 pl-6">
              {historialFiltrado.map((item) => (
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
                        <dt className="text-xs text-stone-500">Declarante</dt>
                        <dd className="mt-0.5 font-medium text-stone-900">
                          {textoOGuion(item.nombreDeclarante)}
                        </dd>
                        <dd className="mt-0.5 font-mono text-xs text-stone-500">
                          {textoOGuion(item.cedulaDeclarante)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-stone-500">Persona declarada</dt>
                        <dd className="mt-0.5 font-medium text-stone-900">
                          {textoOGuion(item.nombreDeclarado)}
                        </dd>
                        {item.cargoDeclarado ? (
                          <dd className="mt-0.5 text-xs text-stone-500">{item.cargoDeclarado}</dd>
                        ) : null}
                      </div>
                      <div>
                        <dt className="text-xs text-stone-500">Relación</dt>
                        <dd className="mt-0.5 font-medium text-emerald-800">
                          {textoOGuion(item.tipoConflicto)}
                        </dd>
                      </div>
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
