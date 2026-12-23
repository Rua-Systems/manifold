import { randomUUID } from 'node:crypto';
import { expect, signIn, test } from './fixtures';

const ACTIVITY_CHART = 'Note and memory revisions per day, last 30 days';

test.beforeEach(async ({ page }) => {
	await signIn(page);
});

test('signing in opens the dashboard with its tiles and a card for every part', async ({
	page
}) => {
	await expect(page).toHaveURL(/\/dashboard$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

	const tiles = page.getByRole('list', { name: 'At a glance' });
	for (const label of ['Services', 'Notes', 'Memories', 'Files', 'Sessions']) {
		await expect(tiles.getByRole('link', { name: new RegExp(`^${label}`) })).toBeVisible();
	}
	for (const title of [
		'Activity',
		'Writing',
		'Storage',
		'Files',
		'Recently Changed',
		'Security and Access',
		'Map Notes',
		'AI Memory',
		'Services'
	]) {
		await expect(
			page.getByRole('heading', { level: 2, name: title, exact: true })
		).toBeVisible();
	}
	await expect(page.getByRole('heading', { level: 2, name: 'Vault' })).toHaveCount(0);

	await page.getByRole('link', { name: 'Open Storage' }).click();
	await expect(page).toHaveURL(/\/settings\/usage$/);
});

test('a changed note shows up among the recent changes', async ({ page }) => {
	const title = `Recent ${randomUUID().slice(0, 8)}`;
	await page.goto('/notes/new', { waitUntil: 'networkidle' });
	await page.getByLabel('Title', { exact: true }).fill(title);
	await expect(page.locator('.status > .current')).toHaveText('Saved');

	await page.goto('/dashboard', { waitUntil: 'networkidle' });
	const recent = page.getByRole('region', { name: 'Recently Changed', exact: true });
	await recent.getByRole('link', { name: new RegExp(title) }).click();
	await expect(page).toHaveURL(/\/notes\/[0-9a-f-]{36}$/);
});

test('the quick actions start a note and open the search', async ({ page }) => {
	await page.getByRole('button', { name: 'Search', exact: true }).last().click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');

	await page.getByRole('link', { name: 'New Note', exact: true }).last().click();
	await expect(page).toHaveURL(/\/notes\/new$/);
});

test('the charts read out each day from the keyboard', async ({ page }) => {
	const chart = page.getByRole('slider', { name: ACTIVITY_CHART });
	await chart.focus();
	await expect(chart).toHaveAttribute('aria-valuenow', '29');
	await expect(chart).toHaveAttribute('aria-valuetext', /You: \d+; .*API keys and tokens: \d+/);
	await chart.press('ArrowLeft');
	await expect(chart).toHaveAttribute('aria-valuenow', '28');
	await chart.press('Home');
	await expect(chart).toHaveAttribute('aria-valuenow', '0');
	await expect(page.getByRole('table', { name: ACTIVITY_CHART })).toHaveCount(1);

	const heat = page.getByRole('slider', {
		name: 'Note and memory revisions per day, last 18 weeks'
	});
	await heat.focus();
	await expect(heat).toHaveAttribute('aria-valuenow', '125');
	await heat.press('ArrowLeft');
	await expect(heat).toHaveAttribute('aria-valuenow', '118');
});

test('reading a day of the heat grid does not move the page', async ({ page }) => {
	const heat = page.getByRole('slider', {
		name: 'Note and memory revisions per day, last 18 weeks'
	});
	const card = page.locator('main section[aria-labelledby]').filter({ has: heat });
	await page.evaluate(() => document.fonts.ready);
	const before = await card.boundingBox();
	await heat.focus();
	await expect(card.getByText(/^\d+ on \w+, \w+ \d+$/)).toBeVisible();
	const during = await card.boundingBox();
	expect(during?.height).toBe(before?.height);
});

test('the cards fill the page in rows without a gap or a sideways scroll', async ({
	page,
	isMobile
}) => {
	await expect(page.getByRole('region', { name: 'Services', exact: true })).toBeVisible();
	// Nothing reaches past the right edge of the page. The tables kept for screen readers are
	// clipped by their box, so they do not count.
	const spilling = await page.evaluate(() => {
		const limit = document.documentElement.clientWidth;
		return [...document.querySelectorAll('main *')]
			.filter((element) => element.closest('.visually-hidden') === null)
			.filter((element) => element.getBoundingClientRect().right > limit + 1)
			.map((element) => element.tagName + '.' + element.getAttribute('class'));
	});
	expect(spilling).toEqual([]);

	test.skip(isMobile, 'Phones show the cards in one column.');
	await page.setViewportSize({ width: 1600, height: 1000 });
	// One measurement of every card, taken once the page has come to rest: the page rises into
	// place and the fonts arrive after the first paint, and boxes measured one by one on the way
	// do not belong to the same layout.
	const boxes = await page.evaluate(async () => {
		const running = document
			.getAnimations()
			.filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
		await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
		await document.fonts.ready;
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

		const found: Record<string, { x: number; y: number; width: number; height: number }> = {};
		for (const card of document.querySelectorAll('main section[aria-labelledby]')) {
			const heading = document.getElementById(card.getAttribute('aria-labelledby') ?? '');
			const rect = card.getBoundingClientRect();
			found[heading?.textContent?.trim() ?? ''] = {
				x: rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height
			};
		}
		return found;
	});
	const box = (name: string) => {
		const found = boxes[name];
		if (found === undefined) {
			throw new Error(`The ${name} card is not on the page.`);
		}
		return found;
	};
	const activity = box('Activity');
	const storage = box('Storage');
	const heat = box('Writing');
	const files = box('Files');
	const recent = box('Recently Changed');
	const access = box('Security and Access');
	const services = box('Services');

	// Storage stands beside activity and runs down beside the two cards under it.
	expect(storage.y).toBeCloseTo(activity.y, 0);
	expect(storage.x).toBeGreaterThan(activity.x + activity.width);
	expect(heat.y).toBeGreaterThan(activity.y + activity.height);
	expect(files.y).toBeCloseTo(heat.y, 0);
	expect(storage.y + storage.height).toBeCloseTo(files.y + files.height, 0);
	// The cards of a row end on one line.
	expect(access.y).toBeCloseTo(recent.y, 0);
	expect(access.height).toBeCloseTo(recent.height, 0);
	expect(services.y).toBeGreaterThan(recent.y + recent.height);
	// The right edge is one line down the page.
	expect(services.x + services.width).toBeCloseTo(storage.x + storage.width, 0);
});
