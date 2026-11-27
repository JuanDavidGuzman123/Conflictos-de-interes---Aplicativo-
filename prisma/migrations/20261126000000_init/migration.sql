-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "HojaOrigen" AS ENUM ('ADM_ACTIVOS', 'ADM_RETIRADOS', 'PASANTES_PRACTICANTES', 'F_VENTA_NOMINA', 'F_VENTA_RETIRADOS', 'OTROS_TERCEROS', 'IDENTIFICACION');

-- CreateEnum
CREATE TYPE "EstadoDeclaracion" AS ENUM ('VALIDA', 'PENDIENTE_REVISION');

-- CreateEnum
CREATE TYPE "EstadoRevision" AS ENUM ('PENDIENTE', 'RESUELTO', 'DESCARTADO');

-- CreateEnum
CREATE TYPE "EstadoSincronizacion" AS ENUM ('EN_CURSO', 'COMPLETADA', 'FALLIDA', 'ABORTADA');

-- CreateEnum
CREATE TYPE "TipoRevision" AS ENUM ('CEDULA_ANOMALA', 'NOMBRE_MULTIPLE_CEDULA', 'MISMO_NOMBRE_VARIAS_CEDULAS', 'DUPLICADO', 'DESPLAZAMIENTO_NO_RECUPERABLE', 'CRUCE_ENTRE_HOJAS', 'ACTIVO_Y_RETIRADO', 'FECHA_AMBIGUA', 'FECHA_INVALIDA', 'ANIO_INCONSISTENTE', 'FORMULA_EXTERNA', 'CAMPOS_INCOMPLETOS', 'DECLARACION_SIN_DECLARADO', 'DECLARADO_SIN_CONFLICTO', 'CARGO_SIN_CLASIFICAR', 'OTRO');

