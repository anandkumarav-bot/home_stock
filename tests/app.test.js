// Headless browser smoke test for Home Stock.
// Opens each of the five tabs, adds an entry on each, then checks that a
// backup (file and text) can be exported and restored without losing data.
// Run with: npm test   (first time: npm install && npx playwright install chromium)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const APP = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const KEY = 'homestock1';

let browser, page;
const errors = [];

const state = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
const tab = t => page.click(`nav [data-t="${t}"]`);
const appText = () => page.locator('#app').innerText();

// Pick a product from the picker sheet that opens after pressing a Product button.
async function pickItem(button, itemId) {
  await page.click(button);
  await page.locator('#pk').waitFor({ state: 'visible' });
  await page.click(`#pl [data-i="${itemId}"]`);
  await page.locator('#pk').waitFor({ state: 'hidden' });
}

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ acceptDownloads: true });
  page.on('pageerror', e => errors.push(e.message));
  // Pressing an "arm" button twice is how the app confirms; no dialogs are expected.
  page.on('dialog', d => { errors.push('Unexpected dialog: ' + d.message()); d.dismiss(); });
  await page.goto(APP);
  await page.locator('nav').waitFor();
});

after(async () => { await browser?.close(); });

test('Daily buy: adds a purchase', async () => {
  await tab('daily');
  await page.selectOption('#fc', '0'); // Dairy Products
  await pickItem('#fib', '1'); // Milk - Full Cream
  await page.fill('#fq', '2');
  await page.selectOption('#fu', 'L');
  await page.fill('#fp', '30');
  await page.click('[data-a="d_save"]');
  const text = await appText();
  assert.match(text, /Milk - Full Cream/);
  assert.match(text, /60\.00/);
  const rows = Object.values((await state()).d).flatMap(d => d.rows);
  assert.equal(rows.length, 1);
  assert.deepEqual({ i: rows[0].i, q: rows[0].q, p: rows[0].p, u: rows[0].u }, { i: '1', q: 2, p: 30, u: 'L' });
});

test('Monthly buy: adds an item to the cart', async () => {
  await tab('list');
  await page.selectOption('#cc', '4'); // Kitchen Groceries & Staples
  await page.click('#app [data-a="c_pick"]');
  await page.locator('#pk').waitFor({ state: 'visible' });
  const first = page.locator('#pl [data-a="d_pickit"]').first();
  const itemId = await first.getAttribute('data-i');
  await first.click();
  await page.locator('#pk').waitFor({ state: 'hidden' });
  await page.fill('#cq', '1');
  await page.selectOption('#cu', 'kg');
  await page.click('[data-a="c_add"]');
  assert.match(await appText(), /Cart · 1 item/);
  const cart = (await state()).k;
  assert.equal(cart.length, 1);
  assert.equal(cart[0].i, itemId);
});

test('Register: shows the daily purchase', async () => {
  await tab('reg');
  await page.click('[data-a="r_t"][data-t="m"]'); // Monthly view, current month
  const text = await appText();
  assert.match(text, /Total ₹60\.00/);
  assert.match(text, /1 entries/);
});

test('Final Account: saves a payment voucher', async () => {
  await tab('fa');
  await page.click('[data-a="a_go"][data-k="v:Payment"]');
  await page.selectOption('[data-ff="dr"]', 'Household Expenses');
  await page.selectOption('[data-ff="cr"]', 'Cash');
  await page.fill('[data-ff="a"]', '250');
  await page.fill('[data-ff="n"]', 'Test voucher');
  await page.click('[data-a="a_vsave"]');
  assert.match(await appText(), /Voucher saved ✓/);
  const v = (await state()).fa.v;
  assert.equal(v.length, 1);
  assert.equal(v[0].a, 250);
  assert.equal(v[0].n, 'Test voucher');
  await page.click('[data-a="a_go"][data-k=""]'); // back to the menu
});

test('More: adds a custom item', async () => {
  await tab('more');
  await page.fill('#nn', 'Test Item XYZ');
  await page.selectOption('#nc', '18'); // Stationery
  await page.click('[data-a="add"]');
  assert.match(await appText(), /Added to Stationery/);
  assert.ok((await state()).c.some(c => c[2] === 'Test Item XYZ'));
});

test('Backup: file export and restore round trip', async () => {
  const before = await state();
  await tab('more');

  // Save backup file (standalone mode downloads it).
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('[data-a="bkf"]'),
  ]);
  assert.match(download.suggestedFilename(), /^HomeStock-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hs-')), download.suggestedFilename());
  await download.saveAs(file);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), before);

  await eraseAll();

  // Restore from file.
  await page.setInputFiles('#bkfile', file);
  await confirmRestore();
  assertRestored(before, await state());
});

test('Backup: text export and restore round trip', async () => {
  const before = await state();
  await tab('more');
  await page.click('[data-a="exp"]');
  const text = await page.inputValue('#bk');
  assert.deepEqual(JSON.parse(text), before);

  await eraseAll();

  await page.fill('#bk', text);
  await page.click('[data-a="imp"]');
  await confirmRestore();
  assertRestored(before, await state());

  // A bad backup must be refused and leave the data alone.
  await page.fill('#bk', 'not json');
  await page.click('[data-a="imp"]');
  assert.match(await appText(), /not a valid backup/);
  assertRestored(before, await state());
});

test('No script errors', () => {
  assert.deepEqual(errors, []);
});

async function eraseAll() {
  await page.click('[data-a="x_wipe"]');
  await page.click('[data-a="x_wipe"]'); // second press confirms
  assert.match(await appText(), /All entries are erased/);
  const s = await state();
  assert.deepEqual(s.d, {});
  assert.deepEqual(s.k, []);
}

// Newer versions ask "Replace your data?" before restoring; press yes if asked.
async function confirmRestore() {
  const yes = page.locator('[data-a="rs_ok"]');
  await page.waitForFunction(
    k => document.querySelector('[data-a="rs_ok"]') ||
      Object.keys(JSON.parse(localStorage.getItem(k) || '{}').d || {}).length > 0,
    KEY,
  );
  if (await yes.count()) await yes.click();
  assert.match(await appText(), /Restored/);
}

function assertRestored(before, after) {
  for (const k of ['d', 'k', 'c', 'fa', 's', 'l']) {
    assert.deepEqual(after[k], before[k], `restored data differs in "${k}"`);
  }
}
