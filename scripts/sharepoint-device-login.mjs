import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

function parseEnv(raw) {
  const result = {}
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const separator = trimmed.indexOf('=')
    if (separator < 0) continue
    const key = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

const envPath = join(process.cwd(), '.env')
const env = { ...process.env, ...parseEnv(await readFile(envPath, 'utf8')) }

const tenantId = env.SHAREPOINT_TENANT_ID?.trim() ?? ''
const clientId = env.SHAREPOINT_CLIENT_ID?.trim() ?? ''

if (!tenantId || !clientId) {
  throw new Error('Faltan SHAREPOINT_TENANT_ID o SHAREPOINT_CLIENT_ID en .env')
}

const { guardarRefreshToken, rutaTokenFile } = require('./packages/graph-client/dist/index.js')

const deviceUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/devicecode`
const deviceResponse = await fetch(deviceUrl, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    client_id: clientId,
    scope: 'https://graph.microsoft.com/Files.Read.All offline_access',
  }),
})

if (!deviceResponse.ok) {
  throw new Error(await deviceResponse.text())
}

const device = await deviceResponse.json()
console.log(`Abre: ${device.verification_uri}`)
console.log(`Código: ${device.user_code}`)
if (device.message) console.log(device.message)

const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`
const deadline = Date.now() + device.expires_in * 1000
let waitMs = Math.max(device.interval ?? 5, 5) * 1000

while (Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, waitMs))

  const tokenResponse = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      device_code: device.device_code,
      client_id: clientId,
    }),
  })

  const data = await tokenResponse.json()

  if (tokenResponse.ok && data.access_token) {
    if (!data.refresh_token) {
      throw new Error('Microsoft no devolvió un refresh_token')
    }
    await guardarRefreshToken(data.refresh_token)
    console.log('DEVICE_LOGIN=OK')
    console.log(`Token guardado en: ${rutaTokenFile()}`)
    process.exit(0)
  }

  if (data.error === 'slow_down') {
    waitMs += 5000
    continue
  }
  if (data.error === 'authorization_pending') continue
  if (data.error === 'expired_token') {
    throw new Error('El código de dispositivo expiró')
  }
  if (data.error === 'access_denied') {
    throw new Error('Acceso denegado por el usuario')
  }
  throw new Error(data.error_description ?? data.error ?? `HTTP ${tokenResponse.status}`)
}

throw new Error('Tiempo agotado esperando la autorización')