-- CreateTable
CREATE TABLE "Persona" (
    "id" TEXT NOT NULL,
    "cedulaNormalizada" TEXT,
    "cedulaCruda" TEXT,
    "nombres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "nombreCanonical" TEXT,
    "cargoActual" TEXT,
    "tipoPersona" TEXT,
    "categoriaOrigen" "HojaOrigen"[] DEFAULT ARRAY[]::"HojaOrigen"[],
    "estadoOrigen" TEXT,
    "estadoOficial" TEXT,
    "vistoEnUltimaSync" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Persona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Declaracion" (
    "id" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "codigo" TEXT,
    "hojaOrigen" "HojaOrigen" NOT NULL,
    "filaOrigen" INTEGER,
    "numeroCarpeta" TEXT,
    "cedulaDeclarante" TEXT,
    "nombreDeclarante" TEXT,
    "cargoDeclarante" TEXT,
    "proceso" TEXT,
    "subproceso" TEXT,
    "municipio" TEXT,
    "fechaDeclaracion" TIMESTAMP(3),
    "anioDeclarado" INTEGER,
    "relacionoConflicto" TEXT,
    "nombreDeclarado" TEXT,
    "cedulaDeclarado" TEXT,
    "cargoDeclarado" TEXT,
    "tipoConflicto" TEXT,
    "impedimento" TEXT,
    "sitioVenta" TEXT,
    "existeConflicto" TEXT,
    "medicion" TEXT,
    "claveNatural" TEXT NOT NULL,
    "hashContenido" TEXT NOT NULL,
    "ocurrencia" INTEGER NOT NULL DEFAULT 1,
    "varianteLayout" TEXT,
    "estadoDeclaracion" "EstadoDeclaracion" NOT NULL DEFAULT 'VALIDA',
    "vistoEnUltimaSync" BOOLEAN NOT NULL DEFAULT true,
    "datosCrudos" JSONB NOT NULL,
    "datosDeclaracion" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Declaracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersionDeclaracion" (
    "id" TEXT NOT NULL,
    "declaracionId" TEXT NOT NULL,
    "numeroVersion" INTEGER NOT NULL,
    "hashContenido" TEXT NOT NULL,
    "datosDeclaracion" JSONB NOT NULL,
    "motivo" TEXT,
    "sincronizacionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VersionDeclaracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Revision" (
    "id" TEXT NOT NULL,
    "tipoRevision" "TipoRevision" NOT NULL,
    "estado" "EstadoRevision" NOT NULL DEFAULT 'PENDIENTE',
    "hojaOrigen" "HojaOrigen",
    "filaOrigen" INTEGER,
    "cedulaDetectada" TEXT,
    "codigoDetectado" TEXT,
    "personaId" TEXT,
    "declaracionId" TEXT,
    "sincronizacionId" TEXT,
    "motivo" TEXT NOT NULL,
    "datosCrudos" JSONB NOT NULL,
    "datosNormalizados" JSONB,
    "resolucion" TEXT,
    "resueltoPor" TEXT,
    "resueltoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Revision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sincronizacion" (
    "id" TEXT NOT NULL,
    "archivoRuta" TEXT NOT NULL,
    "archivoHash" TEXT NOT NULL,
    "archivoTamano" BIGINT,
    "archivoMtime" TIMESTAMP(3),
    "estado" "EstadoSincronizacion" NOT NULL DEFAULT 'EN_CURSO',
    "inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMP(3),
    "filasLeidas" INTEGER NOT NULL DEFAULT 0,
    "filasInsertadas" INTEGER NOT NULL DEFAULT 0,
    "filasActualizadas" INTEGER NOT NULL DEFAULT 0,
    "filasVersionadas" INTEGER NOT NULL DEFAULT 0,
    "duplicadosDetectados" INTEGER NOT NULL DEFAULT 0,
    "revisionesCreadas" INTEGER NOT NULL DEFAULT 0,
    "mensaje" TEXT,

    CONSTRAINT "Sincronizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ErrorSincronizacion" (
    "id" TEXT NOT NULL,
    "sincronizacionId" TEXT NOT NULL,
    "hojaOrigen" "HojaOrigen",
    "filaOrigen" INTEGER,
    "codigoError" TEXT NOT NULL,
    "mensaje" TEXT NOT NULL,
    "datosCrudos" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ErrorSincronizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Auditoria" (
    "id" TEXT NOT NULL,
    "sincronizacionId" TEXT,
    "personaId" TEXT,
    "declaracionId" TEXT,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "valorCrudo" JSONB,
    "valorFinal" JSONB,
    "razon" TEXT,
    "usuario" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Persona_cedulaNormalizada_idx" ON "Persona"("cedulaNormalizada");

-- CreateIndex
CREATE INDEX "Persona_nombreCanonical_idx" ON "Persona"("nombreCanonical");

-- CreateIndex
CREATE INDEX "Persona_vistoEnUltimaSync_idx" ON "Persona"("vistoEnUltimaSync");

-- CreateIndex
CREATE UNIQUE INDEX "Declaracion_codigo_key" ON "Declaracion"("codigo");

-- CreateIndex
CREATE INDEX "Declaracion_personaId_fechaDeclaracion_idx" ON "Declaracion"("personaId", "fechaDeclaracion");

-- CreateIndex
CREATE INDEX "Declaracion_hojaOrigen_filaOrigen_idx" ON "Declaracion"("hojaOrigen", "filaOrigen");

-- CreateIndex
CREATE INDEX "Declaracion_claveNatural_ocurrencia_idx" ON "Declaracion"("claveNatural", "ocurrencia");

-- CreateIndex
CREATE INDEX "Declaracion_hashContenido_idx" ON "Declaracion"("hashContenido");

-- CreateIndex
CREATE INDEX "Declaracion_estadoDeclaracion_idx" ON "Declaracion"("estadoDeclaracion");

-- CreateIndex
CREATE INDEX "Declaracion_vistoEnUltimaSync_idx" ON "Declaracion"("vistoEnUltimaSync");

-- CreateIndex
CREATE UNIQUE INDEX "Declaracion_hojaOrigen_claveNatural_ocurrencia_key" ON "Declaracion"("hojaOrigen", "claveNatural", "ocurrencia");

-- CreateIndex
CREATE INDEX "VersionDeclaracion_hashContenido_idx" ON "VersionDeclaracion"("hashContenido");

-- CreateIndex
CREATE INDEX "VersionDeclaracion_sincronizacionId_idx" ON "VersionDeclaracion"("sincronizacionId");

-- CreateIndex
CREATE UNIQUE INDEX "VersionDeclaracion_declaracionId_numeroVersion_key" ON "VersionDeclaracion"("declaracionId", "numeroVersion");

-- CreateIndex
CREATE INDEX "Revision_estado_tipoRevision_idx" ON "Revision"("estado", "tipoRevision");

-- CreateIndex
CREATE INDEX "Revision_personaId_idx" ON "Revision"("personaId");

-- CreateIndex
CREATE INDEX "Revision_declaracionId_idx" ON "Revision"("declaracionId");

-- CreateIndex
CREATE INDEX "Revision_sincronizacionId_idx" ON "Revision"("sincronizacionId");

-- CreateIndex
CREATE INDEX "Sincronizacion_inicio_idx" ON "Sincronizacion"("inicio");

-- CreateIndex
CREATE INDEX "Sincronizacion_estado_idx" ON "Sincronizacion"("estado");

-- CreateIndex
CREATE INDEX "ErrorSincronizacion_sincronizacionId_idx" ON "ErrorSincronizacion"("sincronizacionId");

-- CreateIndex
CREATE INDEX "ErrorSincronizacion_codigoError_idx" ON "ErrorSincronizacion"("codigoError");

-- CreateIndex
CREATE INDEX "Auditoria_entidad_entidadId_idx" ON "Auditoria"("entidad", "entidadId");

-- CreateIndex
CREATE INDEX "Auditoria_sincronizacionId_idx" ON "Auditoria"("sincronizacionId");

-- CreateIndex
CREATE INDEX "Auditoria_personaId_idx" ON "Auditoria"("personaId");

-- CreateIndex
CREATE INDEX "Auditoria_declaracionId_idx" ON "Auditoria"("declaracionId");

-- AddForeignKey
ALTER TABLE "Declaracion" ADD CONSTRAINT "Declaracion_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "Persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionDeclaracion" ADD CONSTRAINT "VersionDeclaracion_declaracionId_fkey" FOREIGN KEY ("declaracionId") REFERENCES "Declaracion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionDeclaracion" ADD CONSTRAINT "VersionDeclaracion_sincronizacionId_fkey" FOREIGN KEY ("sincronizacionId") REFERENCES "Sincronizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Revision" ADD CONSTRAINT "Revision_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "Persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Revision" ADD CONSTRAINT "Revision_declaracionId_fkey" FOREIGN KEY ("declaracionId") REFERENCES "Declaracion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Revision" ADD CONSTRAINT "Revision_sincronizacionId_fkey" FOREIGN KEY ("sincronizacionId") REFERENCES "Sincronizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ErrorSincronizacion" ADD CONSTRAINT "ErrorSincronizacion_sincronizacionId_fkey" FOREIGN KEY ("sincronizacionId") REFERENCES "Sincronizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_sincronizacionId_fkey" FOREIGN KEY ("sincronizacionId") REFERENCES "Sincronizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "Persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_declaracionId_fkey" FOREIGN KEY ("declaracionId") REFERENCES "Declaracion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

