import { expect, test } from '@playwright/test';

test('creates a local project and exposes a recoverable snapshot', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /keep the story connected/i })).toBeVisible();

  await page.getByRole('button', { name: 'Create project' }).first().click();
  await page.getByLabel('Project name').fill('E2E Story');
  await page.getByRole('button', { name: 'Create project' }).last().click();

  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: 'E2E Story' })).toBeVisible();
  await page.getByRole('button', { name: 'Snapshot' }).click();
  await expect(page.getByText('Snapshot created')).toBeVisible();

  await page.getByRole('link', { name: 'Recovery', exact: true }).click();
  await expect(page.getByRole('heading', { name: /inspect first/i })).toBeVisible();
  await expect(page.getByText(/Snapshot \d{4}-\d{2}-\d{2}/)).toBeVisible();
});
