import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  textBlocks, listItems, linkFor, linkShown, fileTitle, safeName, pagesFor, moved, cleanCv, cleanSection, blankCv, blankSection,
  exampleCv, cvText, shownSections, hasContent, paperFor, Shelf, SECTIONS, SMALLEST, BIGGEST
} from '../src/model.js';

class Memory { constructor() { this.m = new Map(); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } }

test('lines starting with -, • or * become points; other lines paragraphs', () => {
  assert.deepEqual(textBlocks('Ran the shop.\nOpen every day.\n\n- Team of 14\n• Less waste\n* Training\nAfter the points.'), [
    { kind: 'para', text: 'Ran the shop.\nOpen every day.' },
    { kind: 'points', items: ['Team of 14', 'Less waste', 'Training'] },
    { kind: 'para', text: 'After the points.' }
  ]);
  assert.deepEqual(textBlocks('One.\n\nTwo.'), [{ kind: 'para', text: 'One.' }, { kind: 'para', text: 'Two.' }]);
  assert.deepEqual(textBlocks('-\n  - spaced  \n'), [{ kind: 'points', items: ['spaced'] }]);
  assert.deepEqual(textBlocks(''), []);
  assert.deepEqual(textBlocks(undefined), []);
});

test('list lines give names and levels; one line with commas is split', () => {
  assert.deepEqual(listItems('English: fluent\nHindi – good\n- French\n\n'), [
    { name: 'English', level: 'fluent' }, { name: 'Hindi', level: 'good' }, { name: 'French', level: '' }
  ]);
  assert.deepEqual(listItems('Excel, Word; Teamwork'), [{ name: 'Excel', level: '' }, { name: 'Word', level: '' }, { name: 'Teamwork', level: '' }]);
  assert.deepEqual(listItems('Customer service'), [{ name: 'Customer service', level: '' }]);
  assert.deepEqual(listItems('Self-starter'), [{ name: 'Self-starter', level: '' }], 'a hyphen inside a word is not a level');
  assert.deepEqual(listItems(''), []);
});

test('links point only to web pages and email', () => {
  assert.equal(linkFor('linkedin.com/in/asha'), 'https://linkedin.com/in/asha');
  assert.equal(linkFor('https://github.com/asha'), 'https://github.com/asha');
  assert.equal(linkFor('http://example.org'), 'http://example.org/');
  assert.equal(linkFor('asha@example.com'), 'mailto:asha@example.com');
  assert.equal(linkFor('javascript:alert(1)'), null);
  assert.equal(linkFor('data:text/html,hi'), null);
  assert.equal(linkFor('file:///c:/x'), null);
  assert.equal(linkFor('my portfolio'), null);
  assert.equal(linkFor('notadomain'), null);
  assert.equal(linkFor(''), null);
  assert.equal(linkShown('https://www.example.com/'), 'example.com');
  assert.equal(linkShown('github.com/asha'), 'github.com/asha');
});

test('names for the PDF', () => {
  assert.equal(fileTitle({ person: { name: 'Asha Menon' } }), 'Asha Menon CV');
  assert.equal(fileTitle({ person: { name: '  ' } }), 'My CV');
  assert.equal(fileTitle({ person: { name: 'A/B: "C"' } }), 'A B C CV');
  assert.equal(safeName('...'), 'CV');
});

test('pages, moving and paper', () => {
  assert.equal(pagesFor(900, 1032), 1);
  assert.equal(pagesFor(1032, 1032), 1);
  assert.equal(pagesFor(1040, 1032), 1, 'a few pixels over still fits');
  assert.equal(pagesFor(1100, 1032), 2);
  assert.equal(pagesFor(0, 1032), 1);
  assert.deepEqual(moved([1, 2, 3], 0, 1), [2, 1, 3]);
  assert.deepEqual(moved([1, 2, 3], 2, -2), [3, 1, 2]);
  const list = [1, 2, 3];
  assert.equal(moved(list, 2, 1), list);
  assert.equal(moved(list, 0, -1), list);
  assert.equal(paperFor('en-US'), 'letter');
  assert.equal(paperFor('fr-CA'), 'letter');
  assert.equal(paperFor('en-IN'), 'a4');
  assert.equal(paperFor(''), 'a4');
});

test('a new CV has the usual sections, empty', () => {
  const cv = blankCv('en-GB');
  assert.deepEqual(cv.sections.map(s => s.type), ['summary', 'experience', 'education', 'skills', 'languages']);
  assert.equal(cv.look.paper, 'a4');
  assert.equal(blankCv('en-US').look.paper, 'letter');
  assert.equal(shownSections(cv).length, 0);
  assert.equal(cvText(cv), '\n');
  for (const [type, info] of Object.entries(SECTIONS)) {
    const s = blankSection(type);
    assert.equal(s.kind, info.kind);
    assert.equal(s.entries.length, info.kind === 'entries' ? 1 : 0);
    assert.equal(hasContent(s), false);
  }
});

