import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { SharePointEstado } from '@conflictos/shared';
import {
  adquirirToken,
  configuracionConsentimientoValida,
  configuracionLecturaValida,
  leerConfigSharepoint,
  obtenerMetadatos,
  permisosSharepoint,
  urlAdminConsent,
} from '@conflictos/graph-client';
import {
  adquirirTokenRest,
  configuracionRestValida,
  identificadorArchivoRest,
  leerConfigSharepointRest,
  obtenerMetadatosRest,
} from '@conflictos/graph-client';

const TIEMPO_ESTADO_MS = 10 * 60 * 1000;

function mensajeCorto(error: unknown): string {
  const texto = error instanceof Error ? error.message : String(error);
  return texto.length > 500 ? `${texto.slice(0, 497)}…` : texto;
}

function faltaConsentimiento(mensaje: string): boolean {
  return /AADSTS65001|admin consent|consentimiento|permission/i.test(mensaje);
}

@Injectable()
export class SharepointService {
  private readonly estados = new Map<string, number>();

  async estado(): Promise<SharePointEstado> {
    const config = leerConfigSharepoint();
    const configRest = leerConfigSharepointRest();

    if (!configuracionLecturaValida(config) && configuracionRestValida(configRest)) {
      return this.estadoRest(configRest);
    }

    const urlConsentimiento = configuracionConsentimientoValida(config)
      ? urlAdminConsent(config, this.crearEstado())
      : null;
    const respuesta: SharePointEstado = {
      habilitado: config.habilitado,
      origen: configuracionLecturaValida(config) ? 'sharepoint' : 'archivo-local',
      tenantId: config.tenantId,
      clientId: config.clientId,
      clientSecretConfigurado: Boolean(config.clientSecret),
      redirectUri: config.redirectUri,
      siteId: config.siteId,
      driveId: config.driveId,
      filePath: config.filePath,
      itemId: config.itemId,
      permisosSolicitados: [...permisosSharepoint()],
      consentimiento: 'NO_CONFIGURADO',
      detalle: null,
      urlConsentimiento,
      archivo: null,
    };

    if (!config.habilitado) {
      respuesta.detalle = 'La integración con SharePoint está desactivada.';
      return respuesta;
    }
    if (!configuracionConsentimientoValida(config)) {
      const faltan: string[] = [];
      if (!config.tenantId) faltan.push('SHAREPOINT_TENANT_ID');
      if (!config.clientId) faltan.push('SHAREPOINT_CLIENT_ID');
      if (!config.redirectUri) faltan.push('SHAREPOINT_REDIRECT_URI');
      respuesta.detalle = `Faltan ${faltan.join(', ')}.`;
      return respuesta;
    }
    if (!config.clientSecret) {
      respuesta.detalle = 'Falta SHAREPOINT_CLIENT_SECRET.';
      return respuesta;
    }
    if (!configuracionLecturaValida(config)) {
      respuesta.detalle =
        'Falta SHAREPOINT_FILE_PATH con SHAREPOINT_SITE_ID o SHAREPOINT_DRIVE_ID, o bien SHAREPOINT_ITEM_ID.';
      return respuesta;
    }

    try {
      const token = await adquirirToken(config);
      const metadatos = await obtenerMetadatos(config, token);
      respuesta.consentimiento = 'ACTIVO';
      respuesta.detalle = 'Permisos activos y archivo disponible para sincronización.';
      respuesta.archivo = {
        nombre: metadatos.nombre,
        tamano: Number(metadatos.tamano),
        modificado: metadatos.modificado.toISOString(),
      };
    } catch (error) {
      const mensaje = mensajeCorto(error);
      respuesta.consentimiento = faltaConsentimiento(mensaje) ? 'PENDIENTE' : 'ERROR';
      respuesta.detalle = mensaje;
    }
    return respuesta;
  }

  consentir(): { url: string } {
    const config = leerConfigSharepoint();
    if (!configuracionConsentimientoValida(config)) {
      throw new BadRequestException(
        'Configura SHAREPOINT_TENANT_ID, SHAREPOINT_CLIENT_ID y SHAREPOINT_REDIRECT_URI antes de solicitar permisos.',
      );
    }
    return { url: urlAdminConsent(config, this.crearEstado()) };
  }

  private async estadoRest(
    config: ReturnType<typeof leerConfigSharepointRest>,
  ): Promise<SharePointEstado> {
    const respuesta: SharePointEstado = {
      habilitado: true,
      origen: 'sharepoint-rest',
      tenantId: null,
      clientId: config.clientId,
      clientSecretConfigurado: Boolean(config.clientSecret),
      redirectUri: null,
      siteId: config.sitePath ? `https://${config.host}${config.sitePath}` : null,
      driveId: null,
      filePath: config.filePath,
      itemId: null,
      permisosSolicitados: ['Web.Read (App-Only del sitio)'],
      consentimiento: 'NO_CONFIGURADO',
      detalle: null,
      urlConsentimiento: null,
      archivo: null,
    };

    if (!configuracionRestValida(config)) {
      const faltan: string[] = [];
      if (!config.host) faltan.push('SHAREPOINT_REST_HOST');
      if (!config.sitePath) faltan.push('SHAREPOINT_REST_SITE_PATH');
      if (!config.filePath) faltan.push('SHAREPOINT_REST_FILE_PATH');
      if (!config.clientId) faltan.push('SHAREPOINT_REST_CLIENT_ID');
      if (!config.clientSecret) faltan.push('SHAREPOINT_REST_CLIENT_SECRET');
      if (!config.realm) faltan.push('SHAREPOINT_REST_REALM');
      respuesta.detalle = `Faltan ${faltan.join(', ')} para la conexión App-Only del sitio.`;
      return respuesta;
    }

    try {
      const token = await adquirirTokenRest(config);
      const metadatos = await obtenerMetadatosRest(config, token);
      respuesta.consentimiento = 'ACTIVO';
      respuesta.detalle = `App del sitio autorizada (${identificadorArchivoRest(config)}).`;
      respuesta.archivo = {
        nombre: metadatos.nombre,
        tamano: Number(metadatos.tamano),
        modificado: metadatos.modificado.toISOString(),
      };
    } catch (error) {
      const mensaje = mensajeCorto(error);
      respuesta.consentimiento = faltaConsentimiento(mensaje) ? 'PENDIENTE' : 'ERROR';
      respuesta.detalle = mensaje;
    }
    return respuesta;
  }

  callback(state: string | undefined, error: string | undefined): string {
    this.limpiarEstados();
    if (error) return this.destino('rechazado');
    if (!state || !this.estados.has(state)) return this.destino('estado-invalido');
    this.estados.delete(state);
    return this.destino('autorizado');
  }

  private crearEstado(): string {
    this.limpiarEstados();
    const estado = randomUUID();
    this.estados.set(estado, Date.now() + TIEMPO_ESTADO_MS);
    return estado;
  }

  private limpiarEstados(): void {
    const ahora = Date.now();
    for (const [clave, expira] of this.estados) {
      if (expira < ahora) this.estados.delete(clave);
    }
  }

  private destino(resultado: string): string {
    const base = (
      process.env.SHAREPOINT_FRONTEND_URL?.trim() ||
      process.env.PUBLIC_ORIGIN?.trim() ||
      'http://localhost:5173'
    ).replace(/\/$/, '');
    return `${base}/?sharepoint=${resultado}`;
  }
}
