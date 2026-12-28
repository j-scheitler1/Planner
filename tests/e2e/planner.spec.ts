import type { Locator, Page } from '@playwright/test';
import { addTile, column, expect, fitBoard, goTo, test, tileIn, waitUntilSaved } from './test.ts';

/** The limit in requirement Q4. */
const LIVE_UPDATE_MS = 5_000;

test('a tile added in March shows under Ideas and No type yet', async ({ planner }) => {
  await addTile(planner, 'March', 'Cherry blossoms');
  await goTo(planner, 'Status');
  await expect(tileIn(planner, 'Ideas', 'Cherry blossoms')).toBeVisible();
  await goTo(planner, 'Activities');
  await expect(tileIn(planner, 'No type yet', 'Cherry blossoms')).toBeVisible();
});

test('a new tile is tagged with whoever is signed in', async ({ planner, otherPlanner }) => {
  await addTile(planner, 'April', 'Fishing');
  await addTile(otherPlanner, 'April', 'Pottery');
  await expect(tileIn(planner, 'April', 'Pottery')).toContainText('Amelia');
  await expect(tileIn(otherPlanner, 'April', 'Fishing')).toContainText('Josh');
});

test('dragging a tile moves it on the other person’s screen', async ({ planner, otherPlanner }) => {
  await goTo(planner, 'Status');
  await goTo(otherPlanner, 'Status');
  await addTile(planner, 'Ideas', 'Kayak trip');
  const tile = tileIn(planner, 'Ideas', 'Kayak trip');
  const from = (await tile.boundingBox())!;
  const target = column(planner, 'In planning');
  const to = (await target.boundingBox())!;

  await planner.mouse.move(from.x + 40, from.y + 20);
  await planner.mouse.down();
  await planner.mouse.move(to.x + 100, to.y + 100, { steps: 8 });
  await expect(target).toHaveAttribute('data-drop-target', 'true');
  await planner.mouse.up();

  await expect(tileIn(planner, 'In planning', 'Kayak trip')).toBeVisible();
  await expect(planner.getByRole('dialog')).toHaveCount(0);
  await expect(tileIn(otherPlanner, 'In planning', 'Kayak trip')).toBeVisible({
    timeout: LIVE_UPDATE_MS,
  });
});

test('dragging reorders tiles within a column', async ({ planner }) => {
  for (const title of ['First', 'Second', 'Third']) await addTile(planner, 'May', title);
  const first = (await tileIn(planner, 'May', 'First').boundingBox())!;
  const third = (await tileIn(planner, 'May', 'Third').boundingBox())!;
  await planner.mouse.move(third.x + 40, third.y + 20);
  await planner.mouse.down();
  await planner.mouse.move(first.x + 40, first.y + 5, { steps: 8 });
  await planner.mouse.up();
  await expect(column(planner, 'May').locator('.tile-title')).toHaveText([
    'Third',
    'First',
    'Second',
  ]);
});

test('every detail is still there after a reload', async ({ planner }) => {
  await addTile(planner, 'Someday', 'Cabin weekend');
  await tileIn(planner, 'Someday', 'Cabin weekend').click();
  const details = planner.getByRole('dialog');
  await details.getByLabel('Title').fill('Cabin by the lake');
  await details.getByLabel('Month').selectOption('June');
  await details.getByLabel('Status').selectOption('In progress');
  await details.getByLabel('Activity type').selectOption('Travel');
  await details.getByLabel('Who').selectOption('Amelia');
  await details.getByLabel('Notes').fill('Bring the good coffee.');
  await details.getByLabel('How long').pressSequentially('2.5 days');
  await details.getByLabel('Rough cost').fill('$1,250.50');
  await details.getByLabel('Links').fill('example.com/cabin');
  await details.getByRole('button', { name: 'Add link' }).click();
  const photo = await planner.screenshot();
  await details
    .locator('input[type=file]')
    .setInputFiles({ name: 'cabin.png', mimeType: 'image/png', buffer: photo });
  await expect(details.getByAltText('The tile’s photo')).toBeVisible();
  await waitUntilSaved(planner);
  await planner.reload();

  await expect(tileIn(planner, 'June', 'Cabin by the lake')).toContainText('2 days 12 hr');
  await tileIn(planner, 'June', 'Cabin by the lake').click();
  await expect(details.getByLabel('Who')).toHaveValue('amelia');
  await expect(details.getByLabel('Status')).toHaveValue('in-progress');
  await expect(details.getByLabel('Activity type').locator('option:checked')).toHaveText('Travel');
  await expect(details.getByLabel('Notes')).toHaveValue('Bring the good coffee.');
  await expect(details.getByLabel('How long')).toHaveValue('2 days 12 hr');
  await expect(details.getByLabel('Rough cost')).toHaveValue('$1,250.50');
  await expect(details.getByRole('link', { name: 'example.com/cabin' })).toBeVisible();
  const image = details.getByAltText('The tile’s photo');
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1440);
});

