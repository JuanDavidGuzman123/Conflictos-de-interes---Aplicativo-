import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const directorio = process.env.PG_DATA_DIR ?? path.join(os.homedir(), '.local', 'share', 'aplicativo-cumplimiento', 'postgres');
const puerto = Number(process.env.PG_PORT ?? 5432);
const usuario = process.env.PG_USER ?? 'postgres';
const contrasena = process.env.PG_PASSWORD ?? 'postgres';
const baseDatos = process.env.PG_DB ?? 'seguimiento_contrapartes';
const archivoVersion = path.join(directorio, 'PG_VERSION');

const cluster = new EmbeddedPostgres({
  databaseDir: directorio,
  port: puerto,
  user: usuario,
  password: contrasena,
  authMethod: 'password',
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: (line) => console.log(`[pg] ${line}`),
  onError: (mensaje) => console.error(`[pg-error] ${mensaje}`),
});

if (!existsSync(archivoVersion)) {
  console.log('Inicializando clúster...');
  await cluster.initialise();
}

await cluster.start();
console.log(`PostgreSQL listo en 127.0.0.1:${puerto}`);

const cliente = cluster.getPgClient('postgres');
try {
  await cliente.connect();
  const resultado = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [baseDatos]);
  if (resultado.rowCount === 0) {
    await cluster.createDatabase(baseDatos);
    console.log(`Base de datos ${baseDatos} creada`);
  } else {
    console.log(`Base de datos ${baseDatos} ya existe`);
  }
} finally {
  await cliente.end();
}

console.log('LISTO');
process.exit(0);
