import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { change, embed, entry, find, items, mount, obsidian, setup } from './harness.mjs';

const file = 'Views/Index.view';
const config = {
	version: 1,
	type: 'collection',
	query: 'TABLE title AS Label, category AS "Group", status AS Stage, description AS Summary, citations AS Citations FROM "Library"',
	fields: { title: 'Label', description: 'Summary', link: 'File', category: 'Group', status: 'Stage' },
	tabs: true,
	pageSize: 2,
	searchFields: 'Label, Summary',
};
const link = (name) => ({ type: 'file', path: 'Library/' + name + '.md', display: name + ' link' });
const result = (value) => ({ successful: true, value });
const table = result({
	type: 'table',
	headers: ['File', 'Label', 'Group', 'Stage', 'Summary', 'Citations'],
	values: [
		[link('A'), 'Alpha', 'Projects', 'Draft', 'Universal coding', 2],
		[link('B'), 'Beta', 'Papers', null, 'Learning', 10],
		[link('C'), 'Gamma', 'Papers', 'Published', null, 42],
	],
});
const list = { version: 1, type: 'collection', query: 'LIST FROM "Library"' };
const heat = { version: 1, type: 'heatmap', end: '2024-03-02', weeks: 3 };
const titles = (host) => items(host).map((item) => find(item, '.vk-title').textContent);

function dataview(env, response = table) {
	const calls = [];
	env.window.DataviewAPI = {
		async query(...args) {
			calls.push(args);
			return typeof response === 'function' ? response(calls.length) : response;
		},
	};
	return calls;
}

async function render(env, spec = config) {
	env.files.set(file, JSON.stringify(spec));
	const instance = embed(env, 'path: ' + file);
	await instance.ready;
	return instance;
}

test('only supported data sources, field mappings, presets, filters and calendar ranges are accepted', () => {
	const parse = (spec) => obsidian.parseView(JSON.stringify(spec));
	for (const preset of ['index', 'library', 'spotlight']) {
		assert.equal(parse({ ...config, preset }).preset, preset);
	}
	for (const invalid of [
		{ ...config, query: '' },
		{ ...config, fields: { title: 2 } },
		{ ...config, preset: 'unknown' },
		{ ...config, preset: ['index'] },
		{ ...config, pageSize: 101 },
		{ ...config, tabs: 'true' },
		{ ...config, filters: [{ field: 'Label', op: 'eval', value: '1' }] },
		{ ...config, filters: [{ field: 'Label', op: 'contains' }] },
		{ ...heat, query: config.query, weeks: 54 },
		{ ...heat, query: config.query, weeks: 0 },
		{ ...heat, end: '2025-02-29', items: [] },
		{ ...heat, query: '', items: [] },
		{ ...heat, items: [{ title: 'Missing date' }] },
		{ ...heat, items: [{ title: 'Invalid', date: '2024-02-30' }] },
	])
		assert.throws(() => parse(invalid), JSON.stringify(invalid));
});

test('missing Dataview, failed queries and invalid API results show a local error', async (t) => {
	const env = await setup(t);
	const missing = await render(env);
	assert.match(find(env.host, '.vk-error').textContent, /dataview/i);
	missing.close();
	for (const response of [
		{ successful: false, error: 'parse error' },
		() => {
			throw new Error('bad query');
		},
		null,
		result(null),
		result({ type: 'task', values: [] }),
		result({ type: 'table', headers: ['Title'], values: [42] }),
	]) {
		dataview(env, response);
		const view = await render(env);
		assert.ok(find(env.host, '.vk-error').textContent.trim());
		view.close();
	}
});

test('JavaScript and unsupported query types do not reach the query API', async (t) => {
	const env = await setup(t);
	const calls = dataview(env);
	for (const query of [
		'dataviewjs\ndv.list([])',
		'dv.pages()',
		'TASK FROM "Library"',
		'CALENDAR date',
		'LISTEN 1',
		'TABLE title\n```dataviewjs\nbad()',
	]) {
		const view = await render(env, { ...config, query });
		find(env.host, '.vk-error');
		view.close();
	}
	assert.equal(calls.length, 0);
});

