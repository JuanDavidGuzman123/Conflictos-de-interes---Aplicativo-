import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

if (existsSync('.env')) process.loadEnvFile('.env');

const prisma = new PrismaClient();

function serializar(valor) {
  return JSON.parse(
    JSON.stringify(valor, (_clave, contenido) =>
      typeof contenido === 'bigint' ? contenido.toString() : contenido,
    ),
  );
}

function marcaTiempo() {
  const ahora = new Date();
  const cifras = (valor) => String(valor).padStart(2, '0');
  return `${ahora.getFullYear()}${cifras(ahora.getMonth() + 1)}${cifras(ahora.getDate())}-${cifras(ahora.getHours())}${cifras(ahora.getMinutes())}${cifras(ahora.getSeconds())}`;
}

async function main() {
  const destino = process.argv[2] ?? path.join('backups', `backup-${marcaTiempo()}.json`);
  const consultas = {
    usuarios: () => prisma.usuario.findMany(),
    sesiones: () => prisma.sesion.findMany(),
    eventosAutenticacion: () => prisma.eventoAutenticacion.findMany(),
    sincronizaciones: () => prisma.sincronizacion.findMany(),
    personas: () => prisma.persona.findMany(),
    declaraciones: () => prisma.declaracion.findMany(),
    versiones: () => prisma.versionDeclaracion.findMany(),
    revisiones: () => prisma.revision.findMany(),
    erroresSincronizacion: () => prisma.errorSincronizacion.findMany(),
    auditorias: () => prisma.auditoria.findMany(),
  };

  const datos = {};
  for (const [nombre, consultar] of Object.entries(consultas)) {
    datos[nombre] = serializar(await consultar());
  }

  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(
    destino,
    JSON.stringify(
      {
        formato: 'conflictos-backup',
        version: 1,
        generadoEn: new Date().toISOString(),
        datos,
      },
      null,
      2,
    ),
  );
  console.log(`Respaldo creado: ${destino}`);
  for (const [nombre, registros] of Object.entries(datos)) {
    console.log(`  ${nombre}: ${registros.length}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
