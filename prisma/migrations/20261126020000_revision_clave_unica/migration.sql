ALTER TABLE "Revision" ADD COLUMN "claveRevision" TEXT;

WITH calculadas AS (
  SELECT
    ctid,
    md5(concat_ws(
      '|',
      "tipoRevision"::text,
      coalesce("hojaOrigen"::text, ''),
      coalesce("filaOrigen"::text, ''),
      coalesce("cedulaDetectada", ''),
      coalesce("codigoDetectado", ''),
      "motivo",
      "datosCrudos"::text,
      coalesce("datosNormalizados"::text, '')
    )) AS clave
  FROM "Revision"
), duplicados AS (
  SELECT
    ctid,
    row_number() OVER (PARTITION BY clave ORDER BY ctid) AS rn
  FROM calculadas
)
DELETE FROM "Revision" r
USING duplicados d
WHERE r.ctid = d.ctid AND d.rn > 1;

UPDATE "Revision"
SET "claveRevision" = md5(concat_ws(
  '|',
  "tipoRevision"::text,
  coalesce("hojaOrigen"::text, ''),
  coalesce("filaOrigen"::text, ''),
  coalesce("cedulaDetectada", ''),
  coalesce("codigoDetectado", ''),
  "motivo",
  "datosCrudos"::text,
  coalesce("datosNormalizados"::text, '')
));

ALTER TABLE "Revision" ALTER COLUMN "claveRevision" SET NOT NULL;

CREATE UNIQUE INDEX "Revision_claveRevision_key" ON "Revision"("claveRevision");