test('TABLE maps links, aliases and nullable cells and reuses data across interactions and style changes', async (t) => {
	const env = await setup(t);
	const calls = dataview(env);
	const view = await render(env);
	const { host } = env;
	assert.deepEqual(titles(host), ['Alpha', 'Beta']);
	assert.match(items(host)[0].textContent, /Universal coding/);
	assert.doesNotMatch(host.textContent, /\[object Object\]|null|undefined/);
	find(items(host)[0], 'a.vk-title').click();
	assert.equal(env.opened[0][0], 'Library/A.md');
	find(host, '[aria-label="Next page"]').click();
	assert.deepEqual(titles(host), ['Gamma']);
	const tabs = [...host.querySelectorAll('.vk-tabs button')];
	assert.equal(tabs.length, 3);
	tabs.find((button) => button.textContent.includes('Papers')).click();
	assert.deepEqual(titles(host), ['Beta', 'Gamma']);
	change(find(host, 'select[aria-label="Sort"]'), 'title-desc');
	assert.deepEqual(titles(host), ['Gamma', 'Beta']);
	change(find(host, 'input[type="search"]'), 'learn', 'input');
	assert.deepEqual(titles(host), ['Beta']);
	find(host, 'button[aria-label="Cards"]').click();
	find(host, 'button[aria-label="编辑组件"]').click();
	change(find(document, '.vk-editor input[name="heading"]'), 'New heading', 'input');
	find(document, '.vk-editor .vk-save').click();
	await settle();
	assert.equal(find(host, '.vk-heading').textContent, 'New heading');
	assert.equal(calls[0][0], config.query);
	assert.equal(calls[0][1], file);
	assert.equal(calls.length, 1);
	find(host, 'button[aria-label="刷新组件"]').click();
	await settle();
	assert.equal(calls.length, 2);
	view.close();
});

test('search and sort prefer the mapped title when a raw title column also exists', async (t) => {
	const env = await setup(t);
	dataview(
		env,
		result({
			type: 'table',
			headers: ['title', 'Label'],
			values: [
				['A', 'Gamma'],
				['Z', 'Alpha'],
			],
		}),
	);
	const view = await render(env, { ...config, searchFields: 'title' });
	change(find(env.host, 'select[aria-label="Sort"]'), 'title-asc');
	assert.deepEqual(titles(env.host), ['Alpha', 'Gamma']);
	change(find(env.host, 'input[type="search"]'), 'Gamma', 'input');
	assert.deepEqual(titles(env.host), ['Gamma']);
	view.close();
});

test('LIST accepts Dataview file links, simple scalar values and list-pair widgets', async (t) => {
	const env = await setup(t);
	dataview(
		env,
		result({
			type: 'list',
			values: [link('A'), 'Scalar', { key: link('B'), value: 'Summary', $widget: 'list-pair' }],
		}),
	);
	const view = await render(env, list);
	assert.equal(items(env.host).length, 3);
	for (const expected of ['A link', 'Scalar', 'B link', 'Summary']) {
		assert.ok(env.host.textContent.includes(expected), expected);
	}
	find(items(env.host)[2], 'a.vk-title').click();
	assert.equal(env.opened[0][0], 'Library/B.md');
	view.close();
});

test('filters compare numerically, inspect missing fields and combine across TABLE columns', async (t) => {
	const env = await setup(t);
	dataview(env);
	const cases = [
		['Citations', 'eq', '2', ['Alpha']],
		['Group', 'neq', 'Projects', ['Beta', 'Gamma']],
		['Summary', 'contains', 'coding', ['Alpha']],
		['Citations', 'gt', '10', ['Gamma']],
		['Citations', 'gte', '10', ['Beta', 'Gamma']],
		['Citations', 'lt', '10', ['Alpha']],
		['Citations', 'lte', '10', ['Alpha', 'Beta']],
		['Stage', 'empty', undefined, ['Beta']],
		['Stage', 'notEmpty', undefined, ['Alpha', 'Gamma']],
	];
	for (const [field, op, value, expected] of cases) {
		const view = await render(env, { ...config, filters: [{ field, op, value }] });
		assert.deepEqual(titles(env.host), expected, op);
		view.close();
	}
	const filters = [
		{ field: 'Stage', op: 'notEmpty' },
		{ field: 'Citations', op: 'gte', value: '10' },
	];
	const view = await render(env, { ...config, filters });
	assert.deepEqual(titles(env.host), ['Gamma']);
	view.close();
});

