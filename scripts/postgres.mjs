import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import EmbeddedPostgres from 'embedded-postgres';
import { pg_ctl } from '@embedded-postgres/linux-x64';

const ejecutar = promisify(execFile);
const directorio = process.env.PG_DATA_DIR ?? path.join(os.homedir(), '.local', 'share', 'conflictos-interes', 'postgres');
const puerto = Number(process.env.PG_PORT ?? 55432);
const usuario = 'postgres';
const contrasena = 'password';
const baseDatos = 'conflictos';
const archivoVersion = path.join(directorio, 'PG_VERSION');

function crearCluster() {
  return new EmbeddedPostgres({
    databaseDir: directorio,
    port: puerto,
    user: usuario,
    password: contrasena,
    authMethod: 'password',
    persistent: true,
    autoRehydrateSymlinks: true,
    onLog: () => {},
    onError: (mensaje) => console.error(mensaje),
  });
}

async function estaCorriendo() {
  try {
    await ejecutar(pg_ctl, ['-D', directorio, 'status']);
    return true;
  } catch {
    return false;
  }
}

async function asegurarBase(cluster) {
  const cliente = cluster.getPgClient('postgres');
  try {
    await cliente.connect();
    const resultado = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [baseDatos]);
    if (resultado.rowCount === 0) await cluster.createDatabase(baseDatos);
  } finally {
    await cliente.end();
  }
}

function urlConexion() {
  return `postgresql://${usuario}:${contrasena}@127.0.0.1:${puerto}/${baseDatos}?schema=public`;
}

async function main() {
  const comando = process.argv[2] ?? 'run';
  const cluster = crearCluster();

  if (comando === 'status') {
    if (await estaCorriendo()) {
      console.log(`PostgreSQL corriendo en 127.0.0.1:${puerto}`);
      console.log(urlConexion());
    } else {
      console.log('PostgreSQL detenido');
    }
    return;
  }

  if (comando === 'stop') {
    if (await estaCorriendo()) {
      await ejecutar(pg_ctl, ['-D', directorio, '-m', 'fast', 'stop']);
      console.log('PostgreSQL detenido');
    } else {
      console.log('PostgreSQL ya estaba detenido');
    }
    return;
  }

  if (!existsSync(archivoVersion)) await cluster.initialise();
  const corriendo = await estaCorriendo();
  if (!corriendo) await cluster.start();
  await asegurarBase(cluster);

  if (comando === 'init') {
    if (!corriendo) await cluster.stop();
    console.log(`Clúster inicializado en ${directorio}`);
    console.log(urlConexion());
    return;
  }

  if (comando !== 'run') throw new Error(`Comando desconocido: ${comando}`);
  console.log(`PostgreSQL listo en 127.0.0.1:${puerto}`);
  console.log(urlConexion());
  await new Promise(() => {});
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
