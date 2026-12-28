import type { Page } from '@playwright/test';
import type { NewsResponse } from '../../shared/planner.ts';
import { addTile, column, expect, fitBoard, test, tileIn, waitUntilSaved } from './test.ts';

async function addSurprise(page: Page, columnName: string, title: string): Promise<void> {
  await page.getByRole('button', { name: `Add a surprise to ${columnName}` }).click();
  await page.keyboard.type(title);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(tileIn(page, columnName, title)).toBeVisible();
  await waitUntilSaved(page);
}

test('a surprise never reaches the other person’s browser until it is revealed', async ({
  planner,
  otherPlanner,
}) => {
  const received: string[] = [];
  otherPlanner.on('websocket', (socket) =>
    socket.on('framereceived', ({ payload }) => received.push(String(payload))),
  );
  await otherPlanner.reload();
  const card = column(otherPlanner, 'February').getByText('A surprise from Josh');
  await expect(column(otherPlanner, 'February')).toBeVisible();

  await addSurprise(planner, 'February', 'Hot air balloon');
  await expect(card).toBeVisible();
  const loaded = await (await otherPlanner.request.get('/api/planner')).text();
  expect(received.some((text) => text.includes('"surpriseBy":"josh"'))).toBe(true);
  expect(received.join() + loaded).not.toContain('balloon');

  const planned = await (await planner.request.get('/api/planner')).json();
  const { id } = planned.tiles.find(({ title }: { title: string }) => title === 'Hot air balloon');
  const attempts = await Promise.all([
    otherPlanner.request.patch(`/api/tiles/${id}`, { data: { surpriseBy: null } }),
    otherPlanner.request.patch(`/api/tiles/${id}`, { data: { month: 3 } }),
  ]);
  expect(attempts.map((response) => response.status())).toEqual([403, 403]);
  const news = await (await otherPlanner.request.fetch('/api/news')).text();
  expect(news).toContain('surprised');
  expect(news).not.toContain('balloon');

  await tileIn(planner, 'February', 'Hot air balloon').click();
  await planner.getByRole('button', { name: 'Reveal it' }).click();
  await expect(tileIn(otherPlanner, 'February', 'Hot air balloon')).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('search finds a tile from another page and shows where it is', async ({ planner }) => {
  await fitBoard(planner);
  await addTile(planner, 'December', 'Northern lights');
  await waitUntilSaved(planner);
  // Opening the planner again starts zoomed in, with December out of sight.
  await planner.goto('/2027/goals');
  await expect(planner.getByRole('navigation', { name: 'Pages' })).toBeVisible();
  await planner.keyboard.press('/');
  await planner.keyboard.type('LIGHTS northern');
  await expect(planner.getByRole('dialog').getByText('1 found.')).toBeVisible();
  await planner.keyboard.press('Enter');
  await expect(planner.getByRole('dialog')).toHaveCount(0);
  await expect(planner).toHaveURL(/\/2027\/months$/);
  await expect(tileIn(planner, 'December', 'Northern lights')).toBeInViewport({ ratio: 1 });
});

test('stickers can be added, dragged and removed, for both people', async ({
  planner,
  otherPlanner,
}) => {
  await planner.getByRole('button', { name: 'Add a sticker' }).click();
  await planner.getByRole('button', { name: 'Add a plane sticker' }).click();
  const sticker = planner.getByRole('button', { name: 'plane sticker', exact: true });
  const otherSticker = otherPlanner.getByRole('button', { name: 'plane sticker', exact: true });
  await expect(otherSticker).toBeVisible();

  const start = (await sticker.boundingBox())!;
  const middle = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  await planner.mouse.move(middle.x, middle.y);
  await planner.mouse.down();
  await planner.mouse.move(middle.x + 150, middle.y + 80, { steps: 5 });
  await planner.mouse.up();
  const end = (await sticker.boundingBox())!;
  expect(end.x - start.x).toBeCloseTo(150, -1);
  expect(end.y - start.y).toBeCloseTo(80, -1);
  await expect.poll(async () => (await otherSticker.boundingBox())!.x).toBeCloseTo(end.x, -1);

  await sticker.click();
  await planner.getByRole('button', { name: 'Remove the plane sticker' }).click();
  await expect(otherSticker).toHaveCount(0);
  await planner.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(otherSticker).toBeVisible();
});

test('news tells what the other person did while away, once', async ({ planner, otherPlanner }) => {
  await otherPlanner.request.post('/api/news/read', { data: { through: null } });
  await otherPlanner.goto('about:blank');
  await addTile(planner, 'May', 'Wine tasting');
  await waitUntilSaved(planner);
  await planner.getByRole('button', { name: 'Heart Wine tasting' }).click();
  await waitUntilSaved(planner);

  await otherPlanner.unroute('**/api/news');
  const isRead = otherPlanner.waitForResponse('**/api/news/read');
  await otherPlanner.goto('/2027/goals');
  const news = otherPlanner.getByRole('region', { name: 'While you were away' });
  await expect(news).toContainText('Added Wine tasting');
  await expect(news).toContainText('Hearted Wine tasting');
  await isRead;
  await news.getByRole('button', { name: 'Wine tasting' }).first().click();
  await expect(tileIn(otherPlanner, 'May', 'Wine tasting')).toBeInViewport();

  const left: NewsResponse = await (await otherPlanner.request.get('/api/news')).json();
  expect(left.items).toEqual([]);
  // One's own changes aren't news.
  const own: NewsResponse = await (await planner.request.get('/api/news')).json();
  expect(own.items.filter(({ title }) => title === 'Wine tasting')).toEqual([]);
});