test('native Bases applies presets and filters to unmapped properties before tab selection', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		entry('A', { 'note.stage': 'Draft', 'note.category': 'Papers' }),
		entry('B', { 'note.stage': 'Done', 'note.category': 'Papers' }),
		entry('C', { 'note.stage': 'Draft', 'note.category': 'Projects' }),
	];
	const { view, options } = mount(host, app, rows, {
		preset: 'index',
		order: ['file.name'],
		tabs: true,
		filters: { and: ['file.ext == "md"'] },
		extraFilters: JSON.stringify([{ field: 'note.stage', op: 'eq', value: 'Draft' }]),
	});
	const keys = options.flatMap((o) => (o.type === 'group' ? o.items : [o])).map((o) => o.key);
	for (const key of ['extraFilters', 'tabs', 'preset']) assert.ok(keys.includes(key));
	assert.ok(!keys.includes('filters'), 'Must not override native Bases filtering');
	assert.deepEqual(titles(host), ['A', 'C']);
	find(host, '.vk-list');
	const tab = [...host.querySelectorAll('.vk-tabs button')].find((b) => b.textContent.includes('Projects'));
	tab.click();
	assert.deepEqual(titles(host), ['C']);
	view.unload();
});

test('a disposed embed never renders a late query result', async (t) => {
	const env = await setup(t);
	const { promise, resolve } = Promise.withResolvers();
	const calls = dataview(env, promise);
	const view = await render(env);
	assert.equal(calls.length, 1);
	view.close();
	resolve(table);
	await settle();
	assert.equal(env.host.childElementCount, 0);
});

function checkCalendar(host) {
	const days = [...host.querySelectorAll('.vk-heatmap .vk-day')];
	assert.equal(days.length, 21);
	assert.equal(new Set(days.map((day) => day.dataset.date)).size, 21);
	const leap = find(host, '.vk-day[data-date="2024-02-29"]');
	const next = find(host, '.vk-day[data-date="2024-03-01"]');
	assert.match(leap.title, /\b4\b/);
	assert.equal(leap.dataset.level, '4');
	assert.match(next.title, /\b1\b/);
	assert.equal(next.dataset.level, '1');
	assert.equal(find(host, '.vk-day[data-date="2024-03-03"]').dataset.level, '0');
}

test('static heatmaps aggregate repeated dates, count implicit values and respect leap years', async (t) => {
	const env = await setup(t);
	const view = await render(env, {
		...heat,
		items: [
			{ title: 'Paper', date: '2024-02-29', value: 3 },
			{ title: 'Notes', date: '2024-02-29' },
			{ title: 'Reading', date: '2024-03-01' },
			{ title: 'Excluded', date: '2020-01-01', value: 9999 },
		],
	});
	checkCalendar(env.host);
	view.close();
});

test('Dataview heatmaps map dates and counts while ignoring invalid or missing dates', async (t) => {
	const env = await setup(t);
	dataview(
		env,
		result({
			type: 'table',
			headers: ['Published', 'Score'],
			values: [
				[{ toISODate: () => '2024-02-29' }, 4],
				['2024-03-01', 1],
				['2024-02-30', 40],
				[null, 100],
			],
		}),
	);
	const view = await render(env, {
		...heat,
		query: 'TABLE Published, Score',
		fields: { date: 'Published', value: 'Score' },
	});
	checkCalendar(env.host);
	view.close();
});

test('invalid native filter JSON shows a recoverable error and preserves the rest of the page', async (t) => {
	const { app, host } = await setup(t);
	const entries = [entry('Alpha')];
	const settings = { order: ['file.name'], extraFilters: '[wrong' };
	const { view, update } = mount(host, app, entries, settings);
	find(host, '.vk-error');
	settings.extraFilters = '[]';
	update(entries);
	assert.deepEqual(titles(host), ['Alpha']);
	assert.equal(host.querySelector('.vk-error'), null);
	view.unload();
});

