import { expect, test } from '@playwright/test';

test('ingreso y navegación principal', async ({ page }) => {
  const email = process.env.ADMIN_EMAIL ?? 'admin@conflictos.local';
  const password = process.env.ADMIN_PASSWORD ?? '';

  await page.goto('/');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();

  await expect(page.getByRole('heading', { name: /^Inicio,/ })).toBeVisible();

  await page.locator('nav').getByRole('button', { name: 'Gerencias' }).click();
  await expect(page.getByRole('heading', { name: 'Gerencias y áreas' })).toBeVisible();

  await page.locator('nav').getByRole('button', { name: 'Personas' }).click();
  await expect(page.getByRole('heading', { name: 'Personas' }).first()).toBeVisible();

  await page.locator('nav').getByRole('button', { name: 'Bandeja de revisión' }).click();
  await expect(page.getByRole('heading', { name: 'Bandeja de revisión' }).first()).toBeVisible();

  await page.locator('nav').getByRole('button', { name: 'Calidad de datos' }).click();
  await expect(page.getByRole('heading', { name: 'Calidad de datos' }).first()).toBeVisible();
});
