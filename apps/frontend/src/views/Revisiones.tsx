import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  Layers,
  UserRound,
} from 'lucide-react';
import {
  ESTADOS_REVISION,
  PRIORIDADES_REVISION,
  TIPOS_REVISION,
  type EstadoRevision,
  type HistorialRevisionDetalle,
  type PrioridadRevision,
  type RevisionDetalle,
  type TipoRevision,
} from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  BloqueJson,
  Cabecera,
  EstadoCarga,
  FilaVacia,
  formatearFecha,
  formatearFechaHora,
  formatearNumero,
  hojaLabel,
  Paginacion,
  Panel,
  Tabla,
  textoOGuion,
} from '../components/ui';

const ESTADOS = ESTADOS_REVISION;
const TIPOS = TIPOS_REVISION;
const PRIORIDADES = PRIORIDADES_REVISION;
const TAKE = 100;

function tonoEstado(estado: EstadoRevision): 'ambar' | 'verde' | 'gris' {
  if (estado === 'PENDIENTE') return 'ambar';
  if (estado === 'RESUELTO') return 'verde';
  return 'gris';
}

function tonoPrioridad(prioridad: PrioridadRevision): 'rojo' | 'ambar' | 'gris' {
  if (prioridad === 'ALTA') return 'rojo';
  if (prioridad === 'MEDIA') return 'ambar';
  return 'gris';
}

