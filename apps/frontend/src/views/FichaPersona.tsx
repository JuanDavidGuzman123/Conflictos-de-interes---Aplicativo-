import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  ClipboardCheck,
  FileSpreadsheet,
  History,
  Layers,
  UserRound,
} from 'lucide-react';
import type { PersonaDetalle } from '@conflictos/shared';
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
  iniciales,
  Panel,
  StatCard,
  Tabla,
  textoOGuion,
} from '../components/ui';
import { VersionesDeclaracion } from '../components/VersionesDeclaracion';

export function FichaPersona({
  personaId,
  onVolver,
  onVerHistorial,
}: {
  personaId: string;
  onVolver: () => void;
  onVerHistorial: (id: string) => void;
}) {
  const [persona, setPersona] = useState<PersonaDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versionesId, setVersionesId] = useState<string | null>(null);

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
                      {persona.categoriaOrigen.map((hoja) => (
                        <Badge key={hoja} tono="principal">
                          {hojaLabel(hoja)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onVerHistorial(persona.id)}
                  className="btn-primary shrink-0"
                >
                  <CalendarClock size={16} /> Ver historial
                </button>
              </div>

              <dl className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Nombres detectados</dt>
                  <dd className="mt-1 text-sm text-stone-900">
                    {persona.nombres.length > 0 ? persona.nombres.join(' / ') : '—'}
                  </dd>
                </div>
              </dl>
              <BloqueJson titulo="Nombres detectados" valor={persona.nombres} />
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
              etiqueta="Revisiones"
              valor={formatearNumero(persona.revisiones?.length ?? 0)}
              icono={ClipboardCheck}
              tono="ambar"
              detalle="Casos ambiguos vinculados"
            />
            <StatCard
              etiqueta="Categorías"
              valor={formatearNumero(persona.categoriaOrigen.length)}
              icono={Layers}
              tono="lima"
              detalle="Hojas de origen detectadas"
            />
          </section>

          <Panel
            titulo="Declaraciones"
            descripcion={`${formatearNumero(persona.declaraciones?.length ?? 0)} declaraciones asociadas a esta ficha.`}
          >
            <Tabla>
              <Cabecera
                columnas={['Hoja', 'Fila', 'Fecha', 'Cargo', 'Declarado', 'Estado', '']}
              />
              {!persona.declaraciones || persona.declaraciones.length === 0 ? (
                <FilaVacia
                  columnas={7}
                  mensaje="No hay declaraciones almacenadas para esta persona."
                />
              ) : (
                <tbody>
                  {persona.declaraciones.map((declaracion) => (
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
                      <td className="px-3 py-3">{textoOGuion(declaracion.cargoDeclarante)}</td>
                      <td className="px-3 py-3">{textoOGuion(declaracion.nombreDeclarado)}</td>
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

          <Panel
            titulo="Revisiones pendientes"
            descripcion="Casos ambiguos detectados al sincronizar."
          >
            {!persona.revisiones || persona.revisiones.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-stone-500">
                <UserRound size={16} /> No hay revisiones pendientes para esta persona.
              </p>
            ) : (
              <ul className="space-y-3">
                {persona.revisiones.map((revision) => (
                  <li
                    key={revision.id}
                    className="rounded-xl border border-amber-200 bg-amber-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tono="ambar">{revision.tipoRevision.replaceAll('_', ' ')}</Badge>
                      <span className="text-xs text-stone-500">
                        {formatearFecha(revision.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-stone-700">{revision.motivo}</p>
                    <BloqueJson titulo="Datos crudos" valor={revision.datosCrudos} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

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
