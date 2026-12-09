// KUDUCV's plain data, tested without a browser: a CV (you, its sections and their entries), the looks it can take,
// reading what people type into paragraphs, points and lists, a plain-text copy, and everything kept in the browser
// with a backup file.

/** The looks a CV can take. One-column looks are read best by job sites that read CVs by computer. */
export const DESIGNS = Object.freeze({
  classic: { word: 'Classic', columns: 1 },
  modern: { word: 'Modern', columns: 2 },
  simple: { word: 'Simple', columns: 1 }
});
export const FONTS = Object.freeze({ sans: 'Plain letters', serif: 'Letters with tails' });
export const SMALLEST = 8.5, BIGGEST = 12, USUAL_SIZE = 10;

/** The sections people usually add, with what their boxes are called. `kind`: text (a paragraph), entries (jobs,
 *  courses…) or list (skills, languages…, one a line). */
export const SECTIONS = Object.freeze({
  summary: { kind: 'text', title: 'About me' },
  experience: { kind: 'entries', title: 'Work', what: 'Job title', where: 'Company or organisation' },
  education: { kind: 'entries', title: 'Education', what: 'Course or degree', where: 'School, college or university' },
  skills: { kind: 'list', title: 'Skills' },
  languages: { kind: 'list', title: 'Languages' },
  projects: { kind: 'entries', title: 'Projects', what: 'Project', where: 'For whom, or a link' },
  certificates: { kind: 'entries', title: 'Certificates', what: 'Certificate', where: 'Given by' },
  volunteering: { kind: 'entries', title: 'Volunteering', what: 'What you did', where: 'Organisation' },
  awards: { kind: 'entries', title: 'Awards', what: 'Award', where: 'Given by' },
  interests: { kind: 'list', title: 'Interests' },
  references: { kind: 'text', title: 'References' },
  text: { kind: 'text', title: 'More about me' },
  entries: { kind: 'entries', title: 'More', what: 'Title', where: 'Where' },
  list: { kind: 'list', title: 'More' }
});
export const sectionInfo = s => SECTIONS[s?.type] || SECTIONS[s?.kind] || SECTIONS.text;

export function newId(start = 'c') { return start + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
export const paperFor = locale => /[-_](US|CA)\b/i.test(locale || '') ? 'letter' : 'a4';

/** What someone typed, as paragraphs and lists of points: a line starting with -, • or * is a point. */
export function textBlocks(text) {
  const blocks = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    const point = /^[-•*–·]\s*(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (!line) { if (last) last.closed = true; continue; }
    if (point) {
      if (!point[1]) continue;
      if (last?.kind === 'points') last.items.push(point[1]);
      else blocks.push({ kind: 'points', items: [point[1]] });
    } else if (last?.kind === 'para' && !last.closed) last.text += '\n' + line;
    else blocks.push({ kind: 'para', text: line });
  }
  return blocks.map(b => b.kind === 'points' ? { kind: 'points', items: b.items } : { kind: 'para', text: b.text });
}

/** A list section's lines (or commas, on one line): "English: fluent" gives a name and a level. */
export function listItems(text) {
  const lines = String(text ?? '').split(/\r?\n/).map(l => l.replace(/^[-•*–·]\s*/, '').trim()).filter(Boolean);
  const parts = lines.length === 1 && !/[:–]/.test(lines[0]) ? lines[0].split(/\s*[,;]\s*/) : lines;
  return parts.filter(Boolean).map(p => {
    const m = /^(.+?)\s*(?::|\s–\s|\s-\s)\s*(.+)$/.exec(p);
    return m ? { name: m[1].trim(), level: m[2].trim() } : { name: p.trim(), level: '' };
  }).filter(x => x.name);
}

/** The web address a link line points to, or null: only web pages and email, never anything that could run. */
export function linkFor(text) {
  const s = String(text ?? '').trim();
  if (!s || /\s/.test(s)) return null;
  if (/^mailto:[^@\s]+@[^@\s]+$/i.test(s)) return s;
  if (/^[^@\s/:]+@[^@\s/]+\.[a-z]{2,}$/i.test(s)) return 'mailto:' + s;
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s); } catch { return null; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!/\.[a-z]{2,}$/i.test(url.hostname) && url.hostname !== 'localhost') return null;
  return url.href;
}
/** How a link is shown on the page: without "https://" and "www.", and without a lone / at the end. */
export const linkShown = text => String(text ?? '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

export function safeName(name) {
  return String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 100) || 'CV';
}
/** "Asha Menon CV": the name the browser suggests when saving as PDF. */
export const fileTitle = cv => safeName(`${cv?.person?.name?.trim() || 'My'} CV`);

/** About how many pages a CV of this height fills (pages without their top and bottom margins). */
export function pagesFor(height, pageHeight) {
  if (!(pageHeight > 0) || !(height > 0)) return 1;
  return Math.max(1, Math.ceil(height / pageHeight - 0.02));
}

/** Moves an item in a list by `step` places, returning a new list (the same one when it can't move). */
export function moved(list, index, step) {
  const to = index + step;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [x] = copy.splice(index, 1);
  copy.splice(to, 0, x);
  return copy;
}

