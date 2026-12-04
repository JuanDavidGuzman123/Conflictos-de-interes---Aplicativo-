import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  FileText,
  History,
  Layers,
  UserRound,
} from 'lucide-react';
import type { EstadoDeclaracion, PersonaDetalle } from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  Cabecera,
  EstadoCarga,
  FilaVacia,
  formatearFecha,
  formatearNumero,
  hojaLabel,
  iniciales,
  Panel,
  StatCard,
  Tabla,
  textoOGuion,
} from '../components/ui';
import { VersionesDeclaracion } from '../components/VersionesDeclaracion';
import { Historial } from './Historial';

const categoriasVisibles = (hojas: PersonaDetalle['categoriaOrigen']): PersonaDetalle['categoriaOrigen'] =>
  hojas.filter((hoja) => hoja !== 'IDENTIFICACION');

export function FichaPersona({
  personaId,
  onVolver,
}: {
  personaId: string;
  onVolver: () => void;
}) {
  const [persona, setPersona] = useState<PersonaDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versionesId, setVersionesId] = useState<string | null>(null);
  const [filtroDeclarante, setFiltroDeclarante] = useState('');
  const [filtroDeclarado, setFiltroDeclarado] = useState('');
  const [filtroRelacion, setFiltroRelacion] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<EstadoDeclaracion | ''>('');
  const [filtroDesde, setFiltroDesde] = useState('');
  const [filtroHasta, setFiltroHasta] = useState('');
  const [ordenDeclaraciones, setOrdenDeclaraciones] = useState<
    'RELEVANCIA' | 'RECIENTE' | 'ANTIGUA' | 'FILA'
  >('RELEVANCIA');

  useEffect(() => {
    let activo = true;
    setPersona(null);
    setError(null);
    api
      .persona(personaId)
      .then((valor) => {
        if (activo) setPersona(valor);
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [personaId]);

  const declaraciones = persona?.declaraciones ?? [];
  const pendientesRevision = declaraciones.filter(
    (declaracion) => declaracion.estadoDeclaracion === 'PENDIENTE_REVISION',
  ).length;
  const relaciones = useMemo(
    () =>
      Array.from(
        new Set(declaraciones.map((declaracion) => declaracion.tipoConflicto).filter(Boolean)),
      ).sort((a, b) => (a ?? '').localeCompare(b ?? '', 'es')),
    [persona],
  );
  const declaracionesFiltradas = useMemo(() => {
    let lista = [...declaraciones];
    const declarante = filtroDeclarante.trim().toLowerCase();
    const declarado = filtroDeclarado.trim().toLowerCase();

    if (filtroRelacion) {
      lista = lista.filter((declaracion) => declaracion.tipoConflicto === filtroRelacion);
    }
    if (filtroEstado) {
      lista = lista.filter((declaracion) => declaracion.estadoDeclaracion === filtroEstado);
    }
    if (declarante) {
      lista = lista.filter((declaracion) =>
        `${declaracion.nombreDeclarante ?? ''} ${declaracion.cedulaDeclarante ?? ''} ${declaracion.cargoDeclarante ?? ''}`
          .toLowerCase()
          .includes(declarante),
      );
    }
    if (declarado) {
      lista = lista.filter((declaracion) =>
        `${declaracion.nombreDeclarado ?? ''} ${declaracion.cedulaDeclarado ?? ''} ${declaracion.cargoDeclarado ?? ''}`
          .toLowerCase()
          .includes(declarado),
      );
    }
    if (filtroDesde) {
      lista = lista.filter(
        (declaracion) => (declaracion.fechaDeclaracion ?? '').slice(0, 10) >= filtroDesde,
      );
    }
    if (filtroHasta) {
      lista = lista.filter(
        (declaracion) => (declaracion.fechaDeclaracion ?? '').slice(0, 10) <= filtroHasta,
      );
    }

    if (ordenDeclaraciones === 'RECIENTE') {
      lista.sort((a, b) => (b.fechaDeclaracion ?? '').localeCompare(a.fechaDeclaracion ?? ''));
    } else if (ordenDeclaraciones === 'ANTIGUA') {
      lista.sort((a, b) => (a.fechaDeclaracion ?? '').localeCompare(b.fechaDeclaracion ?? ''));
    } else if (ordenDeclaraciones === 'FILA') {
      lista.sort((a, b) => (a.filaOrigen ?? 0) - (b.filaOrigen ?? 0));
    }
    return lista;
  }, [
    declaraciones,
    filtroDeclarante,
    filtroDeclarado,
    filtroRelacion,
    filtroEstado,
    filtroDesde,
    filtroHasta,
    ordenDeclaraciones,
  ]);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onVolver}
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition hover:text-emerald-700"
      >
        <ArrowLeft size={16} /> Volver a personas
      </button>

      <EstadoCarga error={error} cargando={persona === null && !error} />
      {persona ? (
        <>
          <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
            <div className="h-1.5 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-200" />
            <div className="p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-500 text-lg font-semibold text-white shadow-lg shadow-emerald-700/15">
                    {iniciales(persona.nombreCanonical)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                      Ficha consolidada
                    </p>
                    <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
                      {textoOGuion(persona.nombreCanonical) || 'Persona sin nombre'}
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge tono={persona.vistoEnUltimaSync ? 'verde' : 'gris'}>
                        {persona.vistoEnUltimaSync ? 'Vigente' : 'Histórico'}
                      </Badge>
                      {categoriasVisibles(persona.categoriaOrigen).map((hoja) => (
                        <Badge key={hoja} tono="principal">
                          {hojaLabel(hoja)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        `/api/exportaciones/personas/${persona.id}/excel`,
                        '_blank',
                        'noopener,noreferrer',
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition hover:border-emerald-300 hover:text-emerald-700"
                  >
                    <FileDown size={16} /> Excel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        `/api/exportaciones/personas/${persona.id}/pdf`,
                        '_blank',
                        'noopener,noreferrer',
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition hover:border-emerald-300 hover:text-emerald-700"
                  >
                    <FileText size={16} /> PDF
                  </button>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-2">
                <h3 className="text-sm font-semibold text-stone-800">Datos de identificación</h3>
                <p className="text-xs text-stone-400">
                  La cédula normalizada se usa para consolidar la ficha.
                </p>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Cédula normalizada</dt>
                  <dd className="mt-1 font-mono text-sm text-stone-900">
                    {textoOGuion(persona.cedulaNormalizada)}
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Cédula original</dt>
                  <dd className="mt-1 text-sm text-stone-900">
                    {textoOGuion(persona.cedulaCruda)}
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Cargo actual</dt>
                  <dd className="mt-1 text-sm text-stone-900">{textoOGuion(persona.cargoActual)}</dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Estado oficial</dt>
                  <dd className="mt-1 text-sm text-stone-900">
                    {textoOGuion(persona.estadoOficial)}
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Tipo de persona</dt>
                  <dd className="mt-1 text-sm text-stone-900">
                    {textoOGuion(persona.tipoPersona)}
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Estado en origen</dt>
                  <dd className="mt-1 text-sm text-stone-900">
                    {textoOGuion(persona.estadoOrigen)}
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Visto en última sync</dt>
                  <dd className="mt-1 text-sm text-stone-900">
                    {persona.vistoEnUltimaSync ? 'Sí' : 'No'}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 rounded-xl border border-stone-100 bg-stone-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Nombres detectados
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Variantes encontradas en las hojas de origen.
                    </p>
                  </div>
                  <Badge tono="gris">
                    {persona.nombres.length} {persona.nombres.length === 1 ? 'variante' : 'variantes'}
                  </Badge>
                </div>
                {persona.nombres.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {persona.nombres.map((nombre, indice) => (
                      <li
                        key={`${nombre}-${indice}`}
                        className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white px-3 py-1.5 text-sm text-stone-700 shadow-sm"
                      >
                        <UserRound size={14} className="shrink-0 text-emerald-600" />
                        {nombre}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-stone-500">
                    No se detectaron nombres alternativos.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <StatCard
              etiqueta="Declaraciones"
              valor={formatearNumero(persona.declaraciones?.length ?? 0)}
              icono={FileSpreadsheet}
              tono="principal"
              detalle="Filas asociadas a la ficha"
            />
            <StatCard
              etiqueta="Pendientes de revisión"
              valor={formatearNumero(pendientesRevision)}
              icono={ClipboardCheck}
              tono={pendientesRevision > 0 ? 'ambar' : 'verde'}
              detalle="Casos que requieren criterio humano"
            />
            <StatCard
              etiqueta="Categorías"
              valor={formatearNumero(categoriasVisibles(persona.categoriaOrigen).length)}
              icono={Layers}
              tono="lima"
              detalle="Hojas de origen detectadas"
            />
          </section>

          <Panel
            titulo="Declaraciones"
            descripcion={`${formatearNumero(declaracionesFiltradas.length)} de ${formatearNumero(persona.declaraciones?.length ?? 0)} declaraciones.`}
          >
            <div className="mb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <input
                value={filtroDeclarante}
                onChange={(evento) => setFiltroDeclarante(evento.target.value)}
                placeholder="Declarante, cédula o cargo"
                aria-label="Filtrar por declarante"
                className="field"
              />
              <input
                value={filtroDeclarado}
                onChange={(evento) => setFiltroDeclarado(evento.target.value)}
                placeholder="Declarado, cédula o cargo"
                aria-label="Filtrar por declarado"
                className="field"
              />
              <select
                value={filtroRelacion}
                onChange={(evento) => setFiltroRelacion(evento.target.value)}
                aria-label="Filtrar por relación"
                className="field"
              >
                <option value="">Todas las relaciones</option>
                {relaciones.map((relacion) => (
                  <option key={relacion} value={relacion ?? ''}>
                    {relacion}
                  </option>
                ))}
              </select>
              <select
                value={filtroEstado}
                onChange={(evento) => setFiltroEstado(evento.target.value as EstadoDeclaracion | '')}
                aria-label="Filtrar por estado de declaración"
                className="field"
              >
                <option value="">Todos los estados</option>
                <option value="VALIDA">Válidas</option>
                <option value="PENDIENTE_REVISION">Pendientes</option>
              </select>
              <input
                type="date"
                value={filtroDesde}
                onChange={(evento) => setFiltroDesde(evento.target.value)}
                aria-label="Fecha desde"
                className="field"
              />
              <input
                type="date"
                value={filtroHasta}
                onChange={(evento) => setFiltroHasta(evento.target.value)}
                aria-label="Fecha hasta"
                className="field"
              />
              <select
                value={ordenDeclaraciones}
                onChange={(evento) =>
                  setOrdenDeclaraciones(
                    evento.target.value as 'RELEVANCIA' | 'RECIENTE' | 'ANTIGUA' | 'FILA',
                  )
                }
                aria-label="Ordenar declaraciones"
                className="field"
              >
                <option value="RELEVANCIA">Orden original</option>
                <option value="RECIENTE">Más recientes</option>
                <option value="ANTIGUA">Más antiguas</option>
                <option value="FILA">Fila de origen</option>
              </select>
            </div>
            <Tabla>
              <Cabecera
                columnas={[
                  'Hoja',
                  'Fila',
                  'Fecha',
                  'Declarante',
                  'Declarado',
                  'Relación',
                  'Estado',
                  '',
                ]}
              />
              {declaracionesFiltradas.length === 0 ? (
                <FilaVacia
                  columnas={8}
                  mensaje="No hay declaraciones que coincidan con los filtros."
                />
              ) : (
                <tbody>
                  {declaracionesFiltradas.map((declaracion) => (
                    <tr
                      key={declaracion.id}
                      className="border-b border-stone-100 transition last:border-b-0 hover:bg-stone-50"
                    >
                      <td className="px-3 py-3">{hojaLabel(declaracion.hojaOrigen)}</td>
                      <td className="px-3 py-3 text-stone-500">
                        {declaracion.filaOrigen ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-stone-500">
                        {formatearFecha(declaracion.fechaDeclaracion)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-stone-900">
                          {textoOGuion(declaracion.nombreDeclarante)}
                        </div>
                        <div className="font-mono text-xs text-stone-500">
                          {textoOGuion(declaracion.cedulaDeclarante)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-stone-900">
                          {textoOGuion(declaracion.nombreDeclarado)}
                        </div>
                        {declaracion.cargoDeclarado ? (
                          <div className="text-xs text-stone-500">
                            {declaracion.cargoDeclarado}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">{textoOGuion(declaracion.tipoConflicto)}</td>
                      <td className="px-3 py-3">
                        <Badge
                          tono={declaracion.estadoDeclaracion === 'VALIDA' ? 'verde' : 'ambar'}
                        >
                          {declaracion.estadoDeclaracion === 'VALIDA' ? 'Válida' : 'Pendiente'}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setVersionesId(declaracion.id)}
                          title="Ver versiones"
                          aria-label="Ver versiones de la declaración"
                          className="rounded-lg p-1.5 text-emerald-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                        >
                          <History size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
            </Tabla>
          </Panel>

          <Historial personaId={persona.id} />

          {versionesId ? (
            <VersionesDeclaracion
              declaracionId={versionesId}
              onCerrar={() => setVersionesId(null)}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
