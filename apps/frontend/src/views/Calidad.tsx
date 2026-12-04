import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Copy,
  Database,
  FileWarning,
  Layers,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { CalidadResumen } from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  Cabecera,
  EstadoCarga,
  FilaVacia,
  formatearFechaHora,
  formatearNumero,
  hojaLabel,
  Panel,
  StatCard,
  Tabla,
} from '../components/ui';

export function Calidad() {
  const [resumen, setResumen] = useState<CalidadResumen | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    api
      .calidad()
      .then((valor) => {
        if (activo) setResumen(valor);
      })
      .catch((razon: unknown) => {
        if (activo) setError(razon instanceof Error ? razon.message : String(razon));
      });
    return () => {
      activo = false;
    };
  }, []);

  const maximoCobertura = resumen
    ? Math.max(1, ...resumen.coberturaPorHoja.map((fila) => fila.total))
    : 1;

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="h-1.5 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-200" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                Diagnóstico de la base
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
                Calidad de datos
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
                Personas, declaraciones y revisiones se consultan desde la copia sincronizada.
                Los hallazgos son orientativos: ninguna inconsistencia se corrige automáticamente.
              </p>
            </div>
            {resumen ? (
              <Badge tono="verde">
                <RefreshCw size={12} className="mr-1" /> Actualizado {formatearFechaHora(resumen.generadoEn)}
              </Badge>
            ) : null}
          </div>
        </div>
      </section>

      <EstadoCarga error={error} cargando={resumen === null && !error} />

      {resumen ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              etiqueta="Personas"
              valor={formatearNumero(resumen.totales.personas)}
              icono={Users}
              tono="verde"
              detalle="Fichas consolidadas por cédula"
            />
            <StatCard
              etiqueta="Declaraciones"
              valor={formatearNumero(resumen.totales.declaraciones)}
              icono={Database}
              tono="principal"
              detalle="Filas vigentes e históricas"
            />
            <StatCard
              etiqueta="Versiones guardadas"
              valor={formatearNumero(resumen.totales.versiones)}
              icono={Layers}
              tono="gris"
              detalle="Historial sin borrado de datos"
            />
            <StatCard
              etiqueta="Revisiones pendientes"
              valor={formatearNumero(resumen.totales.revisionesPendientes)}
              icono={ClipboardList}
              tono="ambar"
              detalle="Casos que requieren criterio humano"
            />
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              etiqueta="Cédulas duplicadas"
              valor={formatearNumero(resumen.alertas.cedulasDuplicadas)}
              icono={Copy}
              tono={resumen.alertas.cedulasDuplicadas > 0 ? 'rojo' : 'verde'}
              detalle="Grupos con más de una ficha"
            />
            <StatCard
              etiqueta="Nombres duplicados"
              valor={formatearNumero(resumen.alertas.nombresDuplicados)}
              icono={AlertTriangle}
              tono={resumen.alertas.nombresDuplicados > 0 ? 'ambar' : 'verde'}
              detalle="Posibles homónimos o capturas distintas"
            />
            <StatCard
              etiqueta="Campos incompletos"
              valor={formatearNumero(resumen.alertas.declaracionesIncompletas)}
              icono={FileWarning}
              tono={resumen.alertas.declaracionesIncompletas > 0 ? 'ambar' : 'verde'}
              detalle="Declarante, cédula, cargo o fecha ausentes"
            />
            <StatCard
              etiqueta="Sin relación registrada"
              valor={formatearNumero(resumen.alertas.declaracionesSinRelacion)}
              icono={ShieldCheck}
              tono={resumen.alertas.declaracionesSinRelacion > 0 ? 'ambar' : 'verde'}
              detalle="Sin marcador de relación o conflicto sin detalle"
            />
          </section>

          <Panel
            titulo="Cobertura por hoja"
            descripcion="Declaraciones conservadas por cada hoja de la matriz de origen."
          >
            <Tabla>
              <Cabecera columnas={['Hoja', 'Declaraciones', 'Distribución']} />
              <tbody>
                {resumen.coberturaPorHoja.length === 0 ? (
                  <FilaVacia columnas={3} mensaje="No hay declaraciones sincronizadas." />
                ) : (
                  resumen.coberturaPorHoja.map((fila) => (
                    <tr key={fila.hoja} className="border-b border-stone-100 last:border-0">
                      <td className="px-3 py-3 font-medium text-stone-800">{hojaLabel(fila.hoja)}</td>
                      <td className="px-3 py-3 font-mono text-sm text-stone-700">
                        {formatearNumero(fila.total)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.round((fila.total / maximoCobertura) * 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Tabla>
          </Panel>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel
              titulo="Cédulas duplicadas"
              descripcion="Fichas que comparten una misma cédula normalizada."
            >
              <Tabla>
                <Cabecera columnas={['Cédula', 'Fichas']} />
                <tbody>
                  {resumen.duplicadosCedula.length === 0 ? (
                    <FilaVacia columnas={2} mensaje="No se detectaron cédulas duplicadas." />
                  ) : (
                    resumen.duplicadosCedula.slice(0, 20).map((fila) => (
                      <tr key={fila.cedula} className="border-b border-stone-100 last:border-0">
                        <td className="px-3 py-3 font-mono text-sm text-stone-800">{fila.cedula}</td>
                        <td className="px-3 py-3 text-sm text-stone-700">{fila.total}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Tabla>
            </Panel>

            <Panel
              titulo="Nombres duplicados"
              descripcion="Nombres canónicos repetidos en más de una ficha."
            >
              <Tabla>
                <Cabecera columnas={['Nombre', 'Fichas']} />
                <tbody>
                  {resumen.duplicadosNombre.length === 0 ? (
                    <FilaVacia columnas={2} mensaje="No se detectaron nombres duplicados." />
                  ) : (
                    resumen.duplicadosNombre.slice(0, 20).map((fila) => (
                      <tr key={fila.nombre} className="border-b border-stone-100 last:border-0">
                        <td className="px-3 py-3 font-medium text-stone-800">{fila.nombre}</td>
                        <td className="px-3 py-3 text-sm text-stone-700">{fila.total}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Tabla>
            </Panel>
          </div>

          <Panel
            titulo="Revisiones pendientes por tipo"
            descripcion="Distribución de la cola de casos ambiguos todavía no resueltos."
          >
            <Tabla>
              <Cabecera columnas={['Tipo de revisión', 'Casos', 'Estado']} />
              <tbody>
                {resumen.revisionesPorTipo.length === 0 ? (
                  <FilaVacia columnas={3} mensaje="No hay revisiones pendientes." />
                ) : (
                  resumen.revisionesPorTipo.map((fila) => (
                    <tr key={fila.tipo} className="border-b border-stone-100 last:border-0">
                      <td className="px-3 py-3 text-sm font-medium capitalize text-stone-800">
                        {fila.tipo.toLowerCase().replaceAll('_', ' ')}
                      </td>
                      <td className="px-3 py-3 font-mono text-sm text-stone-700">{fila.total}</td>
                      <td className="px-3 py-3">
                        <Badge tono="ambar">Pendiente</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Tabla>
          </Panel>
        </>
      ) : null}
    </div>
  );
}
