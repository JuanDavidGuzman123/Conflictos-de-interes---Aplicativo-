import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export function rutaTokenFile(): string {
  return (
    process.env.SHAREPOINT_TOKEN_FILE?.trim() ||
    join(
      homedir(),
      '.local',
      'share',
      'conflictos-interes',
      'sharepoint-tokens.json',
    )
  );
}

export async function leerRefreshToken(): Promise<string | null> {
  try {
    const crudo = await readFile(rutaTokenFile(), 'utf8');
    const datos = JSON.parse(crudo) as { refreshToken?: string };
    return datos.refreshToken?.trim() || null;
  } catch {
    return null;
  }
}

export async function guardarRefreshToken(
  refreshToken: string,
): Promise<void> {
  const ruta = rutaTokenFile();
  await mkdir(dirname(ruta), { recursive: true });
  await writeFile(
    ruta,
    JSON.stringify(
      { refreshToken, updatedAt: new Date().toISOString() },
      null,
      2,
    ),
    { encoding: 'utf8', mode: 0o600 },
  );
}
