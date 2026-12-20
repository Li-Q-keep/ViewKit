import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { change, embed, fileView, find, obsidian, setup } from './harness.mjs';

const { parseView, reference, MarkdownRenderChild } = obsidian;
const path = 'Views/Research index.view';
const block = 'path: ' + path + '\n';
const templates = ['navigation', 'links', 'framework', 'metrics', 'timeline'];
const sample = {
	title: 'Source coding',
	description: 'Coding research',
	icon: 'library',
	color: '#3f679a',
	link: '[[Theory/Source coding]]',
	actions: [{ label: 'Source', link: 'https://example.org/code' }],
};

function source(type, overrides = {}) {
	const item = { ...sample };
	if (type === 'framework') item.children = [{ title: 'Prefix codes' }];
	if (type === 'metrics') item.value = 0;
	if (type === 'timeline') item.date = '2026-11-01';
	return JSON.stringify({
		version: 1,
		type,
		heading: 'Information Theory',
		columns: 2,
		density: 'compact',
		items: [item],
		...overrides,
	});
}

test('configuration accepts version 1 templates and rejects invalid documents', () => {
	for (const type of templates) {
		const spec = parseView(source(type));
		assert.equal(spec.type, type);
		assert.equal(spec.items[0].title, sample.title);
	}
	for (const invalid of [
		'{',
		'null',
		'[]',
		'{}',
		source('navigation', { version: 999 }),
		source('javascript'),
		source('links', { items: {} }),
		source('framework', { items: [{ title: 'Parent', children: [null] }] }),
		source('links', { items: [42] }),
		source('links', { columns: 9 }),
		source('navigation', { tint: 'true' }),
		source('navigation', { script: 'bad()' }),
		source('metrics', { items: [{ title: ' ', value: 1 }] }),
		source('links', { items: [{ ...sample, actions: [{ label: 'PDF' }] }] }),
	])
		assert.throws(() => parseView(invalid), invalid);
});

test('static data validation enforces item and hierarchy limits', () => {
	const items = Array(1000).fill({ title: 'Topic' });
	assert.equal(parseView(source('links', { items })).items.length, items.length);
	assert.throws(() => parseView(source('links', { items: [...items, sample] })));
	let branch = sample;
	for (let i = 1; i <= 12; i++) branch = { title: 'Topic', children: [branch] };
	assert.throws(() => parseView(source('framework', { items: [branch] })));
});

test('all picker templates, demo files and demo references validate', () => {
	const types = new Set();
	for (const { spec } of obsidian.templates) types.add(parseView(JSON.stringify(spec)).type);
	for (const type of templates) assert.ok(types.has(type), type);

	const demo = join(import.meta.dirname, '..', 'demo');
	const available = new Set();
	for (const file of readdirSync(join(demo, 'Views')).filter((name) => name.endsWith('.view'))) {
		parseView(readFileSync(join(demo, 'Views', file), 'utf8'));
		available.add('Views/' + file);
	}
	assert.ok(available.size >= templates.length);
	for (const file of readdirSync(demo).filter((name) => name.endsWith('.md'))) {
		const note = readFileSync(join(demo, file), 'utf8');
		for (const match of note.matchAll(/^`{3}viewkit\s*\r?\n([\s\S]+?)^`{3}/gm)) {
			if (match[1].trimStart().startsWith('{')) parseView(match[1]);
			else assert.ok(available.has(reference(match[1])), file + ' references missing ' + match[1]);
		}
	}
});

test('reference blocks accept a single vault path and reject traversal and non-view files', () => {
	assert.equal(reference(block), path);
	for (const invalid of [
		'',
		'path: Home.md',
		'path: ../Outside.view',
		'path: Views/../Secret.view',
		'path: https://example.org/file.view',
		'path: /tmp/x.view',
		'path: Views/Example.view\nscript: 1',
		'path: C:\\outside.view',
	])
		assert.throws(() => reference(invalid), invalid);
});

test('only explicit ViewKit fences and .view files are registered and registrations unload', async (t) => {
	const { app, plugin } = await setup(t, { bases: false });
	for (let i = 0; i < 4; i++) {
		assert.deepEqual([...app.processors.keys()], ['viewkit']);
		assert.deepEqual([...app.extensions.entries()], [['view', 'viewkit-file']]);
		assert.ok(app.commands.size);
		plugin.unload();
		for (const registry of [app.processors, app.extensions, app.views, app.commands]) {
			assert.equal(registry.size, 0);
		}
		await plugin.load();
	}
});

test('the standalone file view switches templates and recovers from a broken document', async (t) => {
	const env = await setup(t, { theme: 'dark' });
	const file = fileView(env);
	env.files.set(path, '{broken');
	await file.open(path);
	find(env.host, '.vk-error');
	for (const type of templates) {
		env.files.set(path, source(type));
		await file.open(path);
		assert.equal(env.host.querySelectorAll('.vk-error').length, 0);
		assert.equal(env.host.querySelectorAll('.viewkit.vk-file').length, 1);
		const section = find(env.host, '.viewkit .vk-' + type);
		assert.ok(section.textContent.includes(sample.title));
		if (type === 'framework') {
			assert.match(section.textContent, /Prefix codes/);
			find(section, 'summary').click();
			assert.ok(find(section, 'details').open);
		}
		if (type === 'timeline') assert.match(section.textContent, /2026-11-01/);
		if (type === 'metrics') assert.equal(find(section, '.vk-value').textContent, '0');
	}
	await file.close();
	assert.equal(env.host.textContent, '');
});

