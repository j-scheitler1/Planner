import type { Page } from '@playwright/test';
import { EMAILS } from './plannerServer.ts';
import { addTile, column, expect, goTo, openPlanner, test as base, tileIn } from './test.ts';

interface Finger {
  x: number;
  y: number;
}

const test = base.extend<{ phone: Page }>({
  phone: async ({ browser, server }, use) => {
    const page = await openPlanner(browser, server.url, EMAILS[0], {
      viewport: { width: 375, height: 720 },
      hasTouch: true,
      isMobile: true,
    });
    await use(page);
    await page.context().close();
  },
});

/** Playwright can only tap, so longer touches go through the browser's own test interface. */
async function touch(page: Page) {
  const session = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    press: (...fingers: Finger[]) => send('touchStart', fingers),
    move: async (from: Finger[], to: Finger[], steps = 8) => {
      for (let step = 1; step <= steps; step += 1) {
        const between = (a: number, b: number) => a + ((b - a) * step) / steps;
        const fingers = from.map((finger, index) => ({
          x: between(finger.x, to[index]!.x),
          y: between(finger.y, to[index]!.y),
        }));
        await send('touchMove', fingers);
      }
    },
    lift: () => send('touchEnd', []),
  };
}

async function centerOf(page: Page, columnName: string, title: string): Promise<Finger> {
  const box = (await tileIn(page, columnName, title).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('swiping over a tile pans the board and doesn’t open it', async ({ phone }) => {
  await addTile(phone, 'Someday', 'Swipe me');
  const start = await centerOf(phone, 'Someday', 'Swipe me');
  const end = { x: start.x - 120, y: start.y };
  const finger = await touch(phone);
  await finger.press(start);
  await finger.move([start], [end]);
  // Resting before lifting means no glide, so the distance is predictable.
  await phone.waitForTimeout(150);
  await finger.lift();
  const after = await centerOf(phone, 'Someday', 'Swipe me');
  expect(start.x - after.x).toBeGreaterThan(90);
  expect(start.x - after.x).toBeLessThan(125);
  await expect(phone.getByRole('dialog')).toHaveCount(0);

  await tileIn(phone, 'Someday', 'Swipe me').tap();
  await expect(phone.getByRole('dialog')).toBeVisible();
});

test('holding a tile picks it up to move it to another column', async ({ phone }) => {
  await addTile(phone, 'Someday', 'Hold me');
  const start = await centerOf(phone, 'Someday', 'Hold me');
  const january = (await column(phone, 'January').boundingBox())!;
  const end = { x: january.x + 20, y: start.y + 60 };
  const finger = await touch(phone);
  await finger.press(start);
  await expect(phone.locator('.tile-ghost')).toBeVisible();
  await finger.move([start], [end]);
  await finger.lift();
  await expect(tileIn(phone, 'January', 'Hold me')).toBeVisible();
  await expect(phone.getByRole('dialog')).toHaveCount(0);
});

test('two fingers zoom', async ({ phone }) => {
  const before = (await column(phone, 'Someday').boundingBox())!.width;
  const [near, far] = [
    [
      { x: 160, y: 400 },
      { x: 210, y: 400 },
    ],
    [
      { x: 110, y: 400 },
      { x: 260, y: 400 },
    ],
  ];
  const fingers = await touch(phone);
  await fingers.press(...far!);
  await fingers.move(far!, near!);
  await fingers.lift();
  const after = (await column(phone, 'Someday').boundingBox())!.width;
  expect(after / before).toBeGreaterThan(0.25);
  expect(after / before).toBeLessThan(0.45);
});

test('the toolbars fit the screen without covering each other', async ({ phone }) => {
  for (const width of [375, 360, 320]) {
    await phone.setViewportSize({ width, height: 640 });
    const boxes = await phone.locator('.toolbar').evaluateAll((toolbars) =>
      toolbars.map((toolbar) => {
        const { left, right, top, bottom } = toolbar.getBoundingClientRect();
        const overflows = toolbar.scrollWidth > toolbar.clientWidth;
        return { left, right, top, bottom, overflows };
      }),
    );
    expect(boxes).toHaveLength(4);
    for (const [index, box] of boxes.entries()) {
      expect(box.overflows).toBe(false);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
      for (const other of boxes.slice(index + 1)) {
        const isApart =
          box.right <= other.left ||
          other.right <= box.left ||
          box.bottom <= other.top ||
          other.bottom <= box.top;
        expect(isApart).toBe(true);
      }
    }
  }
});

test('details fill the screen and never scroll sideways', async ({ phone }) => {
  await addTile(phone, 'Someday', 'Small screen');
  await tileIn(phone, 'Someday', 'Small screen').tap();
  const dialog = phone.getByRole('dialog');
  expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 375, height: 720 });
  expect(await dialog.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)).toBe(
    0,
  );
  await dialog.getByLabel('Month').selectOption('January');
  await dialog.getByRole('button', { name: 'Done' }).tap();
  await expect(tileIn(phone, 'January', 'Small screen')).toBeVisible();
  await goTo(phone, 'Goals');
  await expect(column(phone, 'No column yet')).toBeVisible();
});
