import { existsSync, readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

if (existsSync('.env')) process.loadEnvFile('.env');

const prisma = new PrismaClient();
const archivo = process.argv[2];
const limpiar = process.argv.includes('--clean');

const modelos = {
  usuarios: 'usuario',
  sesiones: 'sesion',
  eventosAutenticacion: 'eventoAutenticacion',
  sincronizaciones: 'sincronizacion',
  personas: 'persona',
  declaraciones: 'declaracion',
  versiones: 'versionDeclaracion',
  revisiones: 'revision',
  erroresSincronizacion: 'errorSincronizacion',
  auditorias: 'auditoria',
};

const orden = Object.keys(modelos);

function transformar(nombre, registros) {
  return registros.map((registro) => {
    const copia = { ...registro };
    if (nombre === 'sincronizaciones' && copia.archivoTamano !== null && copia.archivoTamano !== undefined) {
      copia.archivoTamano = BigInt(copia.archivoTamano);
    }
    return copia;
  });
}

async function main() {
  if (!archivo) throw new Error('Uso: npm run db:restore -- <archivo.json> [--clean]');
  const contenido = JSON.parse(readFileSync(archivo, 'utf8'));
  if (contenido?.formato !== 'conflictos-backup') {
    throw new Error('El archivo no es un respaldo válido de Conflictos de interés');
  }

  if (limpiar) {
    console.log('Limpiando base de datos…');
    for (const nombre of [...orden].reverse()) {
      const eliminados = await prisma[modelos[nombre]].deleteMany();
      console.log(`  ${nombre}: ${eliminados.count} eliminados`);
    }
  }

  for (const nombre of orden) {
    const registros = transformar(nombre, contenido.datos?.[nombre] ?? []);
    if (registros.length === 0) continue;
    await prisma[modelos[nombre]].createMany({ data: registros, skipDuplicates: true });
    console.log(`  ${nombre}: ${registros.length} restaurados`);
  }
  console.log('Restauración finalizada');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
