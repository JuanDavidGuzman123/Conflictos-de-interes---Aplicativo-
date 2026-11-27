import { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import {
  ESTADOS_REVISION,
  TIPOS_REVISION,
  type EstadoRevision,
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
  formatearNumero,
  hojaLabel,
  Paginacion,
  Panel,
  Tabla,
  textoOGuion,
} from '../components/ui';

const ESTADOS = ESTADOS_REVISION;
const TIPOS = TIPOS_REVISION;
const TAKE = 100;

function tonoEstado(estado: EstadoRevision): 'ambar' | 'verde' | 'gris' {
  if (estado === 'PENDIENTE') return 'ambar';
  if (estado === 'RESUELTO') return 'verde';
  return 'gris';
}

export function Revisiones() {
  const [estado, setEstado] = useState<EstadoRevision | ''>('PENDIENTE');
  const [tipo, setTipo] = useState<TipoRevision | ''>('');
  const [revisiones, setRevisiones] = useState<RevisionDetalle[] | null>(null);
  const [seleccionada, setSeleccionada] = useState<RevisionDetalle | null>(null);
  const [nuevoEstado, setNuevoEstado] = useState<EstadoRevision>('RESUELTO');
  const [resolucion, setResolucion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);

  function seleccionar(revision: RevisionDetalle | null) {
    setSeleccionada(revision);
    setNuevoEstado(
      revision?.estado === 'PENDIENTE' ? 'RESUELTO' : revision?.estado ?? 'RESUELTO',
    );
    setResolucion(revision?.resolucion ?? '');
  }

  useEffect(() => {
    let activo = true;
    setRevisiones(null);
    setError(null);
    setHayMas(false);
    api
      .revisiones({ take: TAKE, estado: estado || undefined, tipo: tipo || undefined })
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
  }, [estado, tipo]);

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
      });
      setRevisiones((anteriores) => [...(anteriores ?? []), ...valor]);
      setHayMas(valor.length === TAKE);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setCargandoMas(false);
    }
  }

  async function resolver() {
    if (!seleccionada) return;
    setGuardando(true);
    setError(null);
    try {
      const actualizada = await api.resolverRevision(seleccionada.id, {
        estado: nuevoEstado,
        resolucion: resolucion.trim() || undefined,
        resueltoPor: 'admin',
      });
      const restantes =
        revisiones?.map((revision) => (revision.id === actualizada.id ? actualizada : revision)) ?? null;
      setRevisiones(restantes);
      if (estado === 'PENDIENTE' && actualizada.estado !== 'PENDIENTE') {
        const filtradas = restantes?.filter((revision) => revision.id !== actualizada.id) ?? null;
        setRevisiones(filtradas);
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

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
      <Panel
        titulo="Bandeja de revisión"
        descripcion={`Casos ambiguos detectados por el sincronizador, con sus datos crudos.${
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
                  {entrada === 'PENDIENTE' ? 'Pendientes' : entrada === 'RESUELTO' ? 'Resueltos' : 'Descartados'}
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
          </div>
        }
      >
        <EstadoCarga error={error} cargando={revisiones === null && !error} />
        {revisiones ? (
          <>
            <Tabla>
              <Cabecera columnas={['Tipo', 'Hoja', 'Fila', 'Cédula', 'Estado', 'Fecha']} />
              {revisiones.length === 0 ? (
                <FilaVacia columnas={6} mensaje="No hay revisiones con los filtros seleccionados." />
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
                      <td className="px-3 py-3 text-xs font-medium text-stone-600">
                        {revision.tipoRevision.replaceAll('_', ' ')}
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
                <dt className="text-xs text-stone-500">Resuelto por</dt>
                <dd>{textoOGuion(seleccionada.resueltoPor)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Fecha de resolución</dt>
                <dd>{formatearFecha(seleccionada.resueltoEn)}</dd>
              </div>
            </dl>
            <BloqueJson titulo="Datos crudos" valor={seleccionada.datosCrudos} />
            <BloqueJson titulo="Datos normalizados" valor={seleccionada.datosNormalizados} />
            {seleccionada.resolucion ? (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-medium text-emerald-700">Resolución</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-900">{seleccionada.resolucion}</p>
              </div>
            ) : null}
            <div className="mt-4 space-y-3 border-t border-stone-200 pt-4">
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
                onClick={() => void resolver()}
                disabled={guardando}
                className="btn-primary"
              >
                <CheckCircle2 size={16} /> {guardando ? 'Guardando…' : 'Guardar resolución'}
              </button>
            </div>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-stone-500">Selecciona una revisión.</p>
        )}
      </Panel>
    </div>
  );
}
