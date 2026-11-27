import { useEffect, useState } from 'react';
import { ExternalLink, History, X } from 'lucide-react';
import { HOJAS_PERSONAS } from '@conflictos/shared';
import type { DeclaracionDetalle, EstadoDeclaracion, HojaOrigen } from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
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
import { VersionesDeclaracion } from '../components/VersionesDeclaracion';

const ESTADOS: EstadoDeclaracion[] = ['VALIDA', 'PENDIENTE_REVISION'];
const TAKE = 50;

export function Declaraciones({ onVerPersona }: { onVerPersona: (id: string) => void }) {
  const [hoja, setHoja] = useState<HojaOrigen | ''>('');
  const [estado, setEstado] = useState<EstadoDeclaracion | ''>('');
  const [declaraciones, setDeclaraciones] = useState<DeclaracionDetalle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [versionesId, setVersionesId] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    setDeclaraciones(null);
    setError(null);
    setHayMas(false);
    api
      .declaraciones({
        take: TAKE,
        hojaOrigen: hoja || undefined,
        estado: estado || undefined,
      })
      .then((valor) => {
        if (activo) {
          setDeclaraciones(valor);
          setHayMas(valor.length === TAKE);
        }
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [hoja, estado]);

  async function cargarMas() {
    if (!declaraciones || cargandoMas) return;
    setCargandoMas(true);
    setError(null);
    try {
      const valor = await api.declaraciones({
        skip: declaraciones.length,
        take: TAKE,
        hojaOrigen: hoja || undefined,
        estado: estado || undefined,
      });
      setDeclaraciones((anteriores) => [...(anteriores ?? []), ...valor]);
      setHayMas(valor.length === TAKE);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setCargandoMas(false);
    }
  }

  const filtrosActivos = hoja !== '' || estado !== '';

  return (
    <Panel
      titulo="Declaraciones"
      descripcion={`Listado global de declaraciones persistentes, con filtros por hoja y estado.${
        declaraciones ? ` ${formatearNumero(declaraciones.length)} resultados cargados.` : ''
      }`}
      acciones={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={hoja}
            onChange={(evento) => setHoja(evento.target.value as HojaOrigen | '')}
            aria-label="Filtrar por hoja"
            className="field w-auto"
          >
            <option value="">Todas las hojas</option>
            {HOJAS_PERSONAS.map((entrada) => (
              <option key={entrada} value={entrada}>
                {hojaLabel(entrada)}
              </option>
            ))}
          </select>
          <select
            value={estado}
            onChange={(evento) => setEstado(evento.target.value as EstadoDeclaracion | '')}
            aria-label="Filtrar por estado"
            className="field w-auto"
          >
            <option value="">Todos los estados</option>
            {ESTADOS.map((entrada) => (
              <option key={entrada} value={entrada}>
                {entrada === 'VALIDA' ? 'Válidas' : 'Pendientes'}
              </option>
            ))}
          </select>
          {filtrosActivos ? (
            <button
              type="button"
              onClick={() => {
                setHoja('');
                setEstado('');
              }}
              className="btn-secondary"
            >
              <X size={15} /> Limpiar
            </button>
          ) : null}
        </div>
      }
    >
      <EstadoCarga error={error} cargando={declaraciones === null && !error} />
      {declaraciones ? (
        <>
          <Tabla>
            <Cabecera
              columnas={[
                'Hoja',
                'Fila',
                'Cédula',
                'Declarante',
                'Fecha',
                'Declarado',
                'Estado',
                '',
                '',
              ]}
            />
            {declaraciones.length === 0 ? (
              <FilaVacia
                columnas={9}
                mensaje="No hay declaraciones con los filtros seleccionados."
              />
            ) : (
              <tbody>
                {declaraciones.map((declaracion) => (
                  <tr
                    key={declaracion.id}
                    className="border-b border-stone-100 transition last:border-b-0 hover:bg-stone-50"
                  >
                    <td className="px-3 py-3">{hojaLabel(declaracion.hojaOrigen)}</td>
                    <td className="px-3 py-3 text-stone-500">{declaracion.filaOrigen ?? '—'}</td>
                    <td className="px-3 py-3 font-mono text-xs text-stone-600">
                      {textoOGuion(declaracion.cedulaDeclarante)}
                    </td>
                    <td className="px-3 py-3 font-medium text-stone-900">
                      {textoOGuion(declaracion.nombreDeclarante)}
                    </td>
                    <td className="px-3 py-3 text-stone-500">
                      {formatearFecha(declaracion.fechaDeclaracion)}
                    </td>
                    <td className="px-3 py-3">{textoOGuion(declaracion.nombreDeclarado)}</td>
                    <td className="px-3 py-3">
                      <Badge tono={declaracion.estadoDeclaracion === 'VALIDA' ? 'verde' : 'ambar'}>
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
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onVerPersona(declaracion.personaId)}
                        title="Ver ficha de la persona"
                        aria-label="Ver ficha de la persona"
                        className="rounded-lg p-1.5 text-emerald-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <ExternalLink size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </Tabla>
          {declaraciones.length > 0 ? (
            <Paginacion
              mostrados={declaraciones.length}
              hayMas={hayMas}
              cargando={cargandoMas}
              onCargarMas={() => void cargarMas()}
            />
          ) : null}
          {versionesId ? (
            <VersionesDeclaracion
              declaracionId={versionesId}
              onCerrar={() => setVersionesId(null)}
            />
          ) : null}
        </>
      ) : null}
    </Panel>
  );
}