test('a category removed by a Bases update falls back to all remaining results', async (t) => {
	const { app, host } = await setup(t);
	const entries = Array.from({ length: 30 }, (_, i) =>
		entry('Card ' + i, { 'note.category': 'Group ' + i }),
	);
	const { view, update } = mount(host, app, entries, { order: ['file.name'], tabs: true });
	change(find(host, 'select[aria-label="Category"]'), 'Group 13');
	assert.deepEqual(titles(host), ['Card 13']);
	update(entries.slice(0, 2));
	assert.deepEqual(titles(host), ['Card 0', 'Card 1']);
	assert.equal(find(host, '.vk-tabs button[aria-pressed="true"]').textContent, 'All');
	view.unload();
});

test('the editor runs DQL on demand and previews mapped fields and filters without querying again', async (t) => {
	const env = await setup(t);
	const calls = dataview(env);
	env.app.commands.get('create-view').callback();
	const editor = find(document, '.vk-editor');
	find(editor, '.vk-template[data-type="collection"]').click();
	change(find(editor, 'textarea[name="query"]'), config.query, 'input');
	change(find(editor, 'input[name="field-title"]'), 'Label', 'input');
	assert.equal(calls.length, 0);
	find(editor, '.vk-run-query').click();
	await settle();
	const preview = find(editor, '.vk-preview');
	assert.deepEqual(titles(preview), ['Alpha', 'Beta', 'Gamma']);
	change(find(editor, 'select[name="preset"]'), 'index');
	find(preview, '.vk-list');
	find(editor, '.vk-add-filter').click();
	change(find(editor, 'input[name="filterField"]'), 'Citations', 'input');
	change(find(editor, 'select[name="filterOp"]'), 'gte');
	change(find(editor, 'input[name="filterValue"]'), '10', 'input');
	await settle();
	assert.deepEqual(titles(preview), ['Beta', 'Gamma']);
	assert.equal(calls.length, 1);
	find(editor, 'button[aria-label="取消"]').click();
	assert.equal(env.files.size, 0);
});

test('a newer refresh wins when a slow query resolves last', async (t) => {
	const env = await setup(t);
	const { promise, resolve } = Promise.withResolvers();
	const calls = dataview(env, (attempt) => (attempt === 1 ? promise : table));
	const view = await render(env);
	find(env.host, 'button[aria-label="刷新组件"]').click();
	await settle();
	assert.equal(calls.length, 2);
	resolve(result({ type: 'table', headers: table.value.headers, values: [] }));
	await settle();
	assert.deepEqual(titles(env.host), ['Alpha', 'Beta']);
	view.close();
});

test('reusing a .view lists only on demand, preserves the original and inserts the copy by reference', async (t) => {
	const env = await setup(t);
	const { app, files } = env;
	files.set(file, JSON.stringify(config));
	files.set('Home.md', 'Ordinary note');
	const calls = dataview(env);
	app.commands.get('create-view').callback();
	const editor = find(document, '.vk-editor');
	assert.equal(app.vault.listings, 0);
	find(editor, 'button.vk-reuse').click();
	assert.equal(app.vault.listings, 1);
	assert.equal(document.querySelectorAll('.mock-suggestions button').length, 1);
	find(document, '.mock-suggestions button').click();
	await settle();
	change(find(editor, 'select[name="destination"]'), 'file');
	const copy = find(editor, 'input[name="path"]').value;
	assert.notEqual(copy, file);
	change(find(editor, 'input[name="heading"]'), 'Copied view', 'input');
	find(editor, 'button.vk-save').click();
	await settle();
	assert.equal(calls.length, 0);
	assert.equal(files.get(file), JSON.stringify(config));
	assert.equal(obsidian.parseView(files.get(copy)).query, config.query);
	assert.equal(obsidian.parseView(files.get(copy)).heading, 'Copied view');
	let inserted;
	app.commands.get('insert-view').editorCallback({
		replaceSelection: (text) => {
			inserted = text;
		},
	});
	change(find(document, 'input[type="search"]'), copy, 'input');
	find(document, '.mock-suggestions button').click();
	assert.equal(inserted, ['```viewkit', 'path: ' + copy, '```', ''].join('\n'));
	assert.equal(files.get('Home.md'), 'Ordinary note');
});
