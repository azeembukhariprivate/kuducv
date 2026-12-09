// KUDUCV's screens: the list of CVs, the CV being written, and the page as it will be saved. Everything is kept in
// this browser; nothing is sent anywhere. Saving as PDF goes through the browser's own print window, which handles
// every language's letters.
import {
  DESIGNS, FONTS, SECTIONS, sectionInfo, textBlocks, listItems, linkFor, linkShown, fileTitle, pagesFor, moved, shownSections,
  cvText, blankSection, blankEntry, Shelf
} from './model.js';

export const VERSION = '1.0.0';
const TEST = new URLSearchParams(location.search).has('test');
const $ = id => document.getElementById(id);
const LOCALE = navigator.language || 'en-US';
let store = null;
try { store = window.localStorage; } catch { store = null; }
const shelf = new Shelf(store, LOCALE);
let currentId = shelf.sorted[0]?.id || null;
const cur = () => shelf.find(currentId);

function toast(text) {
  const t = $('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 3200);
}
function ask(title, text, yes) {
  return new Promise(resolve => {
    const box = $('askBox');
    $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes;
    const done = answer => { box.close(); $('askYes').onclick = $('askNo').onclick = null; resolve(answer); };
    $('askYes').onclick = () => done(true);
    $('askNo').onclick = () => done(false);
    box.oncancel = e => { e.preventDefault(); done(false); };
    box.showModal();
  });
}
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/** A small element with words in it (never HTML), for building the page and the form. */
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
function button(text, title, onClick) {
  const b = el('button', '', text); b.type = 'button';
  if (title) { b.title = title; b.setAttribute('aria-label', title); }
  b.addEventListener('click', onClick);
  return b;
}
const saved = ok => { if (!ok && !saved.warned) { saved.warned = true; toast('This browser isn\'t keeping your CVs. Make a backup, or allow this site to keep data.'); } };
const keep = fields => saved(shelf.change(currentId, fields));
let listTimer = 0;
const later = () => { clearTimeout(listTimer); listTimer = setTimeout(showList, 300); };

// ---- The list ----------------------------------------------------------------------------------------------------

function showList() {
  const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
  $('cvs').replaceChildren(...shelf.sorted.map(cv => {
    const row = el('button', 'cv' + (cv.id === currentId ? ' current' : ''));
    row.type = 'button'; row.dataset.id = cv.id;
    row.append(el('b', '', cv.person.name.trim() || 'New CV'), el('span', '', [cv.label || cv.person.headline, day.format(cv.changed)].filter(Boolean).join(' · ')));
    row.addEventListener('click', () => { currentId = cv.id; showAll(); setView('edit'); });
    return row;
  }));
  if (!shelf.cvs.length) $('cvs').append(el('p', '', 'Your CVs will be listed here.'));
}
for (const b of document.querySelectorAll('[data-new]')) b.addEventListener('click', () => {
  const cv = b.dataset.new === 'example' ? shelf.example() : shelf.create();
  saved(shelf.save());
  currentId = cv.id; showAll(); setView('edit');
  if (b.dataset.new !== 'example') $('pName').focus();
});

// ---- The CV being written ----------------------------------------------------------------------------------------

const PERSON = { pName: 'name', pHeadline: 'headline', pEmail: 'email', pPhone: 'phone', pPlace: 'place', pLinks: 'links' };

function showForm() {
  const cv = cur();
  $('welcome').hidden = !!cv; $('form').hidden = !cv;
  if (!cv) return;
  showLook();
  $('label').value = cv.label;
  for (const [id, key] of Object.entries(PERSON)) $(id).value = cv.person[key];
  showPhoto();
  drawSections();
}

function showLook() {
  const look = cur().look;
  $('designs').replaceChildren(...Object.entries(DESIGNS).map(([key, d]) => {
    const b = button(d.word, '', () => { keep({ look: { ...cur().look, design: key } }); showLook(); drawSheet(); });
    b.setAttribute('aria-pressed', String(look.design === key)); b.dataset.design = key;
    return b;
  }));
  if (!$('font').options.length) $('font').replaceChildren(...Object.entries(FONTS).map(([k, w]) => new Option(w, k)));
  $('font').value = look.font; $('colour').value = look.colour; $('paper').value = look.paper;
  $('size').value = look.size; $('sizeShow').textContent = `${look.size} pt`;
}
for (const id of ['font', 'paper']) $(id).addEventListener('change', () => { keep({ look: { ...cur().look, [id]: $(id).value } }); drawSheet(); });
$('colour').addEventListener('input', () => { keep({ look: { ...cur().look, colour: $('colour').value } }); drawSheet(); });
$('size').addEventListener('input', () => { keep({ look: { ...cur().look, size: Number($('size').value) } }); $('sizeShow').textContent = `${cur().look.size} pt`; drawSheet(); });
$('label').addEventListener('input', () => { keep({ label: $('label').value }); later(); });
for (const [id, key] of Object.entries(PERSON)) $(id).addEventListener('input', () => { keep({ person: { ...cur().person, [key]: $(id).value } }); drawSheet(); later(); });

function showPhoto() {
  const cv = cur(), has = !!cv.person.photo;
  $('photoShow').hidden = !has; $('photoRemove').hidden = !has; $('photoOnBox').hidden = !has;
  if (has) $('photoShow').src = cv.person.photo; else $('photoShow').removeAttribute('src');
  $('photoOn').checked = cv.look.photo;
}
$('photoFile').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    // A square from the middle of the picture, small enough to keep: the page shows it at about 3 cm.
    const bm = await createImageBitmap(file);
    const side = Math.min(bm.width, bm.height), size = Math.min(360, side);
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    g.drawImage(bm, (bm.width - side) / 2, (bm.height - side) / 2, side, side, 0, 0, size, size); bm.close?.();
    keep({ person: { ...cur().person, photo: c.toDataURL('image/jpeg', 0.88) }, look: { ...cur().look, photo: true } });
    showPhoto(); drawSheet();
  } catch { toast('That picture can\'t be read. Try a JPEG or PNG.'); }
});
$('photoOn').addEventListener('change', () => { keep({ look: { ...cur().look, photo: $('photoOn').checked } }); drawSheet(); });
$('photoRemove').addEventListener('click', () => { keep({ person: { ...cur().person, photo: '' } }); showPhoto(); drawSheet(); });