test('activity types can be added, renamed, and removed only once empty', async ({ planner }) => {
  await goTo(planner, 'Activities');
  await fitBoard(planner);
  await planner.getByRole('button', { name: 'Add an activity type' }).click();
  await planner.keyboard.type('Music');
  await planner.keyboard.press('Enter');
  await planner.keyboard.press('Escape');
  await addTile(planner, 'Music', 'Jazz night');

  await planner.getByRole('button', { name: 'Rename Music' }).click();
  await planner.keyboard.type('Concerts');
  await planner.keyboard.press('Enter');
  await expect(tileIn(planner, 'Concerts', 'Jazz night')).toBeVisible();

  const remove = planner.getByRole('button', { name: 'Remove Concerts' });
  await remove.click();
  await expect(planner.getByText('Concerts still has 1 tile.')).toBeVisible();
  await expect(tileIn(planner, 'Concerts', 'Jazz night')).toBeVisible();

  await tileIn(planner, 'Concerts', 'Jazz night').click();
  await planner.getByRole('button', { name: 'Delete tile' }).click();
  await remove.click();
  await expect(column(planner, 'Concerts')).toHaveCount(0);
  await planner.locator('.notice').getByRole('button', { name: 'Undo' }).click();
  await expect(column(planner, 'Concerts')).toBeVisible();
});

test('goals track a count or a done mark and stay off the boards', async ({ planner }) => {
  await goTo(planner, 'Goals');
  await planner.getByRole('button', { name: 'Add a goal to No column yet' }).click();
  await planner.keyboard.type('Hike 5 times');
  await planner.keyboard.press('Enter');
  await planner.keyboard.type('Learn to sail');
  await planner.keyboard.press('Enter');
  await planner.keyboard.press('Escape');

  await planner.getByRole('button', { name: 'Hike 5 times', exact: true }).click();
  await planner.getByLabel('Target count').fill('5');
  await planner.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  const raise = planner.getByRole('button', { name: 'Raise the count for Hike 5 times' });
  await raise.click();
  await raise.click();
  await expect(planner.getByText('2 of 5')).toBeVisible();

  const sailing = planner.getByRole('article').filter({ hasText: 'Learn to sail' });
  await sailing.getByRole('checkbox', { name: 'Done' }).check();
  await waitUntilSaved(planner);
  await planner.reload();
  await expect(planner.getByText('2 of 5')).toBeVisible();
  await expect(sailing.getByRole('checkbox', { name: 'Done' })).toBeChecked();
  for (const board of ['Months', 'Status', 'Activities']) {
    await goTo(planner, board);
    await expect(planner.getByText('Learn to sail')).toHaveCount(0);
  }
});

