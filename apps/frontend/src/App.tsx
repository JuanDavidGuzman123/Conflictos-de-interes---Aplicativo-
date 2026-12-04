import { useEffect, useState } from 'react';
import {
  Activity,
  ClipboardCheck,
  Database,
  House,
  Loader2,
  LogOut,
  Network,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { UsuarioAutenticado } from '@conflictos/shared';
import { api } from './api';
import { Calidad } from './views/Calidad';
import { EstructuraOrganizacional } from './views/EstructuraOrganizacional';
import { FichaPersona } from './views/FichaPersona';
import { Inicio } from './views/Inicio';
import { Login } from './views/Login';
import { Personas } from './views/Personas';
import { Revisiones } from './views/Revisiones';
import { Sharepoint } from './views/Sharepoint';
import { Sincronizacion } from './views/Sincronizacion';

type Vista =
  | 'inicio'
  | 'organizacion'
  | 'personas'
  | 'ficha'
  | 'revisiones'
  | 'sincronizacion'
  | 'calidad'
  | 'sharepoint';

type ApiEstado = 'conectada' | 'sin conexión' | 'verificando';

interface Navegacion {
  vista: Vista;
  personaId?: string;
}

interface OpcionNav {
  vista: Vista;
  etiqueta: string;
  descripcion: string;
  icono: LucideIcon;
}

interface GrupoNav {
  titulo: string;
  opciones: OpcionNav[];
}

const GRUPOS: GrupoNav[] = [
  {
    titulo: 'Trabajo diario',
    opciones: [
      { vista: 'inicio', etiqueta: 'Inicio', descripcion: 'Resumen y accesos', icono: House },
      {
        vista: 'organizacion',
        etiqueta: 'Gerencias',
        descripcion: 'Gerencias, áreas y cobertura',
        icono: Network,
      },
      { vista: 'personas', etiqueta: 'Personas', descripcion: 'Buscar y consultar fichas', icono: Users },
      {
        vista: 'revisiones',
        etiqueta: 'Bandeja de revisión',
        descripcion: 'Resolver casos pendientes',
        icono: ClipboardCheck,
      },
    ],
  },
  {
    titulo: 'Datos y configuración',
    opciones: [
      {
        vista: 'sincronizacion',
        etiqueta: 'Sincronización',
        descripcion: 'Ejecuciones y errores',
        icono: RefreshCw,
      },
      { vista: 'calidad', etiqueta: 'Calidad de datos', descripcion: 'Duplicados y cobertura', icono: ShieldCheck },
    ],
  },
];

const OPCIONES = GRUPOS.flatMap((grupo) => grupo.opciones);

const TITULOS: Record<Vista, string> = {
  inicio: 'Inicio',
  organizacion: 'Gerencias',
  personas: 'Personas',
  ficha: 'Perfil de la persona',
  revisiones: 'Bandeja de revisión',
  sincronizacion: 'Sincronización',
  calidad: 'Calidad de datos',
  sharepoint: 'Conexión SharePoint',
};

const DESCRIPCIONES: Record<Vista, string> = {
  inicio: 'Accesos principales y ruta recomendada para operar el sistema.',
  organizacion: 'Distribución real por gerencias, áreas, personas y declaraciones.',
  personas: 'Consulta la ficha consolidada de cada persona y todas sus declaraciones.',
  ficha: 'Datos de identificación, estado, declaraciones e historial de la persona.',
  revisiones: 'Revisa casos ambiguos, asígnalos y registra la decisión tomada.',
  sincronizacion: 'Controla la carga del Excel, compara ejecuciones y revisa errores.',
  calidad: 'Identifica datos incompletos, duplicados y cobertura por hoja.',
  sharepoint: 'Verifica la conexión con el archivo remoto y los permisos de Microsoft.',
};

const ESTADO_API: Record<ApiEstado, string> = {
  conectada: 'bg-emerald-500',
  'sin conexión': 'bg-red-500',
  verificando: 'bg-amber-400',
};

function BotonNav({
  opcion,
  activa,
  onClick,
}: {
  opcion: OpcionNav;
  activa: boolean;
  onClick: () => void;
}) {
  const Icono = opcion.icono;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activa ? 'page' : undefined}
      className={`group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition lg:w-full ${
        activa
          ? 'bg-emerald-50 text-emerald-800'
          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
      }`}
    >
      {activa ? <span className="absolute inset-y-2 left-0 hidden w-1 rounded-full bg-emerald-500 lg:block" /> : null}
      <Icono
        size={18}
        className={activa ? 'text-emerald-700' : 'text-stone-400 group-hover:text-stone-600'}
      />
      <span className="min-w-0">
        <span className="block truncate">{opcion.etiqueta}</span>
        <span className="mt-0.5 hidden truncate text-[11px] font-normal text-stone-400 lg:block">
          {opcion.descripcion}
        </span>
      </span>
    </button>
  );
}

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

  function vistaActiva(): Vista {
    if (navegacion.vista === 'ficha') return 'personas';
    return navegacion.vista;
  }

  function contenido() {
    switch (navegacion.vista) {
      case 'inicio':
        return <Inicio nombre={usuario?.nombre ?? 'Administrador'} onIr={ir} />;
      case 'organizacion':
        return <EstructuraOrganizacional onSeleccionarPersona={verFicha} />;
      case 'personas':
        return <Personas onSeleccionar={verFicha} />;
      case 'ficha':
        return navegacion.personaId ? (
          <FichaPersona personaId={navegacion.personaId} onVolver={() => ir('personas')} />
        ) : (
          <Personas onSeleccionar={verFicha} />
        );
      case 'revisiones':
        return <Revisiones />;
      case 'sincronizacion':
        return <Sincronizacion />;
      case 'calidad':
        return <Calidad />;
      case 'sharepoint':
        return <Sharepoint />;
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

        <div className="border-y border-stone-100 px-3 py-3 lg:hidden">
          <nav className="flex gap-1 overflow-x-auto pb-1" aria-label="Navegación principal">
            {OPCIONES.map((opcion) => (
              <BotonNav
                key={opcion.vista}
                opcion={opcion}
                activa={vistaActiva() === opcion.vista}
                onClick={() => ir(opcion.vista)}
              />
            ))}
          </nav>
        </div>

        <nav className="hidden border-t border-stone-100 px-3 py-4 lg:flex lg:flex-1 lg:flex-col" aria-label="Navegación principal">
          {GRUPOS.map((grupo) => (
            <div key={grupo.titulo} className="mb-5 last:mb-0">
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                {grupo.titulo}
              </p>
              <div className="space-y-1">
                {grupo.opciones.map((opcion) => (
                  <BotonNav
                    key={opcion.vista}
                    opcion={opcion}
                    activa={vistaActiva() === opcion.vista}
                    onClick={() => ir(opcion.vista)}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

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
              <p className="mt-1 max-w-2xl text-sm leading-6 text-stone-500">
                {DESCRIPCIONES[navegacion.vista]}
              </p>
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
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">{contenido()}</div>
      </main>
    </div>
  );
}