/** Changes one section (and redraws the form only when its shape changed, so typing keeps its place). */
function editSection(id, change, redraw = false) {
  keep({ sections: cur().sections.map(s => s.id === id ? change({ ...s }) : s) });
  if (redraw) drawSections();
  drawSheet();
}
const editEntry = (sid, eid, change, redraw) => editSection(sid, s => ({ ...s, entries: s.entries.map(e => e.id === eid ? change({ ...e }) : e) }), redraw);

function textBox(value, label, hint, onInput, rows = 3) {
  const t = el('textarea'); t.value = value; t.rows = rows; t.setAttribute('aria-label', label);
  if (hint) t.placeholder = hint;
  t.addEventListener('input', () => onInput(t.value));
  return t;
}
function field(text, value, max, onInput, placeholder) {
  const l = el('label', 'field', text), i = el('input');
  i.type = 'text'; i.value = value; i.maxLength = max; if (placeholder) i.placeholder = placeholder;
  i.addEventListener('input', () => onInput(i.value));
  l.append(i);
  return l;
}

function drawSections() {
  const cv = cur(), all = cv.sections;
  $('sections').replaceChildren(...all.map((s, i) => {
    const info = sectionInfo(s);
    const card = el('div', 'section' + (s.hidden ? ' hidden' : '')); card.dataset.id = s.id; card.dataset.type = s.type;
    const title = el('input'); title.type = 'text'; title.value = s.title; title.placeholder = info.title; title.maxLength = 100;
    title.setAttribute('aria-label', 'Section heading');
    title.addEventListener('input', () => editSection(s.id, x => ({ ...x, title: title.value })));
    const bar = el('div', 'bar');
    bar.append(title,
      button('↑', 'Move this section up', () => { keep({ sections: moved(cur().sections, i, -1) }); drawSections(); drawSheet(); }),
      button('↓', 'Move this section down', () => { keep({ sections: moved(cur().sections, i, 1) }); drawSections(); drawSheet(); }),
      button(s.hidden ? 'Show' : 'Hide', s.hidden ? 'Show this section on the page' : 'Leave this section off the page for now', () => editSection(s.id, x => ({ ...x, hidden: !x.hidden }), true)),
      button('✕', 'Remove this section', async () => {
        const now = cur().sections.find(x => x.id === s.id) || s; // as it is now, with what was typed since
        const words = now.title.trim() || info.title;
        if ((now.text.trim() || now.entries.some(e => e.what.trim() || e.where.trim() || e.text.trim())) && !await ask(`Remove "${words}"?`, 'What you wrote in it will be gone.', 'Remove')) return;
        keep({ sections: cur().sections.filter(x => x.id !== s.id) }); drawSections(); drawSheet();
      }));
    bar.children[1].disabled = i === 0; bar.children[2].disabled = i === all.length - 1;
    card.append(bar);
    if (s.kind === 'text') card.append(textBox(s.text, info.title, 'A few lines. A line starting with - becomes a point.', v => editSection(s.id, x => ({ ...x, text: v })), 4));
    else if (s.kind === 'list') card.append(textBox(s.text, info.title, s.type === 'languages' ? 'One a line, such as\nEnglish: fluent' : 'One a line', v => editSection(s.id, x => ({ ...x, text: v })), 4));
    else {
      s.entries.forEach((e, j) => {
        const box = el('div', 'entry'); box.dataset.id = e.id;
        const ebar = el('div', 'bar');
        ebar.append(
          button('↑', 'Move up', () => editSection(s.id, x => ({ ...x, entries: moved(x.entries, j, -1) }), true)),
          button('↓', 'Move down', () => editSection(s.id, x => ({ ...x, entries: moved(x.entries, j, 1) }), true)),
          button('✕', 'Remove this one', () => editSection(s.id, x => ({ ...x, entries: x.entries.filter(y => y.id !== e.id) }), true)));
        ebar.children[0].disabled = j === 0; ebar.children[1].disabled = j === s.entries.length - 1;
        const grid = el('div', 'grid');
        grid.append(
          field(info.what, e.what, 200, v => editEntry(s.id, e.id, y => ({ ...y, what: v }))),
          field(info.where, e.where, 200, v => editEntry(s.id, e.id, y => ({ ...y, where: v }))),
          field('Town', e.place, 200, v => editEntry(s.id, e.id, y => ({ ...y, place: v }))),
          field('When', e.when, 100, v => editEntry(s.id, e.id, y => ({ ...y, when: v })), '2021 – now'));
        box.append(ebar, grid, textBox(e.text, 'What you did', 'What you did there. A line starting with - becomes a point.', v => editEntry(s.id, e.id, y => ({ ...y, text: v }))));
        card.append(box);
      });
      card.append(el('div', 'row'));
      card.lastChild.append(button(`Add ${s.type === 'experience' ? 'a job' : s.type === 'education' ? 'a course' : 'another'}`, '', () => {
        const fresh = blankEntry();
        editSection(s.id, x => ({ ...x, entries: [...x.entries, fresh] }), true);
        $('sections').querySelector(`.entry[data-id="${fresh.id}"] input`)?.focus();
      }));
    }
    return card;
  }));
}