const str = (v, max = 4000) => typeof v === 'string' ? v.slice(0, max) : '';
const colour = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
const picture = v => typeof v === 'string' && /^data:image\/(png|jpeg);base64,[a-z0-9+/=]+$/i.test(v) && v.length < 700000 ? v : '';

export const blankEntry = () => ({ id: newId('e'), what: '', where: '', place: '', when: '', text: '' });
export function blankSection(type) {
  const info = SECTIONS[type] || SECTIONS.text;
  return { id: newId('s'), type: SECTIONS[type] ? type : 'text', kind: info.kind, title: info.title, hidden: false, text: '', entries: info.kind === 'entries' ? [blankEntry()] : [] };
}
export const USUAL_LOOK = Object.freeze({ design: 'classic', colour: '#1c7ed6', font: 'sans', size: USUAL_SIZE, paper: 'a4', photo: true });

/** A new CV with the sections most people need. */
export function blankCv(locale) {
  return cleanCv({
    id: newId(), label: '', person: {}, look: { ...USUAL_LOOK, paper: paperFor(locale) },
    sections: ['summary', 'experience', 'education', 'skills', 'languages'].map(blankSection), changed: Date.now()
  }, locale);
}

/** A section read back, every field checked. */
export function cleanSection(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = SECTIONS[raw.type] ? raw.type : SECTIONS[raw.kind] ? raw.kind : null;
  if (!type) return null;
  const kind = SECTIONS[type].kind;
  return {
    id: str(raw.id, 60) || newId('s'), type, kind, title: str(raw.title, 100), hidden: raw.hidden === true, text: str(raw.text, 10000),
    entries: kind !== 'entries' ? [] : (Array.isArray(raw.entries) ? raw.entries : []).slice(0, 100).filter(e => e && typeof e === 'object').map(e => ({
      id: str(e.id, 60) || newId('e'), what: str(e.what, 200), where: str(e.where, 200), place: str(e.place, 200), when: str(e.when, 100), text: str(e.text, 6000)
    }))
  };
}

/** A CV read back (from the browser or a backup file), every field checked. */
export function cleanCv(raw, locale) {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw.person && typeof raw.person === 'object' ? raw.person : {};
  const l = raw.look && typeof raw.look === 'object' ? raw.look : {};
  const size = Number(l.size);
  return {
    id: str(raw.id, 60) || newId(), label: str(raw.label, 100),
    person: {
      name: str(p.name, 200), headline: str(p.headline, 200), email: str(p.email, 200), phone: str(p.phone, 100), place: str(p.place, 200),
      links: str(p.links, 2000), photo: picture(p.photo)
    },
    look: {
      design: DESIGNS[l.design] ? l.design : USUAL_LOOK.design, colour: colour(l.colour) || USUAL_LOOK.colour,
      font: FONTS[l.font] ? l.font : USUAL_LOOK.font,
      size: Number.isFinite(size) ? Math.min(BIGGEST, Math.max(SMALLEST, Math.round(size * 2) / 2)) : USUAL_SIZE,
      paper: l.paper === 'letter' || l.paper === 'a4' ? l.paper : paperFor(locale), photo: l.photo !== false
    },
    sections: (Array.isArray(raw.sections) ? raw.sections : []).slice(0, 40).map(cleanSection).filter(Boolean),
    changed: Number(raw.changed) || 0
  };
}

/** Whether a section has anything in it to show. */
export function hasContent(s) {
  if (s.kind === 'entries') return s.entries.some(e => [e.what, e.where, e.place, e.when, e.text].some(x => x.trim()));
  return !!s.text.trim();
}
/** The sections shown on the page, in order: not hidden, not empty. */
export const shownSections = cv => cv.sections.filter(s => !s.hidden && hasContent(s));

