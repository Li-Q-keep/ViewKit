import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { change, embed, find, setup, obsidian } from './harness.mjs';

const file = 'Notes/Home.md';
const spec = { version: 1, type: 'metrics', items: [{ title: 'Total', value: 45 }] };
const raw = JSON.stringify(spec);
const block = ['```viewkit', raw, '```'].join('\n');

test('ribbon generates a complete, manually selectable inline block without creating a file', async (t) => {
	const { window, files, plugin } = await setup(t);
	let copied;
	Object.defineProperty(window.navigator, 'clipboard', {
		value: {
			async writeText(value) {
				copied = value;
			},
		},
	});
	find(document, '.vk-create-ribbon').click();
	const modal = find(document, '.vk-editor');
	assert.equal(modal.querySelector('[name=path]'), null);
	change(find(modal, 'input[name=heading]'), 'Quick links', 'input');
	find(modal, '.vk-copy-block').click();
	await settle();
	assert.equal(copied, find(modal, '.vk-block-code').value);
	assert.match(copied, /^`{3}viewkit\n/);
	assert.match(copied, /\n`{3}$/);
	const parsed = obsidian.parseView(copied.split('\n').slice(1, -1).join('\n'));
	assert.equal(parsed.heading, 'Quick links');
	assert.equal(files.size, 0);
	find(modal, '[aria-label=取消]').click();
	plugin.unload();
	assert.equal(document.querySelector('.vk-create-ribbon'), null);
});

test('clipboard rejection preserves a selected, copyable code block', async (t) => {
	await setup(t);
	find(document, '.vk-create-ribbon').click();
	find(document, '.vk-copy-block').click();
	await settle();
	const area = find(document, '.vk-block-code');
	assert.ok(area.readOnly);
	assert.equal(area.selectionEnd, area.value.length);
	assert.match(find(document, '.vk-error').textContent, /手动复制/);
});

test('inline embeds do not read Markdown files and use the containing note as DQL origin', async (t) => {
	const env = await setup(t);
	let reads = 0,
		path;
	env.app.vault.read = async () => {
		reads++;
		throw new Error('No whole-note reads');
	};
	env.window.DataviewAPI = {
		async query(_, origin) {
			path = origin;
			return { successful: true, value: { type: 'list', values: ['A', 'B'] } };
		},
	};
	const data = {
		...spec,
		items: [...spec.items, { title: 'Count', metric: { query: 'LIST FROM "Library"' } }],
	};
	const render = embed(env, JSON.stringify(data), file);
	await render.ready;
	assert.equal(reads, 0);
	assert.equal(path, file);
	assert.deepEqual(
		[...env.host.querySelectorAll('.vk-value')].map((n) => n.textContent),
		['45', '2'],
	);
	render.close();
	assert.equal(env.host.textContent, '');
});

test('reading view updates exactly one matching block, preserving CRLF and other text', async (t) => {
	const env = await setup(t);
	const content = ['Intro', block, 'Between', block, 'End'].join('\n').replaceAll('\n', '\r\n');
	env.files.set(file, content);
	const active = { file: env.app.vault.getFileByPath(file), getMode: () => 'preview' };
	env.app.workspace.getActiveViewOfType = () => active;
	const render = embed(env, raw, file, 5);
	await render.ready;
	find(env.host, '[aria-label=编辑组件]').click();
	change(find(document, 'input[name=heading]'), 'Changed', 'input');
	find(document, '.vk-editor .vk-save').click();
	await settle();
	const updated = env.files.get(file);
	assert.ok(updated.startsWith(content.slice(0, content.indexOf('Between') + 7)));
	assert.equal(updated.split('Changed').length, 2);
	assert.ok(updated.endsWith('\r\n```\r\nEnd'));
	assert.doesNotMatch(updated, /(?<!\r)\n/);
	render.close();
});

test('ambiguous or stale inline blocks never overwrite Markdown', async (t) => {
	const env = await setup(t);
	const active = { file: { path: file }, getMode: () => 'preview' };
	env.app.workspace.getActiveViewOfType = () => active;
	for (const current of [
		block + '\n' + block,
		block.replace('45', '99'),
		'~~~~text\n' + block + '\n~~~~',
	]) {
		env.files.set(file, current);
		const render = embed(env, raw, file);
		await render.ready;
		find(env.host, '[aria-label=编辑组件]').click();
		find(document, '.vk-editor .vk-save').click();
		await settle();
		assert.ok(find(document, '.vk-editor .vk-error').textContent);
		assert.equal(env.files.get(file), current);
		find(document, '[aria-label=取消]').click();
		render.close();
	}
});

test('direct insertion uses the captured cursor and refuses a different note', async (t) => {
	const env = await setup(t);
	let text = 'BeforeAfter';
	const pos = { line: 0, ch: 6 };
	const editor = {
		getCursor: () => pos,
		getLine: () => text,
		posToOffset: (p) => p.ch,
		offsetToPos: (i) => ({ line: 0, ch: i }),
		setCursor() {},
		replaceRange(str, p) {
			text = text.slice(0, p.ch) + str + text.slice(p.ch);
		},
	};
	const active = { file: { path: file }, getMode: () => 'source', editor };
	env.app.workspace.getActiveViewOfType = () => active;
	find(document, '.vk-create-ribbon').click();
	find(document, '.vk-save').click();
	await settle();
	assert.match(text, /^Before\n\n`{3}viewkit/);
	assert.match(text, /`{3}\n\nAfter$/);
	assert.equal(env.files.size, 0);
	find(document, '.vk-create-ribbon').click();
	active.file = { path: 'Another.md' };
	const before = text;
	find(document, '.vk-save').click();
	await settle();
	assert.equal(before, text);
	assert.match(find(document, '.vk-error').textContent, /已变化/);
});
