-- CreateEnum
CREATE TYPE "EventoAutenticacionTipo" AS ENUM ('LOGIN_EXITOSO', 'LOGIN_FALLIDO', 'LOGOUT');

-- CreateTable
CREATE TABLE "EventoAutenticacion" (
    "id" TEXT NOT NULL,
    "tipo" "EventoAutenticacionTipo" NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "detalle" TEXT,
    "usuarioId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoAutenticacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventoAutenticacion_email_creadoEn_idx" ON "EventoAutenticacion"("email", "creadoEn");

-- CreateIndex
CREATE INDEX "EventoAutenticacion_tipo_creadoEn_idx" ON "EventoAutenticacion"("tipo", "creadoEn");

-- AddForeignKey
ALTER TABLE "EventoAutenticacion" ADD CONSTRAINT "EventoAutenticacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
