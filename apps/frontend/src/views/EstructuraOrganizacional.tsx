import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Database,
  FileDown,
  Loader2,
  Network,
  Pencil,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type {
  ClasificarPersonaRequest,
  EstructuraGerenciaDetalle,
  EstructuraOrganizacionalResumen,
  OpcionesOrganizacion,
  PersonaOrganizacionalResumen,
  UnidadOrganizacionalResumen,
} from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  Cabecera,
  EstadoCarga,
  FilaVacia,
  formatearNumero,
  Paginacion,
  Panel,
  StatCard,
  Tabla,
  textoOGuion,
} from '../components/ui';

const TAKE = 50;

function porcentaje(valor: number, total: number): number {
  return total > 0 ? Math.round((valor / total) * 1000) / 10 : 0;
}

function TarjetaGerencia({
  gerencia,
  maxima,
  activa,
  onSeleccionar,
}: {
  gerencia: UnidadOrganizacionalResumen;
  maxima: number;
  activa: boolean;
  onSeleccionar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSeleccionar}
      className={`group w-full rounded-xl border p-3 text-left transition ${
        activa
          ? 'border-emerald-300 bg-emerald-50/70 shadow-sm'
          : 'border-stone-100 bg-white hover:border-emerald-200 hover:bg-emerald-50/30'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-stone-900">{gerencia.nombre}</p>
          <p className="mt-0.5 text-xs text-stone-500">
            {formatearNumero(gerencia.personas)} personas ·{' '}
            {formatearNumero(gerencia.declaraciones)} declaraciones
          </p>
        </div>
        <ChevronRight
          size={16}
          className={`mt-0.5 shrink-0 transition ${
            activa ? 'text-emerald-600' : 'text-stone-300 group-hover:text-emerald-600'
          }`}
        />
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
        <div
          className={`h-full rounded-full ${activa ? 'bg-emerald-600' : 'bg-emerald-400'}`}
          style={{ width: `${Math.max(1, Math.round((gerencia.declaraciones / Math.max(1, maxima)) * 100))}%` }}
        />
      </div>
    </button>
  );
}

function EditorClasificacion({
  persona,
  opciones,
  cargando,
  onCerrar,
  onGuardar,
}: {
  persona: PersonaOrganizacionalResumen;
  opciones: OpcionesOrganizacion | null;
  cargando: boolean;
  onCerrar: () => void;
  onGuardar: (dto: ClasificarPersonaRequest) => Promise<void>;
}) {
  const [unidad, setUnidad] = useState(persona.asignacion?.unidad?.id ?? 'PENDIENTE');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const gerencias = (opciones?.unidades ?? []).filter((opcion) => opcion.tipo === 'GERENCIA');
  const areas = (opciones?.unidades ?? []).filter((opcion) => opcion.tipo === 'AREA');

  async function guardar() {
    setError(null);
    try {
      const dto: ClasificarPersonaRequest =
        unidad === 'PENDIENTE'
          ? { unidadId: null, motivo: motivo.trim() || 'Clasificación pendiente definida por administración' }
          : {
              unidadId: unidad,
              motivo: motivo.trim() || 'Clasificación administrativa',
            };
      await onGuardar(dto);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-clasificacion"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
              Clasificación administrativa
            </p>
            <h2 id="titulo-clasificacion" className="mt-1 text-lg font-semibold text-stone-900">
              {textoOGuion(persona.nombreCanonical)}
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Cédula {textoOGuion(persona.cedulaNormalizada)} ·{' '}
              {persona.asignacion?.unidad?.nombre ?? 'Sin unidad'}
            </p>
          </div>
          <button type="button" onClick={onCerrar} className="btn-icon" aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-700">
              Gerencia o área responsable
            </span>
            <select
              value={unidad}
              onChange={(evento) => setUnidad(evento.target.value)}
              className="field w-full"
            >
              <option value="PENDIENTE">Dejar sin clasificación</option>
              {gerencias.map((gerencia) => (
                <optgroup key={gerencia.codigo} label={gerencia.nombre}>
                  <option value={gerencia.id}>{gerencia.nombre} · Gerencia</option>
                  {areas
                    .filter((area) => area.gerenciaCodigo === gerencia.codigo)
                    .map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.nombre}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-700">Motivo u observación</span>
            <textarea
              value={motivo}
              onChange={(evento) => setMotivo(evento.target.value)}
              rows={3}
              placeholder="Ej. validado con Talento Humano según cargo vigente"
              className="field w-full resize-none"
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-100 bg-stone-50/70 px-5 py-4">
          <button type="button" onClick={onCerrar} className="btn-secondary" disabled={cargando}>
            Cancelar
          </button>
          <button type="button" onClick={() => void guardar()} className="btn-primary" disabled={cargando}>
            {cargando ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            Guardar clasificación
          </button>
        </div>
      </div>
    </div>
  );
}

export function EstructuraOrganizacional({ onSeleccionarPersona }: { onSeleccionarPersona: (id: string) => void }) {
  const [resumen, setResumen] = useState<EstructuraOrganizacionalResumen | null>(null);
  const [opciones, setOpciones] = useState<OpcionesOrganizacion | null>(null);
  const [gerenciaActiva, setGerenciaActiva] = useState('');
  const [detalle, setDetalle] = useState<EstructuraGerenciaDetalle | null>(null);
  const [unidadFiltro, setUnidadFiltro] = useState('');
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [texto, setTexto] = useState('');
  const [consulta, setConsulta] = useState('');
  const [personas, setPersonas] = useState<PersonaOrganizacionalResumen[] | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorPersonas, setErrorPersonas] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [editando, setEditando] = useState<PersonaOrganizacionalResumen | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [reclasificando, setReclasificando] = useState(false);
  const [descargandoReporte, setDescargandoReporte] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    const temporizador = window.setTimeout(() => setConsulta(texto.trim()), 300);
    return () => window.clearTimeout(temporizador);
  }, [texto]);

  useEffect(() => {
    let activo = true;
    setError(null);
    Promise.all([api.organizacion.resumen(), api.organizacion.opciones()])
      .then(([nuevoResumen, nuevasOpciones]) => {
        if (!activo) return;
        setResumen(nuevoResumen);
        setOpciones(nuevasOpciones);
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [version]);

  useEffect(() => {
    if (!resumen || gerenciaActiva) return;
    const inicial =
      resumen.gerencias.find((gerencia) => gerencia.declaraciones > 0) ?? resumen.gerencias[0];
    if (inicial) setGerenciaActiva(inicial.codigo);
  }, [resumen, gerenciaActiva]);

  useEffect(() => {
    if (!gerenciaActiva) return;
    let activo = true;
    setDetalle(null);
    api.organizacion
      .gerencia(gerenciaActiva)
      .then((valor) => {
        if (activo) setDetalle(valor);
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [gerenciaActiva, version]);

  useEffect(() => {
    let activo = true;
    setPersonas(null);
    setErrorPersonas(null);
    setHayMas(false);
    api.organizacion
      .personas({
        take: TAKE,
        q: consulta || undefined,
        gerencia: soloPendientes ? undefined : gerenciaActiva || undefined,
        unidad: soloPendientes ? undefined : unidadFiltro || undefined,
        estado: soloPendientes ? 'PENDIENTE' : undefined,
      })
      .then((valor) => {
        if (!activo) return;
        setPersonas(valor);
        setHayMas(valor.length === TAKE);
      })
      .catch((razon: unknown) => {
        if (activo) setErrorPersonas(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [gerenciaActiva, unidadFiltro, soloPendientes, consulta, version]);

  async function cargarMas() {
    if (!personas || cargandoMas) return;
    setCargandoMas(true);
    setErrorPersonas(null);
    try {
      const valor = await api.organizacion.personas({
        skip: personas.length,
        take: TAKE,
        q: consulta || undefined,
        gerencia: soloPendientes ? undefined : gerenciaActiva || undefined,
        unidad: soloPendientes ? undefined : unidadFiltro || undefined,
        estado: soloPendientes ? 'PENDIENTE' : undefined,
      });
      setPersonas((anteriores) => [...(anteriores ?? []), ...valor]);
      setHayMas(valor.length === TAKE);
    } catch (razon: unknown) {
      setErrorPersonas(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setCargandoMas(false);
    }
  }

  async function guardarClasificacion(dto: ClasificarPersonaRequest) {
    if (!editando) return;
    setGuardando(true);
    try {
      await api.organizacion.clasificar(editando.id, dto);
      setEditando(null);
      setMensaje('Clasificación guardada. Los conteos se actualizarán.');
      setVersion((actual) => actual + 1);
    } finally {
      setGuardando(false);
    }
  }

  function seleccionarGerencia(codigo: string) {
    setGerenciaActiva(codigo);
    setUnidadFiltro('');
    setSoloPendientes(false);
  }

  async function reclasificarAutomatica() {
    setReclasificando(true);
    setError(null);
    try {
      const resultado = await api.organizacion.reclasificar();
      setMensaje(
        `Reclasificación completada: ${formatearNumero(resultado.asignadas)} asignadas y ${formatearNumero(resultado.pendientes)} pendientes.`,
      );
      setVersion((actual) => actual + 1);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setReclasificando(false);
    }
  }

  async function descargarReporte() {
    setDescargandoReporte(true);
    setError(null);
    try {
      const respuesta = await fetch('/api/exportaciones/organizacion/gerencias.xlsx', {
        credentials: 'include',
      });
      if (!respuesta.ok) {
        throw new Error('No se pudo generar el reporte de organización.');
      }
      const blob = await respuesta.blob();
      const url = window.URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      const contentDisposition = respuesta.headers.get('content-disposition');
      const nombre = contentDisposition?.match(/filename="([^"]+)"/)?.[1] ?? 'reporte-gerencias-subprocesos.xlsx';
      enlace.href = url;
      enlace.download = nombre;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.URL.revokeObjectURL(url);
      setMensaje('Reporte Excel generado con declaraciones por gerencia y subproceso.');
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setDescargandoReporte(false);
    }
  }

  function verPendientes() {
    setSoloPendientes(true);
    setUnidadFiltro('');
    window.setTimeout(() => {
      document.getElementById('personas-organizacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function seleccionarArea(unidad: UnidadOrganizacionalResumen) {
    setUnidadFiltro(unidad.codigo);
    setSoloPendientes(false);
    window.setTimeout(() => {
      document.getElementById('personas-organizacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  const maximo = resumen ? Math.max(1, ...resumen.gerencias.map((gerencia) => gerencia.declaraciones)) : 1;
  const areas = detalle?.areas ?? [];
  const areaActiva = areas.find((area) => area.codigo === unidadFiltro);
  const gerencia = detalle?.gerencia ?? resumen?.gerencias.find((item) => item.codigo === gerenciaActiva) ?? null;
  const personasCargando = personas === null && !errorPersonas;

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-lime-300 to-amber-200" />
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
              Estructura y cobertura
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
Gerencias y áreas
            </h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Las declaraciones se agrupan por la unidad actual de cada persona. La clasificación
              automática puede ajustarse manualmente sin modificar el Excel ni las declaraciones originales.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={verPendientes} className="btn-secondary">
                <ShieldAlert size={15} /> Ver pendientes
                {resumen ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                    {formatearNumero(resumen.totales.declaracionesPendientes)}
                  </span>
                ) : null}
              </button>
              {resumen ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 size={14} /> Cobertura {resumen.totales.cobertura}%
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => void descargarReporte()}
                className="btn-secondary"
                disabled={descargandoReporte}
                title="Descarga un Excel con declaraciones únicas por gerencia y subproceso"
              >
                {descargandoReporte ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
                Descargar reporte Excel
              </button>
              <button
                type="button"
                onClick={() => void reclasificarAutomatica()}
                className="btn-secondary"
                disabled={reclasificando}
                title="Vuelve a calcular las clasificaciones automáticas y conserva las administrativas"
              >
                {reclasificando ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                Recalcular automática
              </button>
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-3 sm:max-w-sm">
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">Canónicas</p>
              <p className="mt-1 text-2xl font-semibold text-stone-900">
                {resumen ? formatearNumero(resumen.totales.declaraciones) : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Pendientes</p>
              <p className="mt-1 text-2xl font-semibold text-amber-900">
                {resumen ? formatearNumero(resumen.totales.declaracionesPendientes) : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <EstadoCarga error={error} cargando={resumen === null && !error} />

      {mensaje ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} /> {mensaje}
        </div>
      ) : null}

      {resumen ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              etiqueta="Personas"
              valor={formatearNumero(resumen.totales.personas)}
              icono={Users}
              tono="verde"
              detalle="Fichas consolidadas en la base"
            />
            <StatCard
              etiqueta="Declaraciones únicas"
              valor={formatearNumero(resumen.totales.declaraciones)}
              icono={Database}
              tono="principal"
              detalle="Sin duplicados entre hojas"
            />
            <StatCard
              etiqueta="Personas clasificadas"
              valor={formatearNumero(resumen.totales.personasAsignadas)}
              icono={Network}
              tono="verde"
              detalle={`${resumen.totales.personasPendientes} sin unidad`}
            />
            <StatCard
              etiqueta="Declaraciones pendientes"
              valor={formatearNumero(resumen.totales.declaracionesPendientes)}
              icono={AlertTriangle}
              tono={resumen.totales.declaracionesPendientes > 0 ? 'ambar' : 'verde'}
              detalle="Requieren validación administrativa"
            />
          </section>

          <div className="grid gap-6 xl:grid-cols-5">
            <div className="xl:col-span-3">
              <Panel
                titulo="Distribución por gerencia"
                descripcion="Declaraciones únicas registradas, sin contar duplicados exactos de la misma hoja, asociadas a la unidad vigente de la persona."
              >
                <div className="space-y-3">
                  {resumen.gerencias.map((item) => (
                    <TarjetaGerencia
                      key={item.codigo}
                      gerencia={item}
                      maxima={maximo}
                      activa={item.codigo === gerenciaActiva}
                      onSeleccionar={() => seleccionarGerencia(item.codigo)}
                    />
                  ))}
                </div>
              </Panel>
            </div>

            <div className="xl:col-span-2">
              <Panel
                titulo="Cobertura"
                descripcion="Lectura rápida del avance de clasificación."
              >
                <div className="space-y-4">
                  <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-stone-500">Cobertura de declaraciones</p>
                        <p className="mt-2 text-3xl font-semibold text-stone-900">
                          {resumen.totales.cobertura}%
                        </p>
                      </div>
                      <Badge tono={resumen.totales.cobertura >= 90 ? 'verde' : 'ambar'}>
                        {resumen.totales.cobertura >= 90 ? 'Alta' : 'En revisión'}
                      </Badge>
                    </div>
                    <div className="mt-4 h-3 overflow-hidden rounded-full bg-white ring-1 ring-stone-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400"
                        style={{ width: `${Math.min(100, resumen.totales.cobertura)}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-stone-100 p-3">
                      <p className="text-xs text-stone-500">Asignadas</p>
                      <p className="mt-1 text-xl font-semibold text-stone-900">
                        {formatearNumero(resumen.totales.declaracionesAsignadas)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-stone-100 p-3">
                      <p className="text-xs text-stone-500">Pendientes</p>
                      <p className="mt-1 text-xl font-semibold text-amber-800">
                        {formatearNumero(resumen.totales.declaracionesPendientes)}
                      </p>
                    </div>
                  </div>

                  <button type="button" onClick={verPendientes} className="btn-secondary w-full justify-center">
                    <ShieldAlert size={15} /> Revisar clasificaciones pendientes
                  </button>
                </div>
              </Panel>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-5">
            <div className="xl:col-span-2">
              <Panel
                titulo={gerencia?.nombre ?? 'Gerencia'}
                descripcion="Selecciona un área para filtrar a las personas."
              >
                <div className="space-y-2">
                  {areas.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-stone-200 p-4 text-sm text-stone-500">
                      No hay áreas configuradas para esta gerencia.
                    </p>
                  ) : (
                    areas.map((area) => (
                      <button
                        key={area.id}
                        type="button"
                        onClick={() => seleccionarArea(area)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition ${
                          area.codigo === unidadFiltro
                            ? 'border-emerald-300 bg-emerald-50/70'
                            : 'border-stone-100 hover:border-emerald-200 hover:bg-emerald-50/30'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Building2 size={16} className="shrink-0 text-stone-400" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-stone-800">
                              {area.nombre}
                            </span>
                            <span className="mt-0.5 block text-xs text-stone-500">
                              {formatearNumero(area.personas)} personas ·{' '}
                              {formatearNumero(area.declaraciones)} declaraciones
                            </span>
                          </span>
                        </span>
                        <ArrowRight size={14} className="shrink-0 text-stone-300" />
                      </button>
                    ))
                  )}
                </div>
              </Panel>
            </div>

            <div className="xl:col-span-3">
              <Panel
                titulo="Resumen de la gerencia"
                descripcion="Totales consolidados de la gerencia y sus áreas."
              >
                <Tabla>
                  <Cabecera columnas={['Unidad', 'Personas', 'Declaraciones', 'Participación']} />
                  <tbody>
                    <tr className="border-b border-stone-100 bg-emerald-50/40">
                      <td className="px-3 py-3 font-semibold text-stone-900">{gerencia?.nombre}</td>
                      <td className="px-3 py-3 font-mono text-sm text-stone-700">
                        {formatearNumero(gerencia?.personas ?? 0)}
                      </td>
                      <td className="px-3 py-3 font-mono text-sm text-stone-700">
                        {formatearNumero(gerencia?.declaraciones ?? 0)}
                      </td>
                      <td className="px-3 py-3 text-sm text-stone-500">
                        {porcentaje(gerencia?.declaraciones ?? 0, resumen.totales.declaraciones)}%
                      </td>
                    </tr>
                    {areas.map((area) => (
                      <tr
                        key={area.id}
                        className="cursor-pointer border-b border-stone-100 last:border-0 hover:bg-stone-50"
                        onClick={() => seleccionarArea(area)}
                      >
                        <td className="px-3 py-3 text-sm font-medium text-stone-800">{area.nombre}</td>
                        <td className="px-3 py-3 font-mono text-sm text-stone-700">
                          {formatearNumero(area.personas)}
                        </td>
                        <td className="px-3 py-3 font-mono text-sm text-stone-700">
                          {formatearNumero(area.declaraciones)}
                        </td>
                        <td className="px-3 py-3 text-sm text-stone-500">
                          {porcentaje(area.declaraciones, resumen.totales.declaraciones)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Tabla>
              </Panel>
            </div>
          </div>

          <div id="personas-organizacion">
            <Panel
              titulo={soloPendientes ? 'Clasificaciones pendientes' : areaActiva ? areaActiva.nombre : gerencia?.nombre ?? 'Personas'}
              descripcion={
                soloPendientes
                  ? 'Personas cuya evidencia no alcanza para asignar una unidad organizacional.'
                  : 'Personas con su unidad actual. Abre la ficha o ajusta la clasificación.'
              }
              acciones={
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <label className="relative block sm:w-72">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                    />
                    <input
                      value={texto}
                      onChange={(evento) => setTexto(evento.target.value)}
                      placeholder="Buscar nombre o cédula"
                      className="field w-full pl-9"
                      aria-label="Buscar personas en la estructura"
                    />
                  </label>
                  {soloPendientes ? (
                    <button
                      type="button"
                      onClick={() => setSoloPendientes(false)}
                      className="btn-secondary whitespace-nowrap"
                    >
                      <X size={14} /> Ver todas
                    </button>
                  ) : null}
                  {areaActiva ? (
                    <button
                      type="button"
                      onClick={() => setUnidadFiltro('')}
                      className="btn-secondary whitespace-nowrap"
                    >
                      <X size={14} /> Quitar área
                    </button>
                  ) : null}
                </div>
              }
            >
              <EstadoCarga error={errorPersonas} cargando={personasCargando} />
              {personas ? (
                <>
                  <Tabla>
                    <Cabecera
                      columnas={['Persona', 'Cédula', 'Unidad actual', 'Cargo detectado', 'Origen', '']}
                    />
                    {personas.length === 0 ? (
                      <FilaVacia
                        columnas={6}
                        mensaje={
                          soloPendientes
                            ? 'No hay personas pendientes con esa búsqueda.'
                            : 'No hay personas en esta selección.'
                        }
                      />
                    ) : (
                      <tbody>
                        {personas.map((persona) => (
                          <tr
                            key={persona.id}
                            className="border-b border-stone-100 last:border-0 hover:bg-stone-50/80"
                          >
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => onSeleccionarPersona(persona.id)}
                                className="text-left font-medium text-stone-900 hover:text-emerald-700"
                              >
                                {textoOGuion(persona.nombreCanonical)}
                              </button>
                              <p className="mt-0.5 max-w-md truncate text-xs text-stone-400">
                                {persona.asignacion?.motivo ?? 'Sin clasificación registrada'}
                              </p>
                            </td>
                            <td className="px-3 py-3 font-mono text-xs text-stone-600">
                              {textoOGuion(persona.cedulaNormalizada)}
                            </td>
                            <td className="px-3 py-3">
                              {persona.asignacion?.unidad ? (
                                <div>
                                  <p className="text-sm text-stone-800">
                                    {persona.asignacion.unidad.nombre}
                                  </p>
                                  <p className="mt-0.5 text-xs text-stone-400">
                                    {persona.asignacion.gerencia?.nombre ?? ''}
                                  </p>
                                </div>
                              ) : (
                                <Badge tono="ambar">Pendiente</Badge>
                              )}
                            </td>
                            <td className="px-3 py-3 text-sm text-stone-600">
                              {textoOGuion(persona.asignacion?.cargoDetectado)}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-col items-start gap-1">
                                <Badge
                                  tono={
                                    persona.asignacion?.fuente === 'ADMINISTRATIVA' ? 'verde' : 'gris'
                                  }
                                >
                                  {persona.asignacion?.fuente === 'ADMINISTRATIVA'
                                    ? 'Administrativa'
                                    : 'Automática'}
                                </Badge>
                                <span className="text-[11px] text-stone-400">
                                  {persona.asignacion?.confianza ?? 0}% confianza
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setEditando(persona)}
                                className="btn-icon"
                                title="Clasificar"
                                aria-label={`Clasificar a ${persona.nombreCanonical ?? 'persona'}`}
                              >
                                <Pencil size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    )}
                  </Tabla>
                  {personas.length > 0 ? (
                    <Paginacion
                      mostrados={personas.length}
                      hayMas={hayMas}
                      cargando={cargandoMas}
                      onCargarMas={() => void cargarMas()}
                    />
                  ) : null}
                </>
              ) : null}
            </Panel>
          </div>
        </>
      ) : null}

      {editando ? (
        <EditorClasificacion
          persona={editando}
          opciones={opciones}
          cargando={guardando}
          onCerrar={() => setEditando(null)}
          onGuardar={guardarClasificacion}
        />
      ) : null}
    </div>
  );
}