export function Revisiones() {
  const [estado, setEstado] = useState<EstadoRevision | ''>('PENDIENTE');
  const [tipo, setTipo] = useState<TipoRevision | ''>('');
  const [prioridad, setPrioridad] = useState<PrioridadRevision | ''>('');
  const [asignado, setAsignado] = useState('');
  const [revisiones, setRevisiones] = useState<RevisionDetalle[] | null>(null);
  const [seleccionada, setSeleccionada] = useState<RevisionDetalle | null>(null);
  const [seleccionadas, setSeleccionadas] = useState<Set<string>>(new Set());
  const [nuevoEstado, setNuevoEstado] = useState<EstadoRevision>('RESUELTO');
  const [nuevaPrioridad, setNuevaPrioridad] = useState<PrioridadRevision>('MEDIA');
  const [nuevoAsignado, setNuevoAsignado] = useState('');
  const [resolucion, setResolucion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [accionMasiva, setAccionMasiva] = useState<EstadoRevision>('RESUELTO');
  const [resolucionMasiva, setResolucionMasiva] = useState('');
  const [guardandoMasivo, setGuardandoMasivo] = useState(false);
  const [historial, setHistorial] = useState<HistorialRevisionDetalle[]>([]);

  function seleccionar(revision: RevisionDetalle | null) {
    setSeleccionada(revision);
    setNuevoEstado(
      revision?.estado === 'PENDIENTE' ? 'RESUELTO' : revision?.estado ?? 'RESUELTO',
    );
    setNuevaPrioridad(revision?.prioridad ?? 'MEDIA');
    setNuevoAsignado(revision?.asignadoA ?? '');
    setResolucion(revision?.resolucion ?? '');
  }

  function alternarSeleccion(id: string) {
    setSeleccionadas((anteriores) => {
      const siguientes = new Set(anteriores);
      if (siguientes.has(id)) siguientes.delete(id);
      else siguientes.add(id);
      return siguientes;
    });
  }

  useEffect(() => {
    let activo = true;
    setRevisiones(null);
    setSeleccionadas(new Set());
    setError(null);
    setHayMas(false);
    api
      .revisiones({
        take: TAKE,
        estado: estado || undefined,
        tipo: tipo || undefined,
        prioridad: prioridad || undefined,
        asignado: asignado.trim() || undefined,
      })
      .then((valor) => {
        if (activo) {
          setRevisiones(valor);
          setHayMas(valor.length === TAKE);
          seleccionar(valor[0] ?? null);
        }
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [estado, tipo, prioridad, asignado]);

  useEffect(() => {
    let activo = true;
    if (!seleccionada) {
      setHistorial([]);
      return () => {
        activo = false;
      };
    }
    api
      .historialRevision(seleccionada.id)
      .then((valor) => {
        if (activo) setHistorial(valor);
      })
      .catch(() => {
        if (activo) setHistorial([]);
      });
    return () => {
      activo = false;
    };
  }, [seleccionada?.id]);

  async function cargarMas() {
    if (!revisiones || cargandoMas) return;
    setCargandoMas(true);
    setError(null);
    try {
      const valor = await api.revisiones({
        skip: revisiones.length,
        take: TAKE,
        estado: estado || undefined,
        tipo: tipo || undefined,
        prioridad: prioridad || undefined,
        asignado: asignado.trim() || undefined,
      });
      setRevisiones((anteriores) => [...(anteriores ?? []), ...valor]);
      setHayMas(valor.length === TAKE);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setCargandoMas(false);
    }
  }

  async function recargar() {
    const valor = await api.revisiones({
      take: TAKE,
      estado: estado || undefined,
      tipo: tipo || undefined,
      prioridad: prioridad || undefined,
      asignado: asignado.trim() || undefined,
    });
    setRevisiones(valor);
    setHayMas(valor.length === TAKE);
    return valor;
  }

  async function guardar() {
    if (!seleccionada) return;
    setGuardando(true);
    setError(null);
    try {
      const actualizada = await api.resolverRevision(seleccionada.id, {
        estado: nuevoEstado,
        resolucion: resolucion.trim() || undefined,
        resueltoPor: 'admin',
        prioridad: nuevaPrioridad,
        asignadoA: nuevoAsignado.trim() || null,
      });
      const historialActualizado = await api
        .historialRevision(actualizada.id)
        .catch(() => historial);
      setHistorial(historialActualizado);
      const restantes =
        revisiones?.map((revision) => (revision.id === actualizada.id ? actualizada : revision)) ??
        null;
      setRevisiones(restantes);
      if (estado === 'PENDIENTE' && actualizada.estado !== 'PENDIENTE') {
        const filtradas = restantes?.filter((revision) => revision.id !== actualizada.id) ?? null;
        setRevisiones(filtradas);
        setSeleccionadas((anteriores) => {
          const siguientes = new Set(anteriores);
          siguientes.delete(actualizada.id);
          return siguientes;
        });
        seleccionar(filtradas?.[0] ?? null);
      } else {
        seleccionar(actualizada);
      }
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setGuardando(false);
    }
  }

  async function aplicarMasivo() {
    if (seleccionadas.size === 0) return;
    setGuardandoMasivo(true);
    setError(null);
    try {
      await api.accionMasivaRevisiones({
        ids: [...seleccionadas],
        estado: accionMasiva,
        resolucion: resolucionMasiva.trim() || undefined,
        resueltoPor: 'admin',
      });
      const valor = await recargar();
      setSeleccionadas(new Set());
      seleccionar(valor[0] ?? null);
      setResolucionMasiva('');
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setGuardandoMasivo(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
      <Panel
        titulo="Bandeja de revisión"
        descripcion={`Casos ambiguos detectados por el sincronizador.${
          revisiones ? ` ${formatearNumero(revisiones.length)} resultados cargados.` : ''
        }`}
        acciones={
          <div className="flex flex-wrap gap-2">
            <select
              value={estado}
              onChange={(evento) => setEstado(evento.target.value as EstadoRevision | '')}
              aria-label="Filtrar por estado"
              className="field w-auto"
            >
              <option value="">Todos los estados</option>
              {ESTADOS.map((entrada) => (
                <option key={entrada} value={entrada}>
                  {entrada === 'PENDIENTE'
                    ? 'Pendientes'
                    : entrada === 'RESUELTO'
                      ? 'Resueltos'
                      : 'Descartados'}
                </option>
              ))}
            </select>
            <select
              value={tipo}
              onChange={(evento) => setTipo(evento.target.value as TipoRevision | '')}
              aria-label="Filtrar por tipo"
              className="field w-auto"
            >
              <option value="">Todos los tipos</option>
              {TIPOS.map((entrada) => (
                <option key={entrada} value={entrada}>
                  {entrada.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
            <select
              value={prioridad}
              onChange={(evento) => setPrioridad(evento.target.value as PrioridadRevision | '')}
              aria-label="Filtrar por prioridad"
              className="field w-auto"
            >
              <option value="">Todas las prioridades</option>
              {PRIORIDADES.map((entrada) => (
                <option key={entrada} value={entrada}>
                  {entrada === 'ALTA' ? 'Alta' : entrada === 'MEDIA' ? 'Media' : 'Baja'}
                </option>
              ))}
            </select>
            <input
              value={asignado}
              onChange={(evento) => setAsignado(evento.target.value)}
              placeholder="Asignado a"
              aria-label="Filtrar por responsable"
              className="field w-auto"
            />
          </div>
        }
      >
        <EstadoCarga error={error} cargando={revisiones === null && !error} />
        {revisiones ? (
          <>
            {seleccionadas.size > 0 ? (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <span className="text-sm font-medium text-emerald-900">
                  {seleccionadas.size} seleccionadas
                </span>
                <select
                  value={accionMasiva}
                  onChange={(evento) => setAccionMasiva(evento.target.value as EstadoRevision)}
                  aria-label="Acción masiva"
                  className="field w-auto"
                >
                  {ESTADOS.map((entrada) => (
                    <option key={entrada} value={entrada}>
                      {entrada === 'PENDIENTE'
                        ? 'Dejar pendientes'
                        : entrada === 'RESUELTO'
                          ? 'Marcar resueltas'
                          : 'Descartar'}
                    </option>
                  ))}
                </select>
                <input
                  value={resolucionMasiva}
                  onChange={(evento) => setResolucionMasiva(evento.target.value)}
                  placeholder="Resolución masiva (opcional)"
                  aria-label="Resolución masiva"
                  className="field w-auto flex-1"
                />
                <button
                  type="button"
                  onClick={() => void aplicarMasivo()}
                  disabled={guardandoMasivo}
                  className="btn-primary"
                >
                  <Layers size={15} /> {guardandoMasivo ? 'Aplicando…' : 'Aplicar'}
                </button>
                <button
                  type="button"
                  onClick={() => setSeleccionadas(new Set())}
                  className="btn-secondary"
                >
                  Limpiar
                </button>
              </div>
            ) : null}
            <Tabla>
              <Cabecera
                columnas={[
                  '',
                  'Tipo',
                  'Prioridad',
                  'Asignado',
                  'Hoja',
                  'Fila',
                  'Cédula',
                  'Estado',
                  'Fecha',
                ]}
              />
              {revisiones.length === 0 ? (
                <FilaVacia
                  columnas={9}
                  mensaje="No hay revisiones con los filtros seleccionados."
                />
              ) : (
                <tbody>
                  {revisiones.map((revision) => (
                    <tr
                      key={revision.id}
                      tabIndex={0}
                      role="button"
                      onClick={() => seleccionar(revision)}
                      onKeyDown={(evento) => {
                        if (evento.key === 'Enter' || evento.key === ' ') {
                          evento.preventDefault();
                          seleccionar(revision);
                        }
                      }}
                      className={`cursor-pointer border-b border-stone-100 transition last:border-b-0 hover:bg-stone-50 focus:bg-emerald-50/60 ${
                        seleccionada?.id === revision.id ? 'bg-emerald-50' : ''
                      }`}
                    >
                      <td className="px-3 py-3" onClick={(evento) => evento.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={seleccionadas.has(revision.id)}
                          onChange={() => alternarSeleccion(revision.id)}
                          aria-label={`Seleccionar revisión ${revision.id}`}
                          className="h-4 w-4 rounded border-stone-300 text-emerald-700"
                        />
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-stone-600">
                        {revision.tipoRevision.replaceAll('_', ' ')}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tono={tonoPrioridad(revision.prioridad)}>{revision.prioridad}</Badge>
                      </td>
                      <td className="px-3 py-3 text-xs text-stone-600">
                        {textoOGuion(revision.asignadoA)}
                      </td>
                      <td className="px-3 py-3">
                        {revision.hojaOrigen ? hojaLabel(revision.hojaOrigen) : '—'}
                      </td>
                      <td className="px-3 py-3 text-stone-500">{revision.filaOrigen ?? '—'}</td>
                      <td className="px-3 py-3 font-mono text-xs">
                        {textoOGuion(revision.cedulaDetectada)}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tono={tonoEstado(revision.estado)}>{revision.estado}</Badge>
                      </td>
                      <td className="px-3 py-3 text-stone-500">
                        {formatearFecha(revision.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
            </Tabla>
            {revisiones.length > 0 ? (
              <Paginacion
                mostrados={revisiones.length}
                hayMas={hayMas}
                cargando={cargandoMas}
                onCargarMas={() => void cargarMas()}
              />
            ) : null}
          </>
        ) : null}
      </Panel>

      <Panel titulo="Detalle de la revisión" descripcion="Motivo, datos originales y resolución.">
        {seleccionada ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <ClipboardCheck className="text-amber-600" size={18} />
              <Badge tono="ambar">{seleccionada.tipoRevision.replaceAll('_', ' ')}</Badge>
              <Badge tono={tonoEstado(seleccionada.estado)}>{seleccionada.estado}</Badge>
              <Badge tono={tonoPrioridad(seleccionada.prioridad)}>
                Prioridad {seleccionada.prioridad.toLowerCase()}
              </Badge>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm text-stone-700">{seleccionada.motivo}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-stone-500">Hoja</dt>
                <dd>{seleccionada.hojaOrigen ? hojaLabel(seleccionada.hojaOrigen) : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Fila</dt>
                <dd>{seleccionada.filaOrigen ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Código</dt>
                <dd>{textoOGuion(seleccionada.codigoDetectado)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Cédula</dt>
                <dd className="font-mono">{textoOGuion(seleccionada.cedulaDetectada)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Asignado a</dt>
                <dd>{textoOGuion(seleccionada.asignadoA)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Resuelto por</dt>
                <dd>{textoOGuion(seleccionada.resueltoPor)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Fecha de resolución</dt>
                <dd>{formatearFecha(seleccionada.resueltoEn)}</dd>
              </div>
            </dl>
            <BloqueJson titulo="Datos normalizados" valor={seleccionada.datosNormalizados} />
            {seleccionada.resolucion ? (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-medium text-emerald-700">Resolución</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-900">
                  {seleccionada.resolucion}
                </p>
              </div>
            ) : null}
            <div className="mt-4 space-y-3 border-t border-stone-200 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-stone-500">
                  Estado
                  <select
                    value={nuevoEstado}
                    onChange={(evento) => setNuevoEstado(evento.target.value as EstadoRevision)}
                    className="field mt-1"
                  >
                    {ESTADOS.map((entrada) => (
                      <option key={entrada} value={entrada}>
                        {entrada}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-stone-500">
                  Prioridad
                  <select
                    value={nuevaPrioridad}
                    onChange={(evento) =>
                      setNuevaPrioridad(evento.target.value as PrioridadRevision)
                    }
                    className="field mt-1"
                  >
                    {PRIORIDADES.map((entrada) => (
                      <option key={entrada} value={entrada}>
                        {entrada}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-xs text-stone-500">
                Asignado a
                <div className="relative mt-1">
                  <UserRound
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                    size={14}
                  />
                  <input
                    value={nuevoAsignado}
                    onChange={(evento) => setNuevoAsignado(evento.target.value)}
                    placeholder="Responsable del caso"
                    className="field pl-9"
                  />
                </div>
              </label>
              <label className="block text-xs text-stone-500">
                Resolución
                <textarea
                  value={resolucion}
                  onChange={(evento) => setResolucion(evento.target.value)}
                  rows={3}
                  placeholder="Describe la decisión tomada"
                  className="field mt-1"
                />
              </label>
              <button
                type="button"
                onClick={() => void guardar()}
                disabled={guardando}
                className="btn-primary"
              >
                <CheckCircle2 size={16} /> {guardando ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
            <div className="mt-5 border-t border-stone-200 pt-4">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                <History size={14} /> Historial de resolución
              </p>
              {historial.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">Sin movimientos registrados.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {historial.map((entrada) => (
                    <li
                      key={entrada.id}
                      className="rounded-lg border border-stone-100 bg-stone-50/70 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-stone-800">{entrada.accion}</span>
                        <span className="text-stone-400">
                          {formatearFechaHora(entrada.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-stone-600">
                        {textoOGuion(entrada.usuario)} · {textoOGuion(entrada.razon)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-stone-500">Selecciona una revisión.</p>
        )}
      </Panel>
    </div>
  );
}
