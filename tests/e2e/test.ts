import {
  test as base,
  expect,
  type Browser,
  type BrowserContextOptions,
  type Locator,
  type Page,
} from '@playwright/test';
import {
  createDataFolder,
  EMAILS,
  PASSWORD,
  removeDataFolder,
  startPlanner,
  type PlannerServer,
} from './plannerServer.ts';

interface Fixtures {
  /** A signed-in screen for each person. */
  planner: Page;
  otherPlanner: Page;
}

export const test = base.extend<Fixtures, { server: PlannerServer }>({
  server: [
    // Playwright reads the needed fixtures from this pattern, so it has to be here.
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const folder = await createDataFolder();
      const server = await startPlanner(folder);
      await use(server);
      await server.stop();
      await removeDataFolder(folder);
    },
    { scope: 'worker', timeout: 60_000 },
  ],
  baseURL: ({ server }, use) => use(server.url),
  planner: async ({ browser, server }, use) => {
    const page = await openPlanner(browser, server.url, EMAILS[0]);
    await use(page);
    await page.context().close();
  },
  otherPlanner: async ({ browser, server }, use) => {
    const page = await openPlanner(browser, server.url, EMAILS[1]);
    await use(page);
    await page.context().close();
  },
});

export { expect };

export async function openPlanner(
  browser: Browser,
  url: string,
  email: string,
  options: BrowserContextOptions = {},
): Promise<Page> {
  const context = await browser.newContext({ baseURL: url, ...options });
  const page = await context.newPage();
  // Tests share a planner, so what one test did would pop up as news in the next.
  await page.route('**/api/news', (route) => route.fulfill({ json: { items: [], through: 0 } }));
  await page.goto('/2027/months');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible();
  return page;
}

export function column(page: Page, name: string): Locator {
  return page.getByRole('region', { name, exact: true });
}

export function tileIn(page: Page, columnName: string, title: string): Locator {
  const openers = page.locator('.tile-open, .goal-open');
  return column(page, columnName).getByRole('button', { name: title }).and(openers);
}

export async function addTile(page: Page, columnName: string, title: string): Promise<void> {
  await page.getByRole('button', { name: `Add a tile to ${columnName}` }).click();
  await page.keyboard.type(title);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(tileIn(page, columnName, title)).toBeVisible();
}

export async function goTo(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name, exact: true }).click();
}

export async function waitUntilSaved(page: Page): Promise<void> {
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible();
}

export async function fitBoard(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Fit the whole board' }).click();
}
