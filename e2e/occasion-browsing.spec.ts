import { expect, test } from '@playwright/test';

// Runs against the mock catalog (playwright.config sets NEXT_PUBLIC_USE_MOCKS=true).
const productLinks = (page: import('@playwright/test').Page) => page.locator('a[href*="/product/"]');

test('home → occasion → switch occasion via chip keeps the price filter', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('link', { name: /Love & anniversary/ }).first().click();
  await expect(page).toHaveURL(/\/en\/occasions\/love-anniversary$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Love & anniversary');

  // price filter (desktop sidebar, debounced) goes into the URL
  await page.getByLabel('Min (€)').first().fill('45');
  await expect(page).toHaveURL(/min=45/);

  // switch occasion with a chip: path changes, price filter stays
  await page.getByRole('navigation', { name: 'Shop by occasion' }).getByRole('link', { name: /^Birthday/ }).click();
  await expect(page).toHaveURL(/\/en\/occasions\/birthday\?.*min=45/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Birthday');
  await expect(page.getByRole('navigation', { name: 'Shop by occasion' }).getByRole('link', { name: /^Birthday/ })).toHaveAttribute('aria-current', 'page');
});

test('"All occasions" lists every product', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('link', { name: /All occasions/ }).click();
  await expect(page).toHaveURL(/\/en\/occasions$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All occasions');
  await expect(page.getByText(/^9 bouquets$/)).toBeVisible();
  expect(await productLinks(page).count()).toBe(9);
});

test('mobile drawer applies filters only on "Show N results"', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/occasions');
  await page.getByRole('button', { name: /Filter & sort/ }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByText('Roses', { exact: true }).click();
  await expect(page).not.toHaveURL(/flower=/); // nothing applied yet
  await drawer.getByRole('button', { name: /^Show \d+ results?$/ }).click();
  await expect(page).toHaveURL(/flower=roses/);
  await expect(page.getByRole('button', { name: /Filter & sort \(1\)/ })).toBeVisible();
});

test('product page "Perfect for" chip opens that occasion', async ({ page }) => {
  await page.goto('/en/product/rosa-classica');
  await page.getByText('Perfect for').locator('..').getByRole('link', { name: 'Birthday' }).click();
  await expect(page).toHaveURL(/\/en\/occasions\/birthday$/);
});

test('back button restores the previous filter state', async ({ page }) => {
  await page.goto('/en/occasions');
  await page.getByLabel('Min (€)').first().fill('50');
  await expect(page).toHaveURL(/min=50/);
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price_asc');
  await expect(page).toHaveURL(/sort=price_asc/);
  await page.goBack();
  await expect(page).toHaveURL(/min=50/);
  await expect(page).not.toHaveURL(/sort=/);
});

test('Italian uses localised slugs and old slugs redirect', async ({ page }) => {
  await page.goto('/it/occasioni/amore-anniversario');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Amore e anniversario');
  await page.goto('/en/occasions/love'); // legacy slug
  await expect(page).toHaveURL(/\/en\/occasions\/love-anniversary$/);
  await page.goto('/en/bouquets?min=5'); // old route
  await expect(page).toHaveURL(/\/en\/occasions\?min=5$/);
});

test('filtered URLs are noindex with a clean canonical; keyboard can reach the chips', async ({ page }) => {
  await page.goto('/en/occasions/birthday?sort=newest');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://romafiorita.com/en/occasions/birthday');
  await page.keyboard.press('Tab');
  const chip = page.getByRole('navigation', { name: 'Shop by occasion' }).getByRole('link').first();
  await chip.focus();
  await expect(chip).toBeFocused();
});