test('goals can be sorted into columns that people create', async ({ planner }) => {
  await goTo(planner, 'Goals');
  await planner.getByRole('button', { name: 'Add a column' }).click();
  await planner.keyboard.type('Health');
  await planner.keyboard.press('Enter');
  await planner.keyboard.type('Money');
  await planner.keyboard.press('Enter');
  await planner.keyboard.press('Escape');
  await planner.getByRole('button', { name: 'Add a goal to Health' }).click();
  await planner.keyboard.type('Save for a house');
  await planner.keyboard.press('Enter');
  await planner.keyboard.press('Escape');

  const goal = tileIn(planner, 'Health', 'Save for a house');
  const from = (await goal.boundingBox())!;
  const to = (await column(planner, 'Money').boundingBox())!;
  await planner.mouse.move(from.x + 20, from.y + 10);
  await planner.mouse.down();
  await planner.mouse.move(to.x + 80, to.y + 100, { steps: 8 });
  await planner.mouse.up();
  await expect(tileIn(planner, 'Money', 'Save for a house')).toBeVisible();

  await tileIn(planner, 'Money', 'Save for a house').click();
  await planner.getByRole('dialog').getByLabel('Column').selectOption('Health');
  await planner.keyboard.press('Escape');
  await expect(tileIn(planner, 'Health', 'Save for a house')).toBeVisible();

  await planner.getByRole('button', { name: 'Remove Health' }).click();
  await expect(tileIn(planner, 'No column yet', 'Save for a house')).toBeVisible();
  await waitUntilSaved(planner);
  await planner.reload();
  await expect(tileIn(planner, 'No column yet', 'Save for a house')).toBeVisible();
  await expect(column(planner, 'Money')).toBeVisible();
});

test('a month adds up the cost and hours of its tiles', async ({ planner }) => {
  await fitBoard(planner);
  for (const [title, cost, time] of [
    ['Concert', '80', '3 hours'],
    ['Museum', '19.50', '90 min'],
  ] as const) {
    await addTile(planner, 'August', title);
    await tileIn(planner, 'August', title).click();
    await planner.getByLabel('Rough cost').fill(cost);
    await planner.getByLabel('How long').fill(time);
    await planner.keyboard.press('Escape');
  }
  await expect(column(planner, 'August')).toContainText('Total $99.50 · 4.5 hr');
});

test('a new year carries over only the chosen tiles', async ({ planner, otherPlanner }) => {
  await fitBoard(planner);
  await addTile(planner, 'October', 'Leaf peeping');
  await addTile(planner, 'October', 'Corn maze');
  await waitUntilSaved(planner);
  await planner.getByLabel('Year').selectOption('Start 2028…');
  const dialog = planner.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'Leaf peeping' }).check();
  await dialog.getByRole('button', { name: 'Start 2028 with 1 carried over' }).click();

  await expect(planner).toHaveURL(/\/2028\/months$/);
  await expect(tileIn(planner, 'October', 'Leaf peeping')).toBeVisible();
  await expect(planner.getByText('Corn maze')).toHaveCount(0);
  await goTo(planner, 'Activities');
  await expect(column(planner, 'Date nights')).toBeVisible();

  await goTo(planner, 'Months');
  await planner.getByLabel('Year').selectOption('2027');
  await expect(tileIn(planner, 'October', 'Leaf peeping')).toBeVisible();
  await expect(tileIn(planner, 'October', 'Corn maze')).toBeVisible();
  await expect(otherPlanner.getByLabel('Year').locator('option')).toContainText(['2027', '2028']);
});

test('deleting offers an undo, and closing details keeps the view', async ({ planner }) => {
  await addTile(planner, 'February', 'Ice skating');
  const board = planner.locator('.canvas-board');
  await planner.mouse.move(700, 700);
  await planner.mouse.wheel(60, 40);
  const before = await board.getAttribute('style');
  await tileIn(planner, 'February', 'Ice skating').click();
  await planner.keyboard.press('Escape');
  await expect(planner.getByRole('dialog')).toHaveCount(0);
  expect(await board.getAttribute('style')).toBe(before);

  await tileIn(planner, 'February', 'Ice skating').click();
  await planner.getByRole('button', { name: 'Delete tile' }).click();
  await expect(tileIn(planner, 'February', 'Ice skating')).toHaveCount(0);
  await planner.locator('.notice').getByRole('button', { name: 'Undo' }).click();
  await expect(tileIn(planner, 'February', 'Ice skating')).toBeVisible();
});

test('a tile can be opened, moved and reordered with only the keyboard', async ({ planner }) => {
  await fitBoard(planner);
  await addTile(planner, 'December', 'Tree lights');
  await addTile(planner, 'December', 'Gingerbread');
  await tileIn(planner, 'December', 'Gingerbread').focus();
  await planner.keyboard.press('Enter');
  await planner.getByRole('button', { name: 'Move up' }).press('Enter');
  await planner.keyboard.press('Escape');
  await expect(column(planner, 'December').locator('.tile-title')).toHaveText([
    'Gingerbread',
    'Tree lights',
  ]);
  await planner.keyboard.press('Control+z');
  await expect(column(planner, 'December').locator('.tile-title')).toHaveText([
    'Tree lights',
    'Gingerbread',
  ]);
});

