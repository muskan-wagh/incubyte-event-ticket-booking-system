// Captures real screenshots of the running SPA and records browser console errors.
// Usage: npm run dev (backend + frontend) then `node scripts/capture-screenshots.mjs`
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = '../screenshots';
mkdirSync(OUT, { recursive: true });

// Use the system Chrome because the cached Playwright browser build is older.
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(`console.error: ${message.text()}`);
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
  console.log('saved', name);
};

const login = async (email, password) => {
  await page.goto('http://localhost:5173/login');
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('Your password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL('**/events');
  await page.getByRole('heading', { name: 'Events', level: 1 }).waitFor();
};

await page.goto('http://localhost:5173/register');
await page.getByRole('heading', { name: 'Create your account' }).waitFor();
await shot('01-register.png');

await page.goto('http://localhost:5173/login');
await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
await shot('02-login.png');

await login('user@incubyte.test', 'User@12345');
// Let the success toast disappear so screenshots show the app, not a notification.
await page.waitForTimeout(4800);
await page.getByRole('link', { name: /View details for/ }).first().waitFor({ timeout: 15000 });
await shot('03-events-dashboard.png');

// Open the first event's details page.
await page.getByRole('link', { name: /View details for/ }).first().click();
await page.waitForURL((url) => /^\/events\/[^/]+$/.test(url.pathname));
await page.getByText('About this event').waitFor();
await shot('04-event-details.png');

await page.getByRole('button', { name: 'Book tickets' }).click();
await page.getByRole('dialog').waitFor();
await shot('05-booking-modal.png');
await page.getByRole('button', { name: 'Close dialog' }).click();

await page.goto('http://localhost:5173/bookings');
await page.getByRole('heading', { name: 'My bookings', level: 1 }).waitFor({ timeout: 15000 });
await page.waitForTimeout(600);
await shot('06-my-bookings.png');

await page.getByRole('button', { name: 'Log out' }).click();
await login('admin@incubyte.test', 'Admin@12345');
await page.goto('http://localhost:5173/admin');
await page.locator('table tbody tr').first().waitFor({ timeout: 15000 });
await shot('07-admin-dashboard.png');

await page.goto('http://localhost:5173/events');
await page.getByRole('link', { name: /View details for/ }).first().waitFor({ timeout: 15000 });
await page.setViewportSize({ width: 375, height: 812 });
await shot('08-mobile-events.png');

writeFileSync(`${OUT}/console-errors.txt`, consoleErrors.length ? `${consoleErrors.join('\n')}\n` : 'No console errors or page errors captured.\n');
console.log('console errors:', consoleErrors.length);
await browser.close();