$('addWhich').replaceChildren(...Object.entries(SECTIONS).map(([k, s]) => new Option(
  k === 'text' ? 'Your own: a few lines' : k === 'entries' ? 'Your own: a list of things done' : k === 'list' ? 'Your own: one thing a line' : s.title, k)));
$('addWhich').value = 'projects';
$('addSection').addEventListener('click', () => {
  const s = blankSection($('addWhich').value);
  if (['text', 'entries', 'list'].includes(s.type)) s.title = '';
  keep({ sections: [...cur().sections, s] }); drawSections(); drawSheet();
  const card = $('sections').lastElementChild;
  card.scrollIntoView({ block: 'center' });
  card.querySelector(s.title ? 'textarea, .entry input' : 'input').focus();
});

$('duplicate').addEventListener('click', () => { const c = shelf.copy(currentId); currentId = c.id; showAll(); toast('This is a copy. Change it for the next job.'); });
$('remove').addEventListener('click', async () => {
  const cv = cur();
  if (!await ask(`Delete ${cv.person.name.trim() ? cv.person.name.trim() + '\'s CV' : 'this CV'}?`, 'It will be removed from this browser.', 'Delete')) return;
  shelf.remove(cv.id); currentId = shelf.sorted[0]?.id || null; showAll(); setView('list');
  toast('Deleted.');
});
$('saveText').addEventListener('click', () => download(new Blob([cvText(cur())], { type: 'text/plain;charset=utf-8' }), fileTitle(cur()) + '.txt'));
$('copyText').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(cvText(cur())); toast('Copied. Paste it into the job site.'); }
  catch { toast('This browser won\'t copy from here. Use Save as text instead.'); }
});

