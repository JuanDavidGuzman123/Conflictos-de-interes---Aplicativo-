import { useState, type FormEvent } from 'react';
import { ArrowRight, Database, Loader2, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import type { UsuarioAutenticado } from '@conflictos/shared';
import { api } from '../api';

export function Login({ onIngresar }: { onIngresar: (usuario: UsuarioAutenticado) => void }) {
  const [email, setEmail] = useState('admin@conflictos.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const usuario = await api.auth.login({ email, password });
      onIngresar(usuario);
    } catch (razon: unknown) {
      setError(razon instanceof Error ? razon.message : String(razon));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-stone-950 px-4 py-10">
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-amber-400/10 blur-3xl" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-lime-100 ring-1 ring-emerald-400/30 backdrop-blur">
            <ShieldCheck size={24} />
          </span>
          <div>
            <p className="font-semibold leading-tight">Conflictos de interés</p>
            <p className="text-xs text-stone-400">Matriz FR-SG-93</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-stone-900">Iniciar sesión</h1>
              <p className="mt-1 text-sm text-stone-500">Acceso restringido al panel administrativo.</p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              Administrador
            </span>
          </div>

          <form onSubmit={enviar} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-stone-700">
                Correo
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={16}
                />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  className="field pl-9"
                  placeholder="admin@conflictos.local"
                />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-stone-700">
                Contraseña
              </label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  size={16}
                />
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(evento) => setPassword(evento.target.value)}
                  className="field pl-9"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <button type="submit" disabled={enviando} className="btn-primary w-full justify-center">
              {enviando ? <Loader2 className="animate-spin" size={16} /> : <ArrowRight size={16} />}
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>

          <div className="mt-6 flex items-center gap-2 border-t border-stone-100 pt-4 text-xs text-stone-500">
            <Database size={14} /> Los datos se consultan desde PostgreSQL; el Excel permanece intacto.
          </div>
        </div>
      </div>
    </div>
  );
}
