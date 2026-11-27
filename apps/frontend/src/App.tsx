import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarClock,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  House,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { UsuarioAutenticado } from '@conflictos/shared';
import { api } from './api';
import { Declaraciones } from './views/Declaraciones';
import { FichaPersona } from './views/FichaPersona';
import { Historial } from './views/Historial';
import { Inicio } from './views/Inicio';
import { Login } from './views/Login';
import { Personas } from './views/Personas';
import { Revisiones } from './views/Revisiones';
import { Sincronizacion } from './views/Sincronizacion';

type Vista =
  | 'inicio'
  | 'personas'
  | 'ficha'
  | 'historial'
  | 'declaraciones'
  | 'revisiones'
  | 'sincronizacion';

type ApiEstado = 'conectada' | 'sin conexión' | 'verificando';

interface Navegacion {
  vista: Vista;
  personaId?: string;
}

interface OpcionNav {
  vista: Vista;
  etiqueta: string;
  icono: LucideIcon;
}

const OPCIONES: OpcionNav[] = [
  { vista: 'inicio', etiqueta: 'Inicio', icono: House },
  { vista: 'personas', etiqueta: 'Personas', icono: Users },
  { vista: 'declaraciones', etiqueta: 'Declaraciones', icono: FileSpreadsheet },
  { vista: 'revisiones', etiqueta: 'Bandeja de revisión', icono: ClipboardCheck },
  { vista: 'sincronizacion', etiqueta: 'Sincronización', icono: RefreshCw },
];

const TITULOS: Record<Vista, string> = {
  inicio: 'Inicio',
  personas: 'Personas',
  ficha: 'Ficha de persona',
  historial: 'Historial de declaraciones',
  declaraciones: 'Declaraciones',
  revisiones: 'Bandeja de revisión',
  sincronizacion: 'Sincronización',
};

const ESTADO_API: Record<ApiEstado, string> = {
  conectada: 'bg-emerald-500',
  'sin conexión': 'bg-red-500',
  verificando: 'bg-amber-400',
};

