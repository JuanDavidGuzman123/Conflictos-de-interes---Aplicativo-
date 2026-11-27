import { useEffect, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import type { CoincidenciaPersona, PersonaDetalle } from '@conflictos/shared';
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

const TAKE = 50;

const ETIQUETAS_COINCIDENCIA: Record<CoincidenciaPersona, string> = {
  CEDULA: 'Cédula exacta',
  CODIGO: 'Código',
  NOMBRE: 'Nombre',
  FUZZY: 'Aproximada',
};

const TONOS_COINCIDENCIA: Record<
  CoincidenciaPersona,
  'principal' | 'verde' | 'ambar' | 'gris' | 'lima'
> = {
  CEDULA: 'verde',
  CODIGO: 'principal',
  NOMBRE: 'lima',
  FUZZY: 'ambar',
};

export function Personas({ onSeleccionar }: { onSeleccionar: (id: string) => void }) {
  const [texto, setTexto] = useState('');
  const [consulta, setConsulta] = useState('');
  const [personas, setPersonas] = useState<PersonaDetalle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);

  useEffect(() => {
    const temporizador = window.setTimeout(() => setConsulta(texto.trim()), 300);
    return () => window.clearTimeout(temporizador);
  }, [texto]);

  useEffect(() => {
    let activo = true;
    setPersonas(null);
    setError(null);
    setHayMas(false);
    api
      .personas({ take: TAKE, q: consulta || undefined })
      .then((valor) => {
        if (activo) {
          setPersonas(valor);
          setHayMas(valor.length === TAKE);
        }
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, [consulta]);

  async function cargarMas() {
    if (!personas || cargandoMas) return;
    setCargandoMas(true);
    setError(null);
    try {
      const valor = await api.personas({
        skip: personas.length,
        take: TAKE,
        q: consulta || undefined,
      });
      setPersonas((anteriores) => [...(anteriores ?? []), ...valor]);
      setHayMas(valor.length === TAKE);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setCargandoMas(false);
    }
  }

  return (
    <Panel
      titulo="Personas"
      descripcion="Ficha consolidada por cédula. Busca por cédula exacta, nombre, código de declaración y coincidencias parciales."
      acciones={
        <div className="w-full sm:w-96">
          <label className="relative block">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
              size={16}
            />
            <input
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
              placeholder="Cédula, nombre o código"
              aria-label="Buscar personas"
              className="field pl-9 pr-10"
            />
            {texto ? (
              <button
                type="button"
                onClick={() => setTexto('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-600"
              >
                <X size={14} />
              </button>
            ) : null}
          </label>
          <p className="mt-2 text-xs text-stone-500">
            {personas
              ? `${formatearNumero(personas.length)} resultados${hayMas ? ' · hay más para cargar' : ''}`
              : 'Consultando registros…'}
          </p>
        </div>
      }
    >
      <EstadoCarga error={error} cargando={personas === null && !error} />
      {personas ? (
        <>
          <Tabla>
            <Cabecera columnas={['Cédula', 'Nombre', 'Categorías', 'Estado', 'Actualizado', '']} />
            {personas.length === 0 ? (
              <FilaVacia columnas={6} mensaje="No hay personas que coincidan con la búsqueda." />
            ) : (
              <tbody>
                {personas.map((persona) => (
                  <tr
                    key={persona.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => onSeleccionar(persona.id)}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Enter' || evento.key === ' ') {
                        evento.preventDefault();
                        onSeleccionar(persona.id);
                      }
                    }}
                    className="cursor-pointer border-b border-stone-100 transition last:border-b-0 hover:bg-stone-50 focus:bg-emerald-50/60"
                  >
                    <td className="px-3 py-3 font-mono text-xs text-stone-600">
                      {textoOGuion(persona.cedulaNormalizada ?? persona.cedulaCruda)}
                    </td>
                    <td className="px-3 py-3 font-medium text-stone-900">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{textoOGuion(persona.nombreCanonical)}</span>
                        {persona.coincidencia ? (
                          <Badge tono={TONOS_COINCIDENCIA[persona.coincidencia]}>
                            {ETIQUETAS_COINCIDENCIA[persona.coincidencia]}
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {persona.categoriaOrigen.length === 0 ? (
                          <span className="text-stone-400">—</span>
                        ) : (
                          persona.categoriaOrigen.map((hoja) => (
                            <Badge key={hoja} tono="principal">
                              {hojaLabel(hoja)}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tono={persona.vistoEnUltimaSync ? 'verde' : 'gris'}>
                        {persona.vistoEnUltimaSync ? 'Vigente' : 'Histórico'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-stone-500">
                      {formatearFecha(persona.updatedAt)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <ChevronRight className="inline text-stone-400" size={16} />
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
  );
}
