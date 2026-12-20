import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { change, entry, find, items, mount, NullValue, obsidian, setup } from './harness.mjs';

const { collectionOptions, fromBase, selectPage } = obsidian;
const settings = {
	followProperties: false,
	heading: 'Library',
	titleField: 'formula.Title',
	descriptionField: 'note.summary',
	statusField: 'note.stage',
	iconField: 'note.symbol',
	colorField: 'note.tint',
	coverField: 'note.image',
	searchFields: 'formula.Title, note.tags',
	actions: 'PDF=note.pdf,Slides=note.slides',
	layout: 'gallery',
	pageSize: 2,
	showCover: true,
	showControls: true,
};
const rows = () => [
	entry('A', {
		'formula.Title': 'Gamma',
		'note.summary': 'Confidential',
		'note.stage': 'Draft',
		'note.symbol': 'book-open',
		'note.tint': '#136aba',
		'note.image': '[[Art/a.png]]',
		'note.pdf': 'https://example.org/a.pdf',
		'note.slides': '[[Talks/Gamma]]',
	}),
	entry('B', { 'formula.Title': 'Alpha', 'note.tags': ['论文', 'Prediction'] }),
	entry('C', { 'formula.Title': 'Beta', 'note.image': '[[Art/c.png]]' }),
];

test('invalid native configuration falls back to safe values', () => {
	const defaults = collectionOptions({});
	assert.equal(defaults.pageSize, 12);
	const options = collectionOptions({ layout: 'other', columns: 100, pageSize: 90000 });
	assert.equal(options.layout, defaults.layout);
	assert.equal(options.columns, 6);
	assert.equal(options.pageSize, 100);
	assert.equal(collectionOptions({ columns: -2 }).columns, 1);
	assert.equal(collectionOptions({ pageSize: -1 }).pageSize, 1);
	assert.equal(collectionOptions({ pageSize: NaN }).pageSize, 12);
	assert.deepEqual(collectionOptions({ actions: 'missing-link,=no-label' }).actions, []);
	assert.deepEqual(collectionOptions({ searchFields: '  ' }).searchFields, defaults.searchFields);
});

test('mapping keeps formula fields and uses file names for missing or invalid titles', () => {
	const options = collectionOptions(settings);
	const first = fromBase(rows()[0], options);
	assert.equal(first.title, 'Gamma');
	assert.equal(first.description, 'Confidential');
	assert.equal(first.status, 'Draft');
	for (const value of [null, NullValue.value, new Error('unknown formula')]) {
		const record = fromBase(entry('Fallback', { 'formula.Title': value }), options);
		assert.equal(record.title, 'Fallback');
	}
});

test('local sorting, selected-field search, page clamping and stable source order', () => {
	const options = collectionOptions(settings);
	const data = rows().map((row) => fromBase(row, options));
	function select(patch) {
		return selectPage(data, { query: '', sort: 'default', page: 1, pageSize: 2, ...patch }, options);
	}
	const titles = (patch) => select(patch).items.map((row) => row.title);
	assert.deepEqual(titles({ sort: 'title-asc' }), ['Alpha', 'Beta']);
	assert.deepEqual(titles({ sort: 'title-desc' }), ['Gamma', 'Beta']);
	assert.deepEqual(titles({ query: '论文' }), ['Alpha']);
	assert.deepEqual(titles({ query: 'pReDicT' }), ['Alpha']);
	assert.deepEqual(titles({ query: 'alpha    prediction' }), ['Alpha']);
	assert.deepEqual(titles({ query: 'confidential' }), []);
	assert.deepEqual(titles({}), ['Gamma', 'Alpha']);
	const end = select({ page: 500 });
	assert.deepEqual([end.page, end.total, end.pages], [2, 3, 2]);
	assert.equal(end.items[0].title, 'Beta');
	const empty = select({ query: 'missing', page: 10 });
	assert.deepEqual([empty.page, empty.total, empty.pages], [1, 0, 1]);
});

test('natural order sorts numbers in titles and preserves ties and missing statuses', () => {
	const options = collectionOptions({});
	const data = ['T10', 'T2', 'T7'].map((name, index) =>
		fromBase(entry(name, { 'note.status': index ? 'Draft' : null }), options),
	);
	function titles(sort) {
		return selectPage(data, { query: '', sort, page: 1, pageSize: 10 }, options).items.map(
			(row) => row.title,
		);
	}
	assert.deepEqual(titles('title-asc'), ['T2', 'T7', 'T10']);
	assert.deepEqual(titles('status-asc'), ['T2', 'T7', 'T10']);
	assert.deepEqual(titles('default'), ['T10', 'T2', 'T7']);
});

test('disabled Bases leaves normal notes alone and does not abort plugin load', async (t) => {
	const { host, plugin } = await setup(t, { bases: false });
	assert.equal(host.childElementCount, 0);
	plugin.unload();
	await plugin.load();
	assert.equal(host.childElementCount, 0);
});