test('typing while offline is kept, explained and saved later', async ({ planner }) => {
  await addTile(planner, 'Someday', 'Stargazing');
  await waitUntilSaved(planner);
  await planner.context().setOffline(true);
  await tileIn(planner, 'Someday', 'Stargazing').click();
  await planner.getByLabel('Notes').fill('Typed without internet');
  await expect(planner.getByText('aren’t saved yet')).toBeVisible();
  await expect(planner.getByLabel('Notes')).toHaveValue('Typed without internet');
  await planner.context().setOffline(false);
  await waitUntilSaved(planner);
  await planner.reload();
  await tileIn(planner, 'Someday', 'Stargazing').click();
  await expect(planner.getByLabel('Notes')).toHaveValue('Typed without internet');
});

test('the fit button shows the whole board', async ({ planner }) => {
  await expect(column(planner, 'December')).not.toBeInViewport();
  await fitBoard(planner);
  // Not exactly 1, because browsers round the visible share.
  await expect(column(planner, 'Someday')).toBeInViewport({ ratio: 0.99 });
  await expect(column(planner, 'December')).toBeInViewport({ ratio: 0.99 });
});

test('moving through the board with Tab brings hidden columns into view', async ({ planner }) => {
  const lastButton = planner.getByRole('button', { name: 'Add a tile to December' });
  await expect(lastButton).not.toBeInViewport();
  const isFocused = () => lastButton.evaluate((button) => button === document.activeElement);
  for (let presses = 0; presses < 100 && !(await isFocused()); presses += 1) {
    await planner.keyboard.press('Tab');
  }
  await expect(lastButton).toBeFocused();
  await expect(lastButton).toBeInViewport({ ratio: 0.99 });
});

test('dragging a month moves only that month, for both people', async ({
  planner,
  otherPlanner,
}) => {
  const xy = async (locator: Locator) => {
    const { x, y } = (await locator.boundingBox())!;
    return { x: Math.round(x), y: Math.round(y) };
  };
  const january = column(planner, 'January');
  const february = column(planner, 'February');
  const [startJanuary, startFebruary] = [await xy(january), await xy(february)];

  await planner.mouse.move(startJanuary.x + 30, startJanuary.y + 300);
  await planner.mouse.down();
  await planner.mouse.move(startJanuary.x + 135, startJanuary.y + 440, { steps: 6 });
  await planner.mouse.up();

  // At 70% zoom, these are whole board units, so rounding doesn't blur the comparison.
  const moved = { x: startJanuary.x + 105, y: startJanuary.y + 140 };
  expect(await xy(january)).toEqual(moved);
  expect(await xy(february)).toEqual(startFebruary);
  await expect.poll(() => xy(column(otherPlanner, 'January'))).toEqual(moved);

  await planner.getByRole('button', { name: 'Line up the columns' }).click();
  await expect.poll(() => xy(january)).toEqual(startJanuary);
  await expect(planner.getByRole('button', { name: 'Line up the columns' })).toHaveCount(0);
  await planner.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => xy(january)).toEqual(moved);
  await planner.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => xy(january)).toEqual(startJanuary);
});

test('dragging the blank canvas still moves the whole board', async ({ planner }) => {
  const board = planner.locator('.canvas-board');
  const before = (await board.boundingBox())!;
  await planner.mouse.move(700, 850);
  await planner.mouse.down();
  await planner.mouse.move(640, 820, { steps: 4 });
  await planner.mouse.up();
  const after = (await board.boundingBox())!;
  expect(Math.round(after.x - before.x)).toBe(-60);
  expect(Math.round(after.y - before.y)).toBe(-30);
});