export default function App() {
  const [navegacion, setNavegacion] = useState<Navegacion>({ vista: 'inicio' });
  const [apiEstado, setApiEstado] = useState<ApiEstado>('verificando');
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null | undefined>(undefined);

  useEffect(() => {
    let activo = true;
    api.auth
      .me()
      .then((valor) => {
        if (activo) setUsuario(valor);
      })
      .catch(() => {
        if (activo) setUsuario(null);
      });
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    let activo = true;
    api
      .health()
      .then((health) => {
        if (activo) setApiEstado(health.status === 'ok' ? 'conectada' : 'sin conexión');
      })
      .catch(() => {
        if (activo) setApiEstado('sin conexión');
      });
    return () => {
      activo = false;
    };
  }, []);

  async function cerrarSesion() {
    try {
      await api.auth.logout();
    } finally {
      setUsuario(null);
      setNavegacion({ vista: 'inicio' });
    }
  }

  if (usuario === undefined) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-stone-50 text-stone-500">
        <Loader2 className="animate-spin text-emerald-600" size={26} />
        <p className="text-sm">Verificando sesión…</p>
      </div>
    );
  }

  if (usuario === null) {
    return <Login onIngresar={setUsuario} />;
  }

  function desplazarArriba() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function ir(vista: Vista) {
    setNavegacion({ vista });
    desplazarArriba();
  }

  function verFicha(personaId: string) {
    setNavegacion({ vista: 'ficha', personaId });
    desplazarArriba();
  }

  function verHistorial(personaId: string) {
    setNavegacion({ vista: 'historial', personaId });
    desplazarArriba();
  }

  function vistaActiva(): Vista {
    if (navegacion.vista === 'ficha' || navegacion.vista === 'historial') return 'personas';
    return navegacion.vista;
  }

  function contenido() {
    switch (navegacion.vista) {
      case 'inicio':
        return <Inicio nombre={usuario?.nombre ?? 'Administrador'} onIr={ir} />;
      case 'personas':
        return <Personas onSeleccionar={verFicha} />;
      case 'ficha':
        return navegacion.personaId ? (
          <FichaPersona
            personaId={navegacion.personaId}
            onVolver={() => ir('personas')}
            onVerHistorial={verHistorial}
          />
        ) : (
          <Personas onSeleccionar={verFicha} />
        );
      case 'historial':
        return navegacion.personaId ? (
          <Historial
            personaId={navegacion.personaId}
            onVolver={() => verFicha(navegacion.personaId as string)}
          />
        ) : (
          <Personas onSeleccionar={verFicha} />
        );
      case 'declaraciones':
        return <Declaraciones onVerPersona={verFicha} />;
      case 'revisiones':
        return <Revisiones />;
      case 'sincronizacion':
        return <Sincronizacion />;
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 lg:flex">
      <aside className="border-b border-stone-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-500 text-white shadow-lg shadow-emerald-700/15">
            <ShieldCheck size={22} />
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold leading-tight text-stone-900">Conflictos de interés</p>
            <p className="text-xs text-stone-500">Matriz FR-SG-93</p>
          </div>
        </div>

        <div className="border-y border-stone-100 px-3 py-3 lg:border-y-0">
          <p className="hidden px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400 lg:block">
            Navegación
          </p>
          <nav className="flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {OPCIONES.map((opcion) => {
              const Icono = opcion.icono;
              const activa = vistaActiva() === opcion.vista;
              return (
                <button
                  key={opcion.vista}
                  type="button"
                  onClick={() => ir(opcion.vista)}
                  aria-current={activa ? 'page' : undefined}
                  className={`group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition lg:w-full ${
                    activa
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  {activa ? (
                    <span className="absolute inset-y-2 left-0 hidden w-1 rounded-full bg-emerald-500 lg:block" />
                  ) : null}
                  <Icono
                    size={18}
                    className={activa ? 'text-emerald-700' : 'text-stone-400 group-hover:text-stone-600'}
                  />
                  <span>{opcion.etiqueta}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto hidden p-5 lg:block">
          <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3">
            <p className="flex items-center gap-2 text-xs font-medium text-stone-600">
              <Database size={14} /> API
              <span className="ml-auto inline-flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${ESTADO_API[apiEstado]}`} />
                {apiEstado}
              </span>
            </p>
            <p className="mt-2 flex items-center gap-2 text-xs text-stone-500">
              <Activity size={14} /> Excel fuente: solo lectura
            </p>
          </div>
          <p className="mt-3 px-1 text-[11px] text-stone-400">Sistema administrativo · v1.0</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 border-b border-stone-200/80 bg-stone-50/90 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                Panel administrativo
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
                {TITULOS[navegacion.vista]}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 shadow-sm">
                <span
                  className={`h-2 w-2 rounded-full ${ESTADO_API[apiEstado]} ${
                    apiEstado === 'verificando' ? 'animate-pulse' : ''
                  }`}
                />
                API {apiEstado}
              </span>
              <span className="hidden items-center gap-2 rounded-full border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-700 shadow-sm sm:inline-flex">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-[11px] font-semibold text-amber-800">
                  {usuario.nombre.charAt(0).toUpperCase()}
                </span>
                {usuario.nombre}
                <span className="text-[10px] uppercase tracking-wide text-stone-400">
                  {usuario.rol}
                </span>
              </span>
              <button type="button" onClick={cerrarSesion} className="btn-secondary">
                <LogOut size={15} /> Salir
              </button>
              {(navegacion.vista === 'ficha' || navegacion.vista === 'historial') &&
              navegacion.personaId ? (
                <button
                  type="button"
                  onClick={() => verHistorial(navegacion.personaId as string)}
                  className="btn-secondary"
                >
                  <CalendarClock size={15} /> Historial
                </button>
              ) : null}
            </div>
          </div>
        </header>
        <div className="p-4 sm:p-6 lg:p-8">{contenido()}</div>
      </main>
    </div>
  );
}