/** The CV as plain text, for pasting into job sites' boxes. */
export function cvText(cv) {
  const p = cv.person, out = [];
  if (p.name.trim()) out.push(p.name.trim().toUpperCase());
  if (p.headline.trim()) out.push(p.headline.trim());
  const contact = [p.email, p.phone, p.place].map(x => x.trim()).filter(Boolean);
  const links = p.links.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (contact.length) out.push(contact.join(' | '));
  if (links.length) out.push(links.join(' | '));
  const blocks = text => textBlocks(text).map(b => b.kind === 'para' ? b.text : b.items.map(i => '- ' + i).join('\n')).join('\n');
  for (const s of shownSections(cv)) {
    out.push('', (s.title.trim() || sectionInfo(s).title).toUpperCase());
    if (s.kind === 'text') out.push(blocks(s.text));
    else if (s.kind === 'list') out.push(listItems(s.text).map(i => i.level ? `${i.name}: ${i.level}` : i.name).join(', '));
    else s.entries.forEach((e, i) => {
      if (i) out.push('');
      const head = [e.what.trim(), e.where.trim()].filter(Boolean).join(', ');
      const side = [e.place.trim(), e.when.trim()].filter(Boolean).join(', ');
      if (head || side) out.push([head, side].filter(Boolean).join(' | '));
      if (e.text.trim()) out.push(blocks(e.text));
    });
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** A made-up CV to try the looks with. */
export function exampleCv(locale) {
  const s = (type, fields) => ({ ...blankSection(type), ...fields });
  const e = fields => ({ ...blankEntry(), ...fields });
  return cleanCv({
    id: newId(), label: 'Example', changed: Date.now(),
    person: {
      name: 'Asha Menon', headline: 'Shop manager', email: 'asha.menon@example.com', phone: '+91 98470 12345', place: 'Kochi, Kerala',
      links: 'linkedin.com/in/asha-menon-example'
    },
    look: { ...USUAL_LOOK, paper: paperFor(locale) },
    sections: [
      s('summary', { text: 'Shop manager with eight years in busy stores. I look after people, stock and money, and I like making a shop run smoothly for customers and the team alike.' }),
      s('experience', { entries: [
        e({ what: 'Shop manager', where: 'Green Leaf Stores', place: 'Kochi', when: '2021 – now', text: '- Run a shop of 14 people, open seven days a week\n- Brought waste down by a third with weekly stock checks\n- Train every new starter in the first month' }),
        e({ what: 'Assistant manager', where: 'Green Leaf Stores', place: 'Thrissur', when: '2018 – 2021', text: '- Planned the weekly rota and the orders\n- Looked after the shop on the manager\'s days off' }),
        e({ what: 'Sales assistant', where: 'City Books', place: 'Thrissur', when: '2016 – 2018', text: 'Served customers, set up displays and handled the till.' })
      ] }),
      s('education', { entries: [
        e({ what: 'Bachelor of Commerce', where: 'St. Thomas College', place: 'Thrissur', when: '2013 – 2016' })
      ] }),
      s('skills', { text: 'Leading a team\nStock and orders\nCustomer service\nRotas\nSpreadsheets\nCash handling' }),
      s('languages', { text: 'Malayalam: first language\nEnglish: fluent\nHindi: good' })
    ]
  }, locale);
}

/** Every CV kept in this browser (localStorage). */
export class Shelf {
  constructor(storage, locale = 'en-US', key = 'kuducv-v1') {
    this.storage = storage; this.key = key; this.locale = locale;
    let raw = null;
    try { raw = JSON.parse(storage?.getItem(key) || 'null'); } catch { raw = null; }
    this.load(raw);
  }
  load(raw) {
    this.cvs = (Array.isArray(raw?.cvs) ? raw.cvs : []).slice(0, 500).map(c => cleanCv(c, this.locale)).filter(Boolean);
  }
  get data() { return { version: 1, cvs: this.cvs }; }
  /** False when the browser wouldn't keep it (full, or storage turned off). */
  save() {
    if (!this.storage) return false;
    try { this.storage.setItem(this.key, JSON.stringify(this.data)); return true; } catch { return false; }
  }
  stamp() { return Math.max(Date.now(), ...this.cvs.map(c => c.changed + 1)); }
  /** Newest first. */
  get sorted() { return [...this.cvs].sort((a, b) => b.changed - a.changed); }
  find(id) { return this.cvs.find(c => c.id === id); }
  add(cv) { cv.changed = this.stamp(); this.cvs.push(cv); this.save(); return cv; }
  create() { return this.add(blankCv(this.locale)); }
  example() { return this.add(exampleCv(this.locale)); }
  /** A copy to change for another job; every section and entry gets its own id. */
  copy(id) {
    const from = this.find(id);
    if (!from) return null;
    const cv = cleanCv(JSON.parse(JSON.stringify(from)), this.locale);
    cv.id = newId();
    cv.label = from.label ? `${from.label} (copy)`.slice(0, 100) : 'Copy';
    cv.sections = cv.sections.map(s => ({ ...s, id: newId('s'), entries: s.entries.map(e => ({ ...e, id: newId('e') })) }));
    return this.add(cv);
  }
  /** Changes a CV; the fields are put through the same checks as anything read back. */
  change(id, fields) {
    const at = this.cvs.findIndex(c => c.id === id);
    if (at < 0) return false;
    const cv = cleanCv({ ...this.cvs[at], ...fields }, this.locale);
    cv.changed = this.stamp();
    this.cvs[at] = cv;
    return this.save();
  }
  remove(id) { this.cvs = this.cvs.filter(c => c.id !== id); this.save(); }
  /** The backup file's words. */
  backup() { return JSON.stringify({ app: 'KUDUCV', ...this.data }, null, 1); }
  /** Puts back a backup file, keeping the CVs already here (a CV with the same id is replaced); throws with plain words when it isn't one. */
  restore(text) {
    let raw;
    try { raw = JSON.parse(text); } catch { throw new Error('That file isn\'t a KUDUCV backup.'); }
    if (!raw || raw.app !== 'KUDUCV' || !Array.isArray(raw.cvs)) throw new Error('That file isn\'t a KUDUCV backup.');
    const incoming = raw.cvs.slice(0, 500).map(c => cleanCv(c, this.locale)).filter(Boolean);
    const ids = new Set(incoming.map(c => c.id));
    this.cvs = [...this.cvs.filter(c => !ids.has(c.id)), ...incoming];
    this.save();
    return incoming.length;
  }
}
