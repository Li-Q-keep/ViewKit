import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { change, embed, find, obsidian, setup } from './harness.mjs';

const path = 'Views/Overview.view';
const query = 'TABLE WITHOUT ID pages AS total FROM "Library"';
const metric = (aggregate, field = 'total', text = query) => ({
	title: aggregate,
	metric: { query: text, aggregate, field },
});
const config = (items) => JSON.stringify({ version: 1, type: 'metrics', items });
const manual = { title: 'Manual', value: 0 };
const numbers = (root) => [...root.querySelectorAll('.vk-value')].map((node) => node.textContent);
const table = (values) => ({
	successful: true,
	value: { type: 'table', headers: ['total'], values: values.map((n) => [n]) },
});

async function display(env, items) {
	env.files.set(path, config(items));
	const view = embed(env, 'path: ' + path);
	await view.ready;
	return view;
}

test('metric configuration accepts only supported DQL and validates the aggregation', () => {
	for (const invalid of [
		{ query: 'dataviewjs\ndv.list([])' },
		{ query: 'LISTEN' },
		{ query: 'TASK' },
		{ query: 'TABLE title', script: 'run()' },
		{ query, aggregate: 'median' },
		{ query, field: 3 },
		{ query: 42 },
		null,
	])
		assert.throws(() => obsidian.parseView(config([{ title: 'x', metric: invalid }])));
	assert.throws(() =>
		obsidian.parseView(JSON.stringify({ version: 1, type: 'links', items: [metric('count')] })),
	);
});

test('shared DQL runs once for multiple aggregates, reuses results after style changes, refreshes on demand', async (t) => {
	const env = await setup(t);
	const calls = [];
	env.window.DataviewAPI = {
		query: async (...args) => {
			calls.push(args);
			return table([10, 2, 0, null, -1]);
		},
	};
	const view = await display(env, [
		manual,
		...['count', 'first', 'sum', 'average', 'min', 'max'].map((op) => metric(op)),
	]);
	assert.deepEqual(numbers(env.host), ['0', '5', '10', '11', '2.75', '-1', '10']);
	assert.deepEqual(calls, [[query, path]]);
	find(env.host, '[aria-label="编辑组件"]').click();
	change(find(document, '.vk-editor input[name="heading"]'), 'Updated', 'input');
	find(document, '.vk-editor .vk-save').click();
	await settle();
	assert.equal(calls.length, 1);
	assert.equal(JSON.parse(env.files.get(path)).items[1].value, undefined);
	find(env.host, '[aria-label="刷新组件"]').click();
	await settle();
	assert.equal(calls.length, 2);
	view.close();
});

test('missing Dataview, wrong column and non-numeric cells are local to the affected metric', async (t) => {
	const env = await setup(t);
	const view = await display(env, [manual, metric('count'), metric('sum'), metric('average', 'wrong')]);
	assert.deepEqual(numbers(env.host), ['0', '—', '—', '—']);
	assert.match(find(env.host, '.vk-metric-error').textContent, /Dataview/);
	env.window.DataviewAPI = { query: async () => table([2, 'three']) };
	find(env.host, '[aria-label="刷新组件"]').click();
	await settle();
	assert.deepEqual(numbers(env.host), ['0', '2', '—', '—']);
	assert.equal(env.host.querySelectorAll('.vk-metric-error').length, 2);
	view.close();
});

test('empty rows and LIST scalar values distinguish a zero from a missing result', async (t) => {
	const env = await setup(t);
	env.window.DataviewAPI = {
		query: async (source) =>
			source.startsWith('LIST')
				? { successful: true, value: { type: 'list', values: [0, 5] } }
				: table([]),
	};
	const view = await display(env, [
		metric('sum'),
		metric('count'),
		metric('first'),
		metric('average'),
		metric('min', 'value', 'LIST WITHOUT ID pages'),
		metric('sum', 'value', 'LIST WITHOUT ID pages'),
	]);
	assert.deepEqual(numbers(env.host), ['0', '0', '—', '—', '0', '5']);
	view.close();
});

test('the editor previews only when asked and switching back preserves the manual number', async (t) => {
	const env = await setup(t);
	const calls = [];
	env.window.DataviewAPI = {
		query: async (source) => {
			calls.push(source);
			return table([4, 3, 5]);
		},
	};
	const view = await display(env, [manual]);
	find(env.host, '[aria-label="编辑组件"]').click();
	const form = find(document, '.vk-editor');
	change(find(form, 'select[name="metricSource"]'), 'query');
	change(find(form, 'select[name="metricExample"]'), 'papers');
	assert.match(find(form, 'textarea[name="metricQuery"]').value, /Papers/);
	assert.equal(calls.length, 0);
	find(form, '.vk-test-metric').click();
	await settle();
	assert.equal(calls.length, 1);
	assert.equal(find(form, 'output').textContent, '3');
	assert.deepEqual(numbers(find(form, '.vk-preview')), ['3']);
	change(find(form, 'select[name="metricSource"]'), 'manual');
	assert.equal(find(form, 'input[name="value"]').value, '0');
	find(form, '.vk-save').click();
	await settle();
	assert.equal(JSON.parse(env.files.get(path)).items[0].metric, undefined);
	view.close();
});

test('closing a view with an in-flight metric stops further queries and discards late data', async (t) => {
	const env = await setup(t);
	const { promise, resolve } = Promise.withResolvers();
	const calls = [];
	env.window.DataviewAPI = {
		query: (source) => {
			calls.push(source);
			return promise;
		},
	};
	const view = await display(env, [metric('count'), metric('count', 'value', 'LIST FROM "Other"')]);
	view.close();
	resolve(table([1, 2, 3]));
	await settle();
	assert.equal(calls.length, 1);
	assert.equal(env.host.childElementCount, 0);
});
