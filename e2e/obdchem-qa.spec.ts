import { expect, test } from '@playwright/test';

test.describe('OBDChemQA E2E Suite', () => {
  test('renders nominal Quito telemetry with PASS status', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Sin datos OBD-II limpios/i })).toBeVisible();
    await expect(page.getByTestId('obd-overall-status')).toHaveText('PASS');
    await expect(page.getByTestId('obd-failed-count')).toHaveText('0 / 12');
  });

  test('injects catalyst degradation and detects DTC P0420', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Degradación de catalizador/i }).click();
    await expect(page.getByTestId('obd-overall-status')).toHaveText('FAIL');
    await expect(page.getByRole('cell', { name: 'P0420' }).first()).toBeVisible();
  });

  test('switches to Bogotá and persists audit in localStorage', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Bogotá/i }).click();
    await expect(page.getByRole('heading', { name: /Bogotá/i })).toBeVisible();

    await page.getByRole('button', { name: /Guardar auditoría local/i }).click();
    await expect(page.getByTestId('audit-row').first()).toBeVisible();
  });
});
