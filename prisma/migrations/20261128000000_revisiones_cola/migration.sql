-- CreateEnum
CREATE TYPE "PrioridadRevision" AS ENUM ('BAJA', 'MEDIA', 'ALTA');

-- AlterTable
ALTER TABLE "Revision" ADD COLUMN     "prioridad" "PrioridadRevision" NOT NULL DEFAULT 'MEDIA',
ADD COLUMN     "asignadoA" TEXT;

-- CreateIndex
CREATE INDEX "Revision_prioridad_asignadoA_idx" ON "Revision"("prioridad", "asignadoA");