// ---- The page --------------------------------------------------------------------------------------------------

function drawSheet() {
  const cv = cur(), sheet = $('sheet');
  if (!cv) { sheet.replaceChildren(); $('pages').textContent = ''; return; }
  const { look, person: p } = cv;
  $('pageSize').textContent = `@page { size: ${look.paper === 'letter' ? 'letter' : 'A4'}; margin: 12mm 0; }`;
  sheet.className = [look.design, look.font, look.paper === 'letter' ? 'letter' : ''].join(' ');
  sheet.style.setProperty('--c', look.colour);
  sheet.style.fontSize = look.size + 'pt';
  const modern = look.design === 'modern';

  const photo = () => { if (!p.photo || !look.photo) return null; const img = el('img', 'photo'); img.src = p.photo; img.alt = ''; return img; };
  const contact = el('p', 'contact');
  const bit = (text, href) => {
    if (!text.trim()) return;
    if (href) { const a = el('a', '', text.trim()); a.href = href; const s = el('span'); s.append(a); contact.append(s); }
    else contact.append(el('span', '', text.trim()));
  };
  bit(p.email, linkFor(p.email.trim())); bit(p.phone, /[0-9]/.test(p.phone) ? 'tel:' + p.phone.replace(/[^0-9+]/g, '') : null); bit(p.place);
  for (const line of p.links.split(/\r?\n/)) { const href = linkFor(line); bit(href ? linkShown(line) : line, href); }

  const who = el('div', 'who');
  const names = el('div');
  names.append(el('h1', '', p.name.trim() || 'Your name'));
  if (p.headline.trim()) names.append(el('p', 'headline', p.headline.trim()));
  if (!modern && contact.children.length) names.append(contact);
  const pic = modern ? null : photo();
  if (look.design === 'classic') { if (pic) who.append(pic); who.append(names); }
  else { who.append(names); if (pic) who.append(pic); }

  const blocks = text => textBlocks(text).map(b => {
    if (b.kind === 'para') return el('p', '', b.text);
    const ul = el('ul'); ul.append(...b.items.map(i => el('li', '', i))); return ul;
  });
  const section = s => {
    const box = el('section'); box.dataset.type = s.type;
    box.append(el('h2', '', s.title.trim() || sectionInfo(s).title));
    const body = el('div');
    if (s.kind === 'text') body.append(...blocks(s.text));
    else if (s.kind === 'list') {
      const items = listItems(s.text), line = el('div', 'inline');
      items.forEach((it, i) => {
        const one = el('span');
        one.append(el('span', '', it.name));
        if (it.level) one.append(el('span', 'level', modern ? it.level : ` (${it.level})`));
        if (!modern && i < items.length - 1) one.append(' · ');
        line.append(one);
      });
      body.append(line);
    } else for (const e of s.entries) {
      if (![e.what, e.where, e.place, e.when, e.text].some(x => x.trim())) continue;
      const item = el('div', 'item');
      if (e.what.trim() || e.when.trim()) { const l = el('div', 'line'); l.append(el('span', 'what', e.what.trim()), el('span', 'when', e.when.trim())); item.append(l); }
      if (e.where.trim() || e.place.trim()) { const l = el('div', 'line'); l.append(el('span', 'where', e.where.trim()), el('span', 'place', e.place.trim())); item.append(l); }
      item.append(...blocks(e.text));
      body.append(item);
    }
    box.append(body);
    return box;
  };

  const shown = shownSections(cv);
  if (modern) {
    const side = el('div', 'side'), main = el('div', 'main');
    const pic2 = photo(); if (pic2) side.append(pic2);
    if (contact.children.length) { const s = el('section'); s.append(el('h2', '', 'Contact'), contact); side.append(s); }
    main.append(who);
    for (const s of shown) (s.kind === 'list' ? side : main).append(section(s));
    const cols = el('div', 'cols'); cols.append(side, main);
    sheet.replaceChildren(cols);
  } else sheet.replaceChildren(who, ...shown.map(section));
  if (!shown.length && !p.name.trim()) sheet.append(el('p', 'contact', 'Fill in the form, and your CV takes shape here.'));
  showPages();
  fitSheet();
}

