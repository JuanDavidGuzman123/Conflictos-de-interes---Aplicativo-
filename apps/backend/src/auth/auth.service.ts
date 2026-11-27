import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import type { LoginRequest, RolUsuario, UsuarioAutenticado } from '@conflictos/shared';
import { PrismaService } from '../prisma/prisma.service';

const COOKIE_SESION = 'sid';

interface UsuarioDB {
  id: string;
  email: string;
  nombre: string;
  rol: string;
  passwordHash: string;
  activo: boolean;
}

function normalizarCorreo(valor: unknown): string {
  if (typeof valor !== 'string') throw new BadRequestException('Correo obligatorio');
  const correo = valor.trim().toLowerCase();
  if (!correo || !correo.includes('@')) throw new BadRequestException('Correo inválido');
  return correo;
}

function validarPassword(valor: unknown): string {
  if (typeof valor !== 'string' || valor.length === 0) {
    throw new BadRequestException('Contraseña obligatoria');
  }
  return valor;
}

function verificarPassword(password: string, almacenado: string): boolean {
  const partes = almacenado.split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  const esperado = Buffer.from(partes[2] ?? '', 'hex');
  if (esperado.length === 0) return false;
  const calculado = scryptSync(password, partes[1] ?? '', esperado.length);
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function leerCookie(req: Request, nombre: string): string | null {
  const cruda = req.headers.cookie;
  if (!cruda) return null;
  for (const parte of cruda.split(';')) {
    const [clave, ...valor] = parte.trim().split('=');
    if (clave === nombre) return decodeURIComponent(valor.join('='));
  }
  return null;
}

function duracionSesionMs(): number {
  const horas = Number(process.env.SESSION_TTL_HOURS ?? 12);
  return (Number.isFinite(horas) && horas > 0 ? horas : 12) * 60 * 60 * 1000;
}

function opcionesCookie(conMaxAge = true): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    path: '/',
    ...(conMaxAge ? { maxAge: duracionSesionMs() } : {}),
  };
}

function ipSolicitud(req: Request): string | null {
  return req.ip || req.socket.remoteAddress || null;
}

function agenteSolicitud(req: Request): string | null {
  return req.get('user-agent') ?? null;
}

function limiteIntentos(): number {
  const valor = Number(process.env.MAX_LOGIN_INTENTOS ?? 5);
  return Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) : 5;
}

function minutosBloqueo(): number {
  const valor = Number(process.env.LOGIN_BLOQUEO_MINUTOS ?? 15);
  return Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) : 15;
}

function aUsuarioAutenticado(usuario: UsuarioDB): UsuarioAutenticado {
  return {
    id: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol as RolUsuario,
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async login(dto: LoginRequest, res: Response, req: Request): Promise<UsuarioAutenticado> {
    const email = normalizarCorreo(dto?.email);
    const password = validarPassword(dto?.password);
    await this.verificarLimite(email);
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });

    if (!usuario || !usuario.activo || !verificarPassword(password, usuario.passwordHash)) {
      await this.registrarEvento('LOGIN_FALLIDO', email, req, null, 'Credenciales inválidas');
      throw new UnauthorizedException('Credenciales inválidas');
    }

    await this.prisma.sesion.deleteMany({ where: { expiraEn: { lt: new Date() } } });
    const token = randomBytes(32).toString('base64url');
    await this.prisma.sesion.create({
      data: {
        tokenHash: hashToken(token),
        usuarioId: usuario.id,
        expiraEn: new Date(Date.now() + duracionSesionMs()),
      },
    });
    await this.registrarEvento('LOGIN_EXITOSO', email, req, usuario.id, null);
    res.cookie(COOKIE_SESION, token, opcionesCookie());
    return aUsuarioAutenticado(usuario);
  }

  async logout(req: Request, res: Response): Promise<{ ok: boolean }> {
    const usuario = await this.obtenerUsuario(req);
    const token = leerCookie(req, COOKIE_SESION);
    if (token) {
      await this.prisma.sesion.updateMany({
        where: { tokenHash: hashToken(token), revocadaEn: null },
        data: { revocadaEn: new Date() },
      });
    }
    await this.registrarEvento('LOGOUT', usuario?.email ?? 'desconocido', req, usuario?.id ?? null, null);
    res.clearCookie(COOKIE_SESION, opcionesCookie(false));
    return { ok: true };
  }

  async obtenerUsuario(req: Request): Promise<UsuarioAutenticado | null> {
    const token = leerCookie(req, COOKIE_SESION);
    if (!token) return null;
    const sesion = await this.prisma.sesion.findFirst({
      where: {
        tokenHash: hashToken(token),
        revocadaEn: null,
        expiraEn: { gt: new Date() },
        usuario: { activo: true },
      },
      include: { usuario: true },
    });
    return sesion ? aUsuarioAutenticado(sesion.usuario) : null;
  }

  private async verificarLimite(email: string): Promise<void> {
    const desde = new Date(Date.now() - minutosBloqueo() * 60 * 1000);
    const fallos = await this.prisma.eventoAutenticacion.count({
      where: { tipo: 'LOGIN_FALLIDO', email, creadoEn: { gte: desde } },
    });
    if (fallos >= limiteIntentos()) {
      throw new HttpException(
        'Demasiados intentos fallidos. Intente más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async registrarEvento(
    tipo: 'LOGIN_EXITOSO' | 'LOGIN_FALLIDO' | 'LOGOUT',
    email: string,
    req: Request,
    usuarioId: string | null,
    detalle: string | null,
  ): Promise<void> {
    try {
      await this.prisma.eventoAutenticacion.create({
        data: {
          tipo,
          email,
          ip: ipSolicitud(req),
          userAgent: agenteSolicitud(req),
          detalle,
          usuarioId,
        },
      });
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      this.logger.warn(`No se pudo registrar el evento de autenticación: ${mensaje}`);
    }
  }

  async me(req: Request): Promise<UsuarioAutenticado> {
    const usuario = await this.obtenerUsuario(req);
    if (!usuario) throw new UnauthorizedException('Sesión inválida o expirada');
    return usuario;
  }
}
