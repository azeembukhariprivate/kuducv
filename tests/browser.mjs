// Uses the real app in a browser (Chromium through Playwright): the example in each look, saved as a real PDF, a CV
// typed in by hand with jobs moved about, sections hidden, added and removed, a photo, a CV that runs onto a second
// page, the plain-text copy, a copy for another job, a backup put back in another browser, and a phone. Fails on any
// error in the page.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('../screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const PORT = 8098, ADDRESS = `http://localhost:${PORT}/?test`;
const server = await serve(PORT);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
const watch = page => {
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
};
const step = async (name, fn) => {
  process.stdout.write(`- ${name} ... `);
  const t = Date.now();
  await fn();
  assert.deepEqual(errors, [], 'no errors in the page');
  console.log(`ok (${((Date.now() - t) / 1000).toFixed(1)} s)`);
};
const shot = async (page, name) => {
  await page.evaluate(() => document.getElementById('toast').classList.remove('show'));
  await page.waitForTimeout(250);
  await page.screenshot({ path: out + name + '.png' });
};
const text = (page, sel) => page.locator(sel).textContent();
/** The page printed to a real PDF: how many pages, and their size in points. */
async function printed(page) {
  await page.emulateMedia({ media: 'print' });
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
  await page.emulateMedia({ media: 'screen' });
  assert.ok(pdf.startsWith('%PDF-'));
  const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(pdf);
  return { pages: (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, width: Number(box[1]), height: Number(box[2]) };
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-IN', acceptDownloads: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await context.newPage();
  watch(page);
  const state = () => page.evaluate(() => kuducv.state());
  // The print window can't be shown here; note what the page was called when it was asked for.
  const catchPrint = () => page.evaluate(() => { window.print = () => { window.printedAs = document.title; }; });

  await step('the first screen offers a new CV or an example', async () => {
    await page.goto(ADDRESS);
    await page.waitForFunction(() => window.kuducv);
    assert.ok(await page.locator('#welcome').isVisible());
    assert.match(await text(page, '#cvs'), /Your CVs will be listed here/);
    await shot(page, '1-welcome');
  });

  await step('the example in each look, each printed on one A4 page', async () => {
    await page.click('#welcome [data-new="example"]');
    const s = await state();
    assert.equal(s.count, 1);
    assert.equal(s.current.look.paper, 'a4', 'A4 for India');
    const sheet = await text(page, '#sheet');
    for (const words of ['Asha Menon', 'Shop manager', 'Green Leaf Stores', 'Run a shop of 14 people', 'Bachelor of Commerce', 'Malayalam', 'linkedin.com/in/asha-menon-example'])
      assert.ok(sheet.includes(words), words);
    assert.equal(await page.locator('#sheet li').count(), 5, 'lines starting with - are points');
    assert.equal(await page.locator('#sheet a[href="https://linkedin.com/in/asha-menon-example"]').count(), 1, 'links work in the PDF');
    for (const [design, n] of [['classic', 2], ['modern', 3], ['simple', 4]]) {
      await page.click(`#designs [data-design="${design}"]`);
      assert.equal((await state()).current.look.design, design);
      assert.equal((await state()).pages, 1);
      assert.equal(await text(page, '#pages'), 'Fits on 1 page.');
      assert.equal(await page.locator('#sheet .side').count(), design === 'modern' ? 1 : 0);
      if (design === 'modern') assert.match(await text(page, '#sheet .side'), /Contact.*Skills.*Leading a team.*Languages.*Malayalamfirst language/);
      await shot(page, `${n}-${design}`);
      const pdf = await printed(page);
      assert.equal(pdf.pages, 1, `${design}: one page`);
      assert.ok(Math.abs(pdf.width - 595.3) < 2 && Math.abs(pdf.height - 841.9) < 2, `A4: ${pdf.width} × ${pdf.height}`);
    }
    await page.click('#designs [data-design="classic"]');
  });

  await step('saved as PDF: named after the person', async () => {
    await catchPrint();
    await page.click('#print');
    assert.equal(await page.evaluate(() => window.printedAs), 'Asha Menon CV');
    await page.waitForTimeout(1100);
    assert.equal(await page.title(), 'KUDUCV', 'the page name comes back afterwards');
    await page.emulateMedia({ media: 'print' });
    assert.ok(await page.locator('#editor').isHidden() && await page.locator('#list').isHidden() && await page.locator('#pages').isHidden());
    assert.ok(await page.locator('#sheet').isVisible());
    await page.emulateMedia({ media: 'screen' });
  });

  await step('colour, letters and text size', async () => {
    await page.locator('#colour').evaluate(i => { i.value = '#862e9c'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.selectOption('#font', 'serif');
    await page.locator('#size').evaluate(i => { i.value = '11'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    const look = (await state()).current.look;
    assert.deepEqual([look.colour, look.font, look.size], ['#862e9c', 'serif', 11]);
    assert.equal(await text(page, '#sizeShow'), '11 pt');
    assert.equal(await page.locator('#sheet h2').first().evaluate(h => getComputedStyle(h).color), 'rgb(134, 46, 156)');
    assert.match(await page.locator('#sheet').evaluate(s => getComputedStyle(s).fontFamily), /Georgia/);
    assert.equal(await page.locator('#sheet').evaluate(s => s.style.fontSize), '11pt');
  });

  await step('a CV typed in by hand: jobs moved about, sections hidden, added and removed', async () => {
    await page.click('#list [data-new="blank"]');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pName');
    await page.fill('#pName', 'Ravi Kumar');
    await page.fill('#pHeadline', 'Nurse');
    await page.fill('#pEmail', 'ravi@example.com');
    await page.fill('#pPhone', '+91 90000 11111');
    await page.fill('#pLinks', 'linkedin.com/in/ravi-example\njavascript:alert(1)');
    await page.fill('#label', 'For hospital jobs');
    const work = page.locator('.section[data-type="experience"]');
    await work.locator('.entry input').nth(0).fill('Staff nurse');
    await work.locator('.entry input').nth(1).fill('City Hospital');
    await work.locator('.entry input').nth(3).fill('2020 – now');
    await work.locator('.entry textarea').fill('Cared for patients on a busy ward.\n- Night shifts\n- Training new nurses');
    await work.getByRole('button', { name: 'Add a job' }).click();
    assert.equal(await page.evaluate(() => document.activeElement.closest('.entry') !== null), true, 'the new job is ready to type in');
    await page.keyboard.type('Student nurse');
    await work.locator('.entry').nth(1).getByRole('button', { name: 'Move up' }).click();
    let cv = (await state()).current;
    assert.deepEqual(cv.sections[1].entries.map(e => e.what), ['Student nurse', 'Staff nurse']);
    const whats = await page.locator('#sheet .what').allTextContents();
    assert.deepEqual(whats, ['Student nurse', 'Staff nurse'], 'the page follows the order');
    assert.deepEqual(await page.locator('#sheet li').allTextContents(), ['Night shifts', 'Training new nurses']);

    await page.locator('.section[data-type="skills"] textarea').fill('Patient care, First aid; Teamwork');
    assert.match(await text(page, '#sheet section[data-type="skills"]'), /Patient care · First aid · Teamwork/);
    // An empty section isn't on the page; removing it asks nothing.
    assert.equal(await page.locator('#sheet section[data-type="languages"]').count(), 0);
    await page.locator('.section[data-type="languages"]').getByRole('button', { name: 'Remove this section' }).click();
    assert.ok(!(await state()).current.sections.some(s => s.type === 'languages'));
    // Hiding keeps what's written but leaves it off the page.
    await page.locator('.section[data-type="skills"]').getByRole('button', { name: /Leave this section off/ }).click();
    assert.equal(await page.locator('#sheet section[data-type="skills"]').count(), 0);
    assert.equal(await page.locator('.section[data-type="skills"] textarea').inputValue(), 'Patient care, First aid; Teamwork');
    await page.locator('.section[data-type="skills"]').getByRole('button', { name: 'Show this section on the page' }).click();
    assert.equal(await page.locator('#sheet section[data-type="skills"]').count(), 1);
    // A section of your own, with its own heading, moved to the top.
    await page.selectOption('#addWhich', 'list');
    await page.click('#addSection');
    await page.keyboard.type('Licences');
    await page.locator('.section').last().locator('textarea').fill('Nursing council registration\nDriving licence');
    const n = (await state()).current.sections.length;
    for (let i = 0; i < n - 1; i++) await page.locator('.section[data-type="list"]').getByRole('button', { name: 'Move this section up' }).click();
    assert.equal(await page.locator('#sheet h2').first().textContent(), 'Licences');
    assert.equal(await page.locator('.section').first().getByRole('button', { name: 'Move this section up' }).isDisabled(), true);
    // Taking out a section with words in it asks first.
    await page.locator('.section[data-type="summary"]').locator('textarea').fill('Caring and calm.');
    await page.locator('.section[data-type="summary"]').getByRole('button', { name: 'Remove this section' }).click();
    assert.ok(await page.locator('#askBox').isVisible());
    await page.click('#askNo');
    assert.ok((await state()).current.sections.some(s => s.type === 'summary'));

    const sheet = await text(page, '#sheet');
    assert.ok(sheet.includes('javascript:alert(1)'), 'a line that isn\'t a web address is shown as words');
    assert.equal(await page.locator('#sheet a[href^="javascript"]').count(), 0, '…and never made a link');
    assert.equal(await page.locator('#sheet a[href="https://linkedin.com/in/ravi-example"]').count(), 1);
    assert.equal(await page.locator('#sheet a[href="mailto:ravi@example.com"]').count(), 1);
    await page.waitForTimeout(400);
    assert.match(await text(page, '.cv.current'), /Ravi KumarFor hospital jobs/);
    await shot(page, '5-typed');
  });

  await step('a photo, shown and left off', async () => {
    const picture = await page.evaluate(async () => {
      const c = new OffscreenCanvas(300, 400), g = c.getContext('2d');
      g.fillStyle = '#a5d8ff'; g.fillRect(0, 0, 300, 400);
      g.fillStyle = '#e8b48a'; g.beginPath(); g.arc(150, 170, 80, 0, 7); g.fill();
      g.fillStyle = '#1c7ed6'; g.fillRect(40, 280, 220, 120);
      const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg' })).arrayBuffer());
      let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s);
    });
    await page.setInputFiles('#photoFile', { name: 'me.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(picture, 'base64') });
    await page.waitForFunction(() => !document.getElementById('photoShow').hidden);
    assert.match((await state()).current.person.photo, /^data:image\/jpeg;base64,/);
    const size = await page.locator('#sheet img.photo').evaluate(i => [i.naturalWidth, i.naturalHeight]);
    assert.deepEqual(size, [300, 300], 'a square from the middle');
    await page.click('#designs [data-design="simple"]');
    await shot(page, '6-photo');
    await page.uncheck('#photoOn');
    assert.equal(await page.locator('#sheet img.photo').count(), 0);
    await page.check('#photoOn');
    assert.equal(await page.locator('#sheet img.photo').count(), 1);
  });

  await step('a long CV runs onto a second page, as the PDF does', async () => {
    await page.evaluate(() => {
      const { shelf } = kuducv, cv = kuducv.state().current;
      const work = cv.sections.find(s => s.type === 'experience');
      const more = Array.from({ length: 6 }, (_, i) => ({ id: 'x' + i, what: `Nurse ${i + 1}`, where: 'Hospital', place: 'Kochi', when: `${2010 + i} – ${2011 + i}`,
        text: '- Looked after the patients on the ward, day and night\n- Kept the notes and the medicines in order\n- Helped the doctors on their rounds\n- Showed new staff how the ward works' }));
      shelf.change(cv.id, { sections: cv.sections.map(s => s === work ? { ...s, entries: [...s.entries, ...more] } : s) });
    });
    await page.click('.cv.current');
    for (const design of ['simple', 'classic', 'modern']) {
      await page.click(`#designs [data-design="${design}"]`);
      const s = await state();
      assert.equal(s.pages, 2, `${design}: about 2 pages`);
      assert.equal(await text(page, '#pages'), 'About 2 pages.');
      assert.equal(await page.locator('#sheet .guide').count(), 1);
      const pdf = await printed(page);
      assert.equal(pdf.pages, 2, `${design}: the PDF has 2 pages too`);
    }
    await page.locator('#preview').evaluate(p => { p.scrollTop = 600; });
    await shot(page, '7-two-pages');
    await page.locator('#preview').evaluate(p => { p.scrollTop = 0; });
  });

  await step('the plain-text copy: saved and copied', async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveText')]);
    assert.equal(download.suggestedFilename(), 'Ravi Kumar CV.txt');
    const saved = readFileSync(await download.path(), 'utf8');
    assert.equal(saved, (await state()).text);
    assert.match(saved, /^RAVI KUMAR\nNurse\nravi@example\.com \| \+91 90000 11111\n/);
    assert.match(saved, /\nWORK\nStudent nurse\n\nStaff nurse, City Hospital \| 2020 – now\nCared for patients on a busy ward\.\n- Night shifts\n/);
    await page.click('#copyText');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), saved);
    assert.match(await text(page, '#toast'), /Copied/);
  });

  await step('a copy for another job, kept after reloading', async () => {
    await page.click('#duplicate');
    let s = await state();
    assert.equal(s.count, 3);
    assert.equal(s.current.label, 'For hospital jobs (copy)');
    await page.fill('#label', 'For clinic jobs');
    await page.fill('#pHeadline', 'Clinic nurse');
    await page.reload();
    await page.waitForFunction(() => window.kuducv);
    s = await state();
    assert.equal(s.count, 3);
    assert.equal(s.current.person.headline, 'Clinic nurse', 'the last one changed opens first');
    assert.deepEqual(await page.locator('.cv b').allTextContents(), ['Ravi Kumar', 'Ravi Kumar', 'Asha Menon']);
    assert.match(await text(page, '.cv:nth-child(2)'), /For hospital jobs/);
    const all = await page.evaluate(() => kuducv.shelf.cvs.map(c => c.person.headline));
    assert.deepEqual(all.sort(), ['Clinic nurse', 'Nurse', 'Shop manager']);
  });

  await step('a backup put back in another browser', async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#backup')]);
    assert.match(download.suggestedFilename(), /^KUDUCV backup \d{4}-\d\d-\d\d\.json$/);
    const file = await download.path();
    const other = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-IN' });
    const p = await other.newPage();
    watch(p);
    await p.goto(ADDRESS);
    await p.waitForFunction(() => window.kuducv);
    await p.setInputFiles('#restore', { name: 'not.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"KUDUBILL","bills":[]}') });
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('isn\'t a KUDUCV backup'));
    await p.setInputFiles('#restore', file);
    await p.waitForFunction(() => kuducv.state().count === 3);
    assert.match(await p.locator('#toast').textContent(), /3 CVs put back/);
    assert.equal(await p.locator('.cv').count(), 3);
    await other.close();
  });

  await step('deleting asks first', async () => {
    await page.click('#remove');
    assert.match(await text(page, '#askTitle'), /Delete Ravi Kumar's CV\?/);
    await page.click('#askNo');
    assert.equal((await state()).count, 3);
    await page.click('#remove');
    await page.click('#askYes');
    assert.equal((await state()).count, 2);
  });

  await step('dark screens keep the page white', async () => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.click('.cv >> nth=0');
    assert.equal(await page.locator('#sheet').evaluate(s => getComputedStyle(s).backgroundColor), 'rgb(255, 255, 255)');
    await shot(page, '8-dark');
    await page.emulateMedia({ colorScheme: 'light' });
  });

  await step('on a phone: the list, editing and the page each on their own, on Letter paper', async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US' });
    const p = await phone.newPage();
    watch(p);
    await p.goto(ADDRESS);
    await p.waitForFunction(() => window.kuducv);
    assert.ok(await p.locator('#list').isVisible());
    assert.ok(await p.locator('#editor').isHidden());
    await p.click('#list [data-new="example"]');
    assert.equal(await p.evaluate(() => kuducv.state().view), 'edit');
    assert.equal(await p.evaluate(() => kuducv.state().current.look.paper), 'letter', 'Letter in the US');
    assert.ok(await p.locator('#editor').isVisible() && await p.locator('#preview').isHidden());
    const wide = await p.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(wide <= 390, `nothing wider than the screen (${wide})`);
    await p.screenshot({ path: out + '9-phone-edit.png' });
    await p.click('#tabs [data-view="page"]');
    await p.waitForTimeout(200);
    assert.ok(await p.locator('#preview').isVisible());
    assert.match(await p.locator('#sheet').textContent(), /Asha Menon/);
    const pdf = await printed(p);
    assert.ok(Math.abs(pdf.width - 612) < 2 && Math.abs(pdf.height - 792) < 2, `Letter: ${pdf.width} × ${pdf.height}`);
    assert.equal(pdf.pages, 1);
    await p.screenshot({ path: out + '10-phone-page.png' });
    await phone.close();
  });

  await step('About keeps the credit', async () => {
    await page.click('#about');
    assert.match(await text(page, '#aboutBox'), /Made by Azeem, with Claude and ♥/);
    await page.click('#aboutBox [data-close]');
  });
  console.log('All done.');
} finally {
  await browser.close();
  server.close();
}
