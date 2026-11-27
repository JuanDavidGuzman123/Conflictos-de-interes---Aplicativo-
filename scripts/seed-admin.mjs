import { readFileSync } from 'node:fs';
import { randomBytes, scryptSync } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

function cargarEnv() {
  try {
    const contenido = readFileSync(new URL('../.env', import.meta.url), 'utf8');
    for (const linea of contenido.split(/\r?\n/)) {
      const recorte = linea.trim();
      if (!recorte || recorte.startsWith('#')) continue;
      const separador = recorte.indexOf('=');
      if (separador < 0) continue;
      const clave = recorte.slice(0, separador).trim();
      const valor = recorte.slice(separador + 1).trim().replace(/^"(.*)"$/, '$1');
      if (!process.env[clave]) process.env[clave] = valor;
    }
  } catch {}
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

async function main() {
  cargarEnv();
  const prisma = new PrismaClient();
  const email = (process.env.ADMIN_EMAIL ?? 'admin@conflictos.local').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const nombre = (process.env.ADMIN_NOMBRE ?? 'Administrador').trim();

  if (!password) {
    throw new Error('Falta ADMIN_PASSWORD en .env');
  }

  await prisma.usuario.upsert({
    where: { email },
    update: {
      nombre,
      passwordHash: hashPassword(password),
      rol: 'ADMINISTRADOR',
      activo: true,
    },
    create: {
      email,
      nombre,
      passwordHash: hashPassword(password),
      rol: 'ADMINISTRADOR',
      activo: true,
    },
  });

  await prisma.$disconnect();
  process.stdout.write(`Administrador listo: ${email}\n`);
}

void main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
