import type { TipoUnidadOrganizacional } from '@conflictos/shared';

export interface UnidadCatalogo {
  codigo: string;
  nombre: string;
  tipo: TipoUnidadOrganizacional;
  padreCodigo: string | null;
  orden: number;
}

export const UNIDADES_CATALOGO: readonly UnidadCatalogo[] = [
  { codigo: 'GG', nombre: 'Gerencia General', tipo: 'GERENCIA', padreCodigo: null, orden: 10 },
  { codigo: 'GG-STAFF', nombre: 'Staff de Gerencia General', tipo: 'AREA', padreCodigo: 'GG', orden: 10 },

  { codigo: 'GC', nombre: 'Gerencia Comercial', tipo: 'GERENCIA', padreCodigo: null, orden: 20 },
  { codigo: 'GC-OPERACIONES', nombre: 'Operaciones Comerciales', tipo: 'AREA', padreCodigo: 'GC', orden: 10 },
  { codigo: 'GC-ESTRATEGICA', nombre: 'Gestión Comercial Estratégica', tipo: 'AREA', padreCodigo: 'GC', orden: 20 },
  { codigo: 'GC-MERCADEO', nombre: 'Mercadeo y Comunicaciones', tipo: 'AREA', padreCodigo: 'GC', orden: 30 },
  { codigo: 'GC-PRODUCTO', nombre: 'Producto', tipo: 'AREA', padreCodigo: 'GC', orden: 40 },
  { codigo: 'GC-BETPLAY', nombre: 'Betplay', tipo: 'AREA', padreCodigo: 'GC', orden: 50 },
  { codigo: 'GC-COLOCADORES', nombre: 'Colocadores Independientes', tipo: 'AREA', padreCodigo: 'GC', orden: 60 },
  { codigo: 'GC-DATOS', nombre: 'Procesamiento de Datos', tipo: 'AREA', padreCodigo: 'GC', orden: 70 },
  { codigo: 'GC-LOCALIZADOS', nombre: 'Localizados', tipo: 'AREA', padreCodigo: 'GC', orden: 80 },
  { codigo: 'GC-SERVICIOS', nombre: 'Servicios', tipo: 'AREA', padreCodigo: 'GC', orden: 90 },
  { codigo: 'GC-COMERCIALIZACION', nombre: 'Comercialización', tipo: 'AREA', padreCodigo: 'GC', orden: 100 },

  { codigo: 'GI', nombre: 'Gerencia de Innovación', tipo: 'GERENCIA', padreCodigo: null, orden: 30 },
  { codigo: 'GI-DESARROLLO', nombre: 'Desarrollo de Software', tipo: 'AREA', padreCodigo: 'GI', orden: 10 },
  { codigo: 'GI-PROYECTOS', nombre: 'Proyectos', tipo: 'AREA', padreCodigo: 'GI', orden: 20 },

  { codigo: 'GJ', nombre: 'Gerencia Jurídica', tipo: 'GERENCIA', padreCodigo: null, orden: 40 },
  { codigo: 'GJ-JURIDICA', nombre: 'Gestión Jurídica', tipo: 'AREA', padreCodigo: 'GJ', orden: 10 },
  { codigo: 'GJ-CONTRACTUAL', nombre: 'Gestión Contractual', tipo: 'AREA', padreCodigo: 'GJ', orden: 20 },
  { codigo: 'GJ-JSA', nombre: 'Gestión de JSA', tipo: 'AREA', padreCodigo: 'GJ', orden: 30 },
  { codigo: 'GJ-LEGAL', nombre: 'Gestión Legal', tipo: 'AREA', padreCodigo: 'GJ', orden: 40 },

  { codigo: 'GT', nombre: 'Gerencia TICS', tipo: 'GERENCIA', padreCodigo: null, orden: 50 },
  { codigo: 'GT-COORDINACION', nombre: 'Coordinación TICS', tipo: 'AREA', padreCodigo: 'GT', orden: 10 },
  { codigo: 'GT-INFRAESTRUCTURA', nombre: 'Infraestructura y Hardware', tipo: 'AREA', padreCodigo: 'GT', orden: 20 },
  { codigo: 'GT-SOFTWARE', nombre: 'Software', tipo: 'AREA', padreCodigo: 'GT', orden: 30 },
  { codigo: 'GT-TELECOM', nombre: 'Telecomunicaciones', tipo: 'AREA', padreCodigo: 'GT', orden: 40 },
  { codigo: 'GT-CCTV', nombre: 'CCTV y Monitoreo', tipo: 'AREA', padreCodigo: 'GT', orden: 50 },

  { codigo: 'GF', nombre: 'Gerencia Financiera y Contable', tipo: 'GERENCIA', padreCodigo: null, orden: 60 },
  { codigo: 'GF-FINANCIERA', nombre: 'Recursos Financieros', tipo: 'AREA', padreCodigo: 'GF', orden: 10 },
  { codigo: 'GF-CONTABILIDAD', nombre: 'Contabilidad', tipo: 'AREA', padreCodigo: 'GF', orden: 20 },
  { codigo: 'GF-CARTERA', nombre: 'Cartera', tipo: 'AREA', padreCodigo: 'GF', orden: 30 },
  { codigo: 'GF-CONVENIOS', nombre: 'Convenios', tipo: 'AREA', padreCodigo: 'GF', orden: 40 },

  { codigo: 'GAU', nombre: 'Jefatura de Auditoría', tipo: 'GERENCIA', padreCodigo: null, orden: 70 },
  { codigo: 'GAU-INTERNA', nombre: 'Auditoría Interna', tipo: 'AREA', padreCodigo: 'GAU', orden: 10 },
  { codigo: 'GAU-CONTROL', nombre: 'Control Interno', tipo: 'AREA', padreCodigo: 'GAU', orden: 20 },
  { codigo: 'GAU-OPERATIVA', nombre: 'Auditoría Operativa', tipo: 'AREA', padreCodigo: 'GAU', orden: 30 },

  { codigo: 'GCS', nombre: 'Gerencia de Cumplimiento y SIG', tipo: 'GERENCIA', padreCodigo: null, orden: 80 },
  { codigo: 'GCS-CUMPLIMIENTO', nombre: 'Cumplimiento y Riesgos', tipo: 'AREA', padreCodigo: 'GCS', orden: 10 },
  { codigo: 'GCS-SIG', nombre: 'SIG', tipo: 'AREA', padreCodigo: 'GCS', orden: 20 },
  { codigo: 'GCS-SERVICIO', nombre: 'Servicio al Cliente', tipo: 'AREA', padreCodigo: 'GCS', orden: 30 },

  { codigo: 'GAD', nombre: 'Gerencia Administrativa', tipo: 'GERENCIA', padreCodigo: null, orden: 90 },
  { codigo: 'GAD-ABASTECIMIENTOS', nombre: 'Abastecimientos y Compras', tipo: 'AREA', padreCodigo: 'GAD', orden: 10 },
  { codigo: 'GAD-ALMACEN', nombre: 'Almacén', tipo: 'AREA', padreCodigo: 'GAD', orden: 20 },
  { codigo: 'GAD-ARRIENDOS', nombre: 'Arriendos', tipo: 'AREA', padreCodigo: 'GAD', orden: 30 },
  { codigo: 'GAD-ACTIVOS', nombre: 'Activos y Facturación', tipo: 'AREA', padreCodigo: 'GAD', orden: 40 },
  { codigo: 'GAD-INFRAESTRUCTURA', nombre: 'Infraestructura', tipo: 'AREA', padreCodigo: 'GAD', orden: 50 },
  { codigo: 'GAD-MANTENIMIENTO', nombre: 'Mantenimiento', tipo: 'AREA', padreCodigo: 'GAD', orden: 60 },
  { codigo: 'GAD-PARQUE', nombre: 'Parque Automotor', tipo: 'AREA', padreCodigo: 'GAD', orden: 70 },
  { codigo: 'GAD-SERVICIOS', nombre: 'Servicios Generales', tipo: 'AREA', padreCodigo: 'GAD', orden: 80 },
  { codigo: 'GAD-TALENTO', nombre: 'Talento Humano', tipo: 'AREA', padreCodigo: 'GAD', orden: 90 },
  { codigo: 'GAD-NOMINA', nombre: 'Nómina', tipo: 'AREA', padreCodigo: 'GAD', orden: 100 },
  { codigo: 'GAD-ESCRUTINIO', nombre: 'Escrutinio', tipo: 'AREA', padreCodigo: 'GAD', orden: 110 },
  { codigo: 'GAD-SEGURIDAD', nombre: 'Seguridad', tipo: 'AREA', padreCodigo: 'GAD', orden: 120 },
  { codigo: 'GAD-DOCUMENTAL', nombre: 'Gestión Documental', tipo: 'AREA', padreCodigo: 'GAD', orden: 130 },
  { codigo: 'GAD-ATENCION', nombre: 'Atención Corporativa', tipo: 'AREA', padreCodigo: 'GAD', orden: 140 },
  { codigo: 'GAD-ADMINISTRACION', nombre: 'Administración', tipo: 'AREA', padreCodigo: 'GAD', orden: 150 },
];

export const CODIGOS_GERENCIA = UNIDADES_CATALOGO.filter((unidad) => unidad.tipo === 'GERENCIA').map(
  (unidad) => unidad.codigo,
);

export const UNIDADES_POR_CODIGO = new Map(UNIDADES_CATALOGO.map((unidad) => [unidad.codigo, unidad]));
