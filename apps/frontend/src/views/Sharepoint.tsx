import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Cloud, ExternalLink, RefreshCw } from 'lucide-react';
import type { SharePointConsentimiento, SharePointEstado } from '@conflictos/shared';
import { api } from '../api';
import {
  Badge,
  EstadoCarga,
  Panel,
  formatearFechaHora,
  formatearNumero,
  textoOGuion,
} from '../components/ui';

const TONOS: Record<SharePointConsentimiento, 'verde' | 'ambar' | 'rojo' | 'gris'> = {
  ACTIVO: 'verde',
  PENDIENTE: 'ambar',
  ERROR: 'rojo',
  NO_CONFIGURADO: 'gris',
};

const AVISOS: Record<string, string> = {
  autorizado: 'Microsoft confirmó los permisos. El estado de SharePoint ya está actualizado.',
  rechazado: 'La autorización fue rechazada en Microsoft. Puedes intentarlo de nuevo.',
  'estado-invalido':
    'La respuesta de Microsoft no corresponde a una solicitud vigente. Solicita un enlace nuevo.',
};

export function Sharepoint() {
  const [estado, setEstado] = useState<SharePointEstado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setEstado(await api.sharepointEstado());
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    }
  }, []);

  useEffect(() => {
    void cargar();
    const parametro = new URLSearchParams(window.location.search).get('sharepoint');
    if (parametro) {
      setAviso(AVISOS[parametro] ?? 'Se recibió una respuesta de SharePoint.');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [cargar]);

  async function otorgar() {
    setAbriendo(true);
    setAviso(null);
    try {
      const respuesta = await api.sharepointConsentir();
      window.location.assign(respuesta.url);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
      setAbriendo(false);
    }
  }

  return (
    <div className="space-y-6">
      {aviso ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {aviso}
        </div>
      ) : null}

      <Panel
        titulo="Conexión con SharePoint"
        descripcion="Configuración lista para que el administrador acepte los permisos de Microsoft Graph."
        acciones={
          <button
            type="button"
            onClick={() => void cargar()}
            className="btn-secondary"
            disabled={estado === null}
          >
            <RefreshCw size={16} /> Verificar
          </button>
        }
      >
        <EstadoCarga error={error} cargando={estado === null && !error} />
        {estado ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tono={TONOS[estado.consentimiento]}>{estado.consentimiento}</Badge>
              <Badge tono={estado.origen === 'archivo-local' ? 'gris' : 'verde'}>
                Origen:{' '}
                {estado.origen === 'sharepoint'
                  ? 'SharePoint'
                  : estado.origen === 'sharepoint-rest'
                    ? 'SharePoint (App-Only)'
                    : 'archivo local'}
              </Badge>
              <Badge tono={estado.habilitado ? 'verde' : 'gris'}>
                {estado.habilitado ? 'Integración activada' : 'Integración desactivada'}
              </Badge>
            </div>

            <div
              className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                estado.consentimiento === 'ACTIVO'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : estado.consentimiento === 'PENDIENTE'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-stone-200 bg-stone-50 text-stone-700'
              }`}
            >
              {estado.consentimiento === 'ACTIVO' ? (
                <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              ) : (
                <AlertCircle className="mt-0.5 shrink-0" size={18} />
              )}
              <div>
                <p className="font-medium">
                  {estado.consentimiento === 'ACTIVO'
                    ? 'Permisos concedidos y archivo verificado'
                    : estado.consentimiento === 'PENDIENTE'
                      ? 'Solo falta la aceptación del administrador'
                      : 'Configuración pendiente'}
                </p>
                <p className="mt-1">{textoOGuion(estado.detalle)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void otorgar()}
                disabled={!estado.urlConsentimiento || abriendo}
                className="btn-primary"
              >
                <Cloud size={16} />
                {abriendo ? 'Abriendo Microsoft…' : 'Otorgar permisos'}
                <ExternalLink size={14} />
              </button>
            </div>
          </div>
        ) : null}
      </Panel>

      {estado ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel titulo="Configuración" descripcion="Valores leídos del entorno del servidor.">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {[
                ['Tenant ID', estado.tenantId],
                ['Client ID', estado.clientId],
                ['Redirect URI', estado.redirectUri],
                ['Site ID', estado.siteId],
                ['Drive ID', estado.driveId],
                ['Ruta del archivo', estado.filePath],
                ['Item ID', estado.itemId],
              ].map(([etiqueta, valor]) => (
                <div key={etiqueta} className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">{etiqueta}</dt>
                  <dd className="mt-1 break-all font-medium text-stone-900">
                    {textoOGuion(valor)}
                  </dd>
                </div>
              ))}
              <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                <dt className="text-xs text-stone-500">Client secret</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {estado.clientSecretConfigurado ? 'Configurado' : 'Faltante'}
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel titulo="Permisos y archivo" descripcion="Permisos de aplicación solicitados a Microsoft Graph.">
            <div className="flex flex-wrap gap-2">
              {estado.permisosSolicitados.map((permiso) => (
                <Badge key={permiso} tono="verde">
                  {permiso}
                </Badge>
              ))}
            </div>
            {estado.archivo ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Archivo</dt>
                  <dd className="mt-1 break-all font-medium text-stone-900">
                    {estado.archivo.nombre}
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3">
                  <dt className="text-xs text-stone-500">Tamaño</dt>
                  <dd className="mt-1 font-medium text-stone-900">
                    {formatearNumero(estado.archivo.tamano ?? 0)} bytes
                  </dd>
                </div>
                <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-3 sm:col-span-2">
                  <dt className="text-xs text-stone-500">Modificado</dt>
                  <dd className="mt-1 font-medium text-stone-900">
                    {formatearFechaHora(estado.archivo.modificado)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-500">
                El archivo se mostrará aquí cuando los permisos estén activos.
              </p>
            )}
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
