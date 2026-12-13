// Takes the README screenshots from a running app (npm run seed && npm run dev first).
// Uses your installed Chrome through playwright-core, so no browser download is needed.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://localhost:5173';
const executablePath =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const out = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

const join = async (name) =>
  (await fetch(`${base}/api/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })).json();

const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

await page.goto(base);
await page.getByLabel('Your name').waitFor();
await page.screenshot({ path: `${out}join.png` });

async function viewAs(name) {
  const member = await join(name);
  await page.evaluate((m) => localStorage.setItem('agent-huddle:member', JSON.stringify(m)), {
    id: member.id,
    name: member.name,
  });
  await page.goto(base);
  await page.getByText('Assign work to an agent').waitFor();
}

await viewAs('Asha');
await page.screenshot({ path: `${out}room.png` });

await viewAs('Ben');
await page.getByRole('tab', { name: 'On my agents' }).click();
await page.screenshot({ path: `${out}my-agents-work.png` });

await browser.close();
console.log(`Saved screenshots to ${out}`);