test('a renamed file refreshes from the new path', async (t) => {
	const env = await setup(t);
	const file = fileView(env);
	env.files.set(path, source('links'));
	await file.open(path);
	const next = 'Views/Renamed.view';
	env.files.delete(path);
	env.files.set(next, source('links', { heading: 'New heading' }));
	file.view.file.path = next;
	await file.view.onRename(file.view.file);
	find(env.host, '[aria-label="刷新组件"]').click();
	await settle();
	assert.equal(find(env.host, '.vk-heading').textContent, 'New heading');
	await file.close();
});

test('Markdown embeds attach a managed child and clean up across repeated renders', async (t) => {
	const env = await setup(t);
	for (let i = 0; i < 20; i++) {
		const type = templates[i % templates.length];
		env.files.set(path, source(type));
		const render = embed(env, block);
		await render.ready;
		assert.ok([...render.owner.children].some((child) => child instanceof MarkdownRenderChild));
		const section = find(env.host, '.viewkit .vk-' + type);
		assert.ok(section.textContent.includes(sample.title));
		render.close();
		assert.equal(env.host.textContent, '');
		assert.equal(env.host.querySelectorAll('.viewkit').length, 0);
	}
});

test('missing files, malformed references and invalid JSON produce local error messages', async (t) => {
	const env = await setup(t);
	for (const input of [block, 'path: Home.md', 'path: ../outside.view', 'not a reference']) {
		const render = embed(env, input);
		await render.ready;
		assert.ok(find(env.host, '.vk-error').textContent.trim());
		render.close();
	}
	env.files.set(path, 'bad JSON');
	const broken = embed(env, block);
	await broken.ready;
	assert.ok(find(env.host, '.vk-error').textContent.trim());
	broken.close();
});

test('markup stays literal and malicious links never become executable elements', async (t) => {
	const env = await setup(t);
	env.files.set(
		path,
		source('links', {
			heading: '<script>bad()</script>',
			items: [{ title: '<img src=x onerror=bad()>', link: 'javascript:bad()' }],
		}),
	);
	const render = embed(env, block);
	await render.ready;
	assert.match(env.host.textContent, /<script>/);
	assert.match(env.host.textContent, /<img/);
	assert.equal(env.host.querySelector('script, img, [onerror], [onclick], [href^="javascript:"]'), null);
	render.close();
});

test('a pending file read cannot restore a discarded Markdown embed', async (t) => {
	const env = await setup(t);
	const { promise, resolve } = Promise.withResolvers();
	env.files.set(path, promise);
	const render = embed(env, block);
	await settle();
	render.close();
	resolve(source('links'));
	await render.ready;
	assert.equal(env.host.textContent, '');
	assert.equal(env.host.querySelector('.viewkit'), null);
});

test('a late file read cannot overwrite the next file in the same leaf', async (t) => {
	const env = await setup(t);
	const file = fileView(env);
	const { promise, resolve } = Promise.withResolvers();
	env.files.set(path, promise);
	env.files.set('Views/Next.view', source('metrics', { heading: 'New heading' }));
	const pending = file.open(path);
	await settle();
	await file.open('Views/Next.view');
	resolve(source('links', { heading: 'Stale heading' }));
	await pending;
	assert.match(env.host.textContent, /New heading/);
	assert.doesNotMatch(env.host.textContent, /Stale heading/);
	await file.close();
});

test('template picker keeps unsaved parameters and creates a validated standalone file', async (t) => {
	const { app, files, opened } = await setup(t);
	app.commands.get('create-view').callback();
	const form = find(document, '.vk-editor');
	const pick = (type) => find(form, '.vk-template[data-type="' + type + '"]').click();
	pick('metrics');
	change(find(form, 'select[name="destination"]'), 'file');
	change(find(form, 'input[name="path"]'), path, 'input');
	change(find(form, 'input[name="heading"]'), 'Research totals', 'input');
	change(find(form, 'input[name="value"]'), '37', 'input');
	pick('timeline');
	pick('metrics');
	assert.equal(find(form, '.vk-preview .vk-value').textContent, '37');
	assert.equal(find(form, 'input[name="heading"]').value, 'Research totals');
	find(form, '.vk-save').click();
	await settle();
	assert.equal(document.querySelector('.vk-editor'), null);
	const saved = parseView(files.get(path));
	assert.equal(saved.type, 'metrics');
	assert.equal(saved.heading, 'Research totals');
	assert.equal(String(saved.items[0].value), '37');
	assert.deepEqual(opened, [[path, 'tab']]);
});

test('edits refresh a mounted component and cannot overwrite conflicting file contents', async (t) => {
	const env = await setup(t);
	env.files.set(path, source('links'));
	const render = embed(env, block);
	await render.ready;
	const edit = () => find(env.host, 'button[aria-label="编辑组件"]').click();
	edit();
	change(find(document, '.vk-editor input[name="heading"]'), 'Updated', 'input');
	find(document, '.vk-editor .vk-save').click();
	await settle();
	assert.equal(parseView(env.files.get(path)).heading, 'Updated');
	assert.equal(find(env.host, '.vk-heading').textContent, 'Updated');
	edit();
	const other = source('links', { heading: 'Changed elsewhere' });
	env.files.set(path, other);
	find(document, '.vk-editor .vk-save').click();
	await settle();
	assert.ok(find(document, '.vk-editor .vk-error').textContent);
	assert.equal(env.files.get(path), other);
	find(document, '.vk-editor [aria-label="取消"]').click();
	render.close();
});