test('each person sees where the other is pointing', async ({ planner, otherPlanner }) => {
  const josh = otherPlanner.locator('.partner-cursor');
  await planner.mouse.move(500, 400);
  await expect(josh).toHaveText('Josh');
  // Zoomed differently, the pointer must still mark the same spot of the same column.
  await fitBoard(otherPlanner);
  await planner.mouse.move(520, 420);
  const shareOfColumn = async (page: Page, x: number) => {
    const box = (await column(page, 'February').boundingBox())!;
    return (x - box.x) / box.width;
  };
  const expected = await shareOfColumn(planner, 520);
  await expect
    .poll(async () => shareOfColumn(otherPlanner, (await josh.boundingBox())!.x))
    .toBeCloseTo(expected, 1);

  await otherPlanner.mouse.move(300, 300);
  await expect(planner.locator('.partner-cursor')).toHaveText('Amelia');

  await goTo(planner, 'Status');
  await planner.mouse.move(530, 430);
  await expect(josh).toHaveCount(0);
  await goTo(otherPlanner, 'Status');
  await planner.mouse.move(540, 440);
  await expect(josh).toBeVisible();
  await planner.context().close();
  await expect(josh).toHaveCount(0);
});

test('a tile is marked while the other person has it open', async ({ planner, otherPlanner }) => {
  await addTile(planner, 'January', 'Ski trip');
  const marked = otherPlanner.locator('.tile[data-open-by="josh"]');
  await tileIn(planner, 'January', 'Ski trip').click();
  await expect(marked).toContainText('Ski trip');
  // Someone who arrives later must see it too.
  await otherPlanner.reload();
  await expect(marked).toContainText('Ski trip');

  await tileIn(otherPlanner, 'January', 'Ski trip').click();
  await expect(otherPlanner.getByRole('dialog')).toContainText('Josh has this open too');
  await expect(planner.getByRole('dialog')).toContainText('Amelia has this open too');
  await planner.keyboard.press('Escape');
  await expect(otherPlanner.getByText('Josh has this open too')).toHaveCount(0);
  await expect(marked).toHaveCount(0);
});

test('a tile that both people heart gets a badge', async ({ planner, otherPlanner }) => {
  await addTile(planner, 'February', 'Fondue night');
  const badge = 'You both want this';
  const heart = (page: Page) => page.getByRole('button', { name: 'Heart Fondue night' });
  await heart(planner).click();
  await expect(planner.getByRole('dialog')).toHaveCount(0);
  await expect(heart(planner)).toHaveAttribute('aria-pressed', 'true');
  await expect(heart(otherPlanner)).toHaveAttribute('aria-pressed', 'false');
  await expect(otherPlanner.getByText(badge)).toHaveCount(0);
  await heart(otherPlanner).click();
  await expect(tileIn(planner, 'February', 'Fondue night')).toContainText(badge);
  await waitUntilSaved(otherPlanner);
  await planner.reload();
  await expect(tileIn(planner, 'February', 'Fondue night')).toContainText(badge);
});

test('reactions float up on both screens, but not while typing', async ({
  planner,
  otherPlanner,
}) => {
  await planner.mouse.move(600, 500);
  await expect(otherPlanner.locator('.partner-cursor')).toBeVisible();
  await planner.keyboard.press('2');
  await expect(planner.locator('.reaction')).toHaveText('🎉');
  await expect(otherPlanner.locator('.reaction')).toHaveText('🎉');
  await expect(otherPlanner.locator('.reaction')).toHaveCount(0);
  await addTile(planner, 'April', 'Trip 1');
  await expect(planner.locator('.reaction')).toHaveCount(0);
  await planner.getByRole('button', { name: '❤️' }).click();
  await expect(otherPlanner.locator('.reaction')).toHaveText('❤️');
});

test('completing a tile throws confetti on both screens', async ({ planner, otherPlanner }) => {
  await addTile(planner, 'March', 'Paint the kitchen');
  await expect(tileIn(otherPlanner, 'March', 'Paint the kitchen')).toBeVisible();
  await tileIn(planner, 'March', 'Paint the kitchen').click();
  await planner.getByLabel('Status').selectOption('In progress');
  await expect(planner.locator('.confetti')).toHaveCount(0);
  await Promise.all([
    expect(planner.locator('.confetti')).toBeVisible(),
    expect(otherPlanner.locator('.confetti')).toBeVisible(),
    planner.getByLabel('Status').selectOption('Completed'),
  ]);
  await expect(planner.locator('.confetti')).toHaveCount(0);
});