test('native options, document actions and lazy local covers render on the current page', async (t) => {
	const { host, app, resources, opened } = await setup(t);
	const { view, options } = mount(host, app, rows(), settings);
	const controls = options.flatMap((o) => (o.type === 'group' ? o.items : [o]));
	for (const key of Object.keys(settings))
		assert.ok(
			controls.some((o) => o.key === key),
			key,
		);
	assert.equal(items(host).length, 2);
	const first = items(host)[0];
	for (const text of ['Gamma', 'Confidential', 'Draft', 'PDF', 'Slides']) {
		assert.ok(first.textContent.includes(text), text);
	}
	const glyph = find(first, 'svg[data-icon$="book-open"]');
	assert.equal(glyph.parentElement.style.getPropertyValue('--vk-ink'), '#136aba');
	const pdf = find(first, 'a[href="https://example.org/a.pdf"]');
	assert.ok(pdf.relList.contains('noopener'));
	const img = find(first, 'img');
	// jsdom does not reflect HTMLImageElement.loading as an attribute yet.
	assert.equal(img.loading ?? img.getAttribute('loading'), 'lazy');
	assert.deepEqual(resources, ['Art/a.png']);
	const title = [...first.querySelectorAll('a')].find((el) => el.textContent.includes('Gamma'));
	assert.ok(title);
	title.click();
	assert.equal(opened.length, 1);
	assert.match(opened[0][0], /^Library\/A(?:\.md)?$/);
	const slides = [...first.querySelectorAll('a')].find((el) => el.textContent === 'Slides');
	slides.dispatchEvent(new MouseEvent('click', { ctrlKey: true, cancelable: true }));
	assert.deepEqual(opened[1], ['Talks/Gamma', 'Library/A.md', true]);
	view.unload();
});

test('untrusted text and URLs cannot create executable nodes or load a PDF as a cover', async (t) => {
	const { host, app, resources } = await setup(t);
	const row = entry('Unsafe', {
		'formula.Title': '<script>danger()</script>',
		'note.summary': '<img src=x onerror=danger()>',
		'note.pdf': 'javascript:danger()',
		'note.slides': 'data:text/html,danger',
		'note.image': 'https://example.org/paper.pdf',
	});
	const { view } = mount(host, app, [row], settings);
	assert.match(items(host)[0].textContent, /<script>/);
	assert.equal(host.querySelector('script,img,object,iframe,[onerror],[onclick]'), null);
	assert.equal(host.querySelector('a[href^="javascript:"], a[href^="data:"]'), null);
	assert.deepEqual(resources, []);
	view.unload();
});

test('page changes, search, sorting and layout switches reuse the current result set', async (t) => {
	const { host, app } = await setup(t);
	const data = rows();
	const { view, update } = mount(host, app, data, settings);
	const reads = () => data.reduce((count, row) => count + row.reads.length, 0);
	const before = reads();
	find(host, '[aria-label="Next page"]').click();
	assert.equal(items(host).length, 1);
	assert.match(items(host)[0].textContent, /Beta/);
	find(host, '[aria-label="Previous page"]').click();
	change(find(host, 'select[aria-label="Sort"]'), 'title-asc');
	assert.match(items(host)[0].textContent, /Alpha/);
	for (const label of ['Cards', 'List', 'Gallery']) {
		const button = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === label);
		assert.ok(button, label);
		button.click();
		assert.equal(button.getAttribute('aria-pressed'), 'true');
		find(host, '.vk-' + label.toLowerCase());
		assert.equal(items(host).length, 2);
	}
	find(host, 'input[type="checkbox"]').click();
	assert.equal(host.querySelector('img'), null);
	change(find(host, 'select[aria-label="Page size"]'), '4');
	assert.equal(items(host).length, 3);
	change(find(host, 'input[type="search"]'), 'Beta', 'input');
	assert.equal(items(host).length, 1);
	assert.match(items(host)[0].textContent, /Beta/);
	assert.equal(reads(), before);
	update([]);
	assert.equal(items(host).length, 0);
	view.unload();
});

test('hiding the toolbar clears inaccessible search and sort state', async (t) => {
	const { host, app } = await setup(t);
	const config = { ...settings };
	const { view, update } = mount(host, app, rows(), config);
	change(find(host, 'select[aria-label="Sort"]'), 'title-asc');
	change(find(host, 'input[type="search"]'), 'Beta', 'input');
	assert.equal(items(host).length, 1);
	Object.assign(config, { showControls: false, showCover: false, density: 'compact', columns: 2 });
	update(rows());
	assert.equal(host.querySelector('input, select, img'), null);
	assert.equal(items(host).length, 2);
	assert.match(items(host)[0].textContent, /Gamma/);
	assert.equal(find(host, '.viewkit').dataset.density, 'compact');
	assert.equal(find(host, '.viewkit').style.getPropertyValue('--vk-cols'), '2');
	view.unload();
});

test('a large input creates DOM only for one page', async (t) => {
	const { host, app } = await setup(t);
	const entries = Array.from({ length: 2500 }, (_, i) => entry('Note ' + i));
	const { view } = mount(host, app, entries, { ...settings, pageSize: 4 });
	assert.equal(items(host).length, 4);
	assert.ok(host.querySelectorAll('button').length < 30, 'pagination controls must be bounded');
	view.unload();
});

test('mount, update and unload leave no orphan containers across both theme classes', async (t) => {
	const { host, app } = await setup(t);
	for (let i = 0; i < 20; i++) {
		document.body.className = i % 2 ? 'theme-dark' : 'theme-light';
		const { view, update } = mount(host, app, rows(), settings);
		update(rows());
		assert.equal(host.querySelectorAll('.viewkit').length, 1);
		assert.equal(items(host).length, 2);
		view.unload();
		assert.equal(host.childElementCount, 0);
	}
});

test('styles include responsive grid rules and Obsidian theme variables', () => {
	const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
	assert.match(css, /grid-template-columns\s*:/);
	assert.match(css, /@container|@media|auto-fit|auto-fill/);
	assert.match(css, /var\(--(?:background|text)-/);
});