/** About how many pages the CV fills, with a red line in the picture where each new page starts. */
function showPages() {
  const sheet = $('sheet');
  for (const g of sheet.querySelectorAll('.guide')) g.remove();
  const mm = sheet.offsetWidth / (sheet.classList.contains('letter') ? 215.9 : 210);
  if (!mm) return;
  const inner = (sheet.classList.contains('letter') ? 279.4 : 297) * mm - 24 * mm;
  // The words' own height: from the top margin to the bottom of the last thing on the page (in either column).
  let used = 0;
  const columns = sheet.classList.contains('modern') ? [...sheet.querySelectorAll('.side, .main')] : [sheet];
  for (const col of columns) {
    const end = col.lastElementChild;
    if (end) used = Math.max(used, end.offsetTop + end.offsetHeight - 12 * mm);
  }
  const pages = pagesFor(used, inner);
  for (let k = 1; k < pages; k++) {
    const g = el('div', 'guide'); g.style.top = (12 * mm + k * inner) + 'px';
    g.append(el('span', '', `Page ${k + 1} starts about here`));
    sheet.append(g);
  }
  $('pages').textContent = pages === 1 ? 'Fits on 1 page.' : `About ${pages} pages.`;
  $('pages').dataset.pages = pages;
}

/** The page is drawn at its real size and made smaller to fit the space beside the form. */
function fitSheet() {
  const box = $('preview'), scaler = $('scaler'), sheet = $('sheet');
  if (!box.offsetWidth) return;
  const k = Math.min(1, (box.clientWidth - 40) / sheet.offsetWidth);
  scaler.style.transform = `scale(${k})`;
  scaler.style.height = sheet.offsetHeight * k + 'px';
}
addEventListener('resize', fitSheet);

$('print').addEventListener('click', () => {
  const was = document.title;
  document.title = fileTitle(cur()); // the name the browser suggests for the PDF
  addEventListener('afterprint', () => { document.title = was; }, { once: true });
  window.print();
  setTimeout(() => { document.title = was; }, 1000);
});

// ---- Backup ------------------------------------------------------------------------------------------------------

const today = () => new Date().toISOString().slice(0, 10);
$('backup').addEventListener('click', () => {
  if (!shelf.cvs.length) { toast('There are no CVs to back up yet.'); return; }
  download(new Blob([shelf.backup()], { type: 'application/json' }), `KUDUCV backup ${today()}.json`);
  toast('Backup saved in your downloads.');
});
$('restore').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const n = shelf.restore(await file.text());
    saved(shelf.save());
    currentId = shelf.sorted[0]?.id || null; showAll(); setView('list');
    toast(`${n === 1 ? '1 CV' : n + ' CVs'} put back.`);
  } catch (err) { toast(err.message); }
});

// ---- Small screens -----------------------------------------------------------------------------------------------

function setView(view) {
  document.body.dataset.view = view;
  for (const b of document.querySelectorAll('#tabs [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  if (view === 'page') requestAnimationFrame(() => { showPages(); fitSheet(); });
}
for (const b of document.querySelectorAll('#tabs [data-view]')) b.addEventListener('click', () => setView(b.dataset.view));

for (const d of document.querySelectorAll('dialog [data-close]')) d.addEventListener('click', () => d.closest('dialog').close());
$('help').addEventListener('click', () => $('helpBox').showModal());
$('about').addEventListener('click', () => { $('version').textContent = VERSION; $('aboutBox').showModal(); });

function showAll() { showList(); showForm(); drawSheet(); }
showAll();
setView(cur() ? 'edit' : 'list');
if (!store) toast('This browser won\'t keep your CVs after the page closes. Make a backup before you leave.');
if ('serviceWorker' in navigator && !TEST && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

if (TEST) window.kuducv = {
  shelf,
  state: () => ({ current: cur() || null, count: shelf.cvs.length, view: document.body.dataset.view, pages: Number($('pages').dataset.pages || 0), text: cur() ? cvText(cur()) : '' })
};