test('everything read back is checked', () => {
  assert.equal(cleanCv(null), null);
  assert.equal(cleanCv('x'), null);
  const cv = cleanCv({
    person: { name: 'X'.repeat(500), photo: 'javascript:alert(1)', links: 5 },
    look: { design: 'fancy', colour: 'red', font: 'comic', size: 40, paper: 'a3', photo: 'no' },
    sections: [{ type: 'experience', entries: [null, { what: 7, text: 'ok' }] }, { type: 'nothing' }, 'x', { kind: 'list', text: 'A' }]
  }, 'en-US');
  assert.equal(cv.person.name.length, 200);
  assert.equal(cv.person.photo, '');
  assert.equal(cv.person.links, '');
  assert.deepEqual(cv.look, { design: 'classic', colour: '#1c7ed6', font: 'sans', size: BIGGEST, paper: 'letter', photo: true });
  assert.equal(cleanCv({ look: { size: 1 } }).look.size, SMALLEST);
  assert.equal(cleanCv({ look: { size: 10.3 } }).look.size, 10.5);
  assert.equal(cv.sections.length, 2);
  assert.deepEqual(cv.sections[0].entries.map(e => [e.what, e.text]), [['', 'ok']]);
  assert.equal(cv.sections[1].type, 'list');
  assert.equal(cleanSection({ type: 'skills', entries: [{ what: 'x' }] }).entries.length, 0, 'only entries sections keep entries');
  const photo = 'data:image/jpeg;base64,AAAA';
  assert.equal(cleanCv({ person: { photo } }).person.photo, photo);
  assert.equal(cleanCv({ person: { photo: 'data:image/svg+xml;base64,AAAA' } }).person.photo, '', 'no drawings that could run');
});

test('the plain-text copy', () => {
  const text = cvText(exampleCv('en-IN'));
  assert.match(text, /^ASHA MENON\nShop manager\nasha\.menon@example\.com \| \+91 98470 12345 \| Kochi, Kerala\nlinkedin\.com\/in\/asha-menon-example\n\nABOUT ME\n/);
  assert.match(text, /\nWORK\nShop manager, Green Leaf Stores \| Kochi, 2021 – now\n- Run a shop of 14 people/);
  assert.match(text, /\nSKILLS\nLeading a team, Stock and orders, /);
  assert.match(text, /\nLANGUAGES\nMalayalam: first language, English: fluent, Hindi: good\n$/);
  const cv = exampleCv('en-IN');
  cv.sections[0].hidden = true;
  cv.sections[1].title = 'Jobs';
  assert.doesNotMatch(cvText(cv), /ABOUT ME/);
  assert.match(cvText(cv), /\nJOBS\n/);
});

test('the shelf keeps CVs, copies them and backs them up', () => {
  const mem = new Memory();
  const shelf = new Shelf(mem, 'en-IN');
  const a = shelf.example(), b = shelf.create();
  assert.deepEqual(shelf.sorted.map(c => c.id), [b.id, a.id], 'newest first');
  assert.equal(shelf.change(a.id, { label: 'For Big Bazaar', look: { ...a.look, design: 'modern', colour: '#AA0000' } }), true);
  assert.equal(shelf.find(a.id).look.colour, '#aa0000', 'changes are checked too');
  assert.equal(shelf.sorted[0].id, a.id);
  const c = shelf.copy(a.id);
  assert.notEqual(c.id, a.id);
  assert.equal(c.label, 'For Big Bazaar (copy)');
  assert.equal(c.sections.length, a.sections.length);
  assert.ok(c.sections.every((s, i) => s.id !== shelf.find(a.id).sections[i].id));
  c.sections[1].entries[0].what = 'changed';
  assert.equal(shelf.find(a.id).sections[1].entries[0].what, 'Shop manager', 'the copy is its own');

  const again = new Shelf(mem, 'en-IN');
  assert.equal(again.cvs.length, 3);
  assert.equal(again.find(a.id).label, 'For Big Bazaar');

  const file = again.backup();
  again.remove(b.id);
  assert.equal(again.cvs.length, 2);
  const other = new Shelf(new Memory(), 'en-IN');
  const mine = other.create();
  assert.equal(other.restore(file), 3);
  assert.equal(other.cvs.length, 4, 'CVs already there are kept');
  assert.ok(other.find(mine.id));
  assert.equal(other.restore(file), 3);
  assert.equal(other.cvs.length, 4, 'the same backup twice adds nothing');
  assert.throws(() => other.restore('{"app":"KUDUBILL","cvs":[]}'), /isn't a KUDUCV backup/);
  assert.throws(() => other.restore('not json'), /isn't a KUDUCV backup/);
});

test('a browser that keeps nothing still works', () => {
  const shelf = new Shelf(null);
  const cv = shelf.create();
  assert.equal(shelf.save(), false);
  assert.equal(shelf.change(cv.id, { label: 'x' }), false);
  assert.equal(shelf.find(cv.id).label, 'x');
  const broken = new Shelf({ getItem: () => '{oops', setItem() { throw new Error('full'); } });
  assert.equal(broken.cvs.length, 0);
  assert.equal(broken.save(), false);
});
