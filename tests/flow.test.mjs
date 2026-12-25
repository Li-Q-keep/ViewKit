import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as settle } from 'node:timers/promises';
import { obsidian as vk, embed, fileView, find, setup, change } from './harness.mjs';

const make = (overrides = {}) =>
	JSON.stringify({
		version: 1,
		type: 'flow',
		items: [
			{
				title: 'Prepare',
				icon: 'flask-conical',
				color: 'green',
				background: true,
				description: 'Step 1\nStep 2',
				caption: 'Keep seed fixed',
			},
			{
				title: 'Short',
				image: '[[Covers/A.png]]',
				link: '[[Methods]]',
				compare: {
					title: 'Long',
					image: 'https://example.org/private.png',
					link: 'javascript:alert(0)',
				},
			},
			{ title: 'Result', image: 'Paper.pdf', caption: '<script>bad()</script>' },
		],
		...overrides,
	});

test('flow validates both sides, rejects nested pairs and counts both blocks towards the limit', () => {
	assert.equal(vk.parseView(make()).items[1].compare.title, 'Long');
	for (const invalid of [
		{ variant: 'board' },
		{ query: 'LIST' },
		{ items: [{ title: 'T', image: 5 }] },
		{ items: [{ title: 'T', background: 'yes' }] },
		{ items: [{ title: 'T', compare: { title: ' ' } }] },
		{ items: [{ title: 'T', compare: { title: 'R', compare: { title: 'X' } } }] },
		{ items: [{ title: 'T', compare: { title: 'R', script: 'bad()' } }] },
		{ items: Array(501).fill({ title: 'A', compare: { title: 'B' } }) },
	])
		assert.throws(() => vk.parseView(make(invalid)));
	assert.throws(() => vk.parseView(make({ type: 'timeline' })));
});

test('flow renders ordered comparison rows, three text levels, safe links and lazy local images only', async (t) => {
	const env = await setup(t);
	const { host, opened, resources } = env;
	for (const variant of ['flow', 'list', 'flow']) {
		const view = embed(env, make({ variant }));
		await view.ready;
		assert.deepEqual(
			[...host.querySelectorAll('.vk-flow-row')].map((r) => r.children.length),
			[1, 2, 1],
		);
		assert.equal(host.querySelectorAll('.vk-flow-separator').length, 2);
		assert.equal(host.querySelectorAll('.vk-flow-separator .vk-icon').length, variant === 'flow' ? 2 : 0);
		assert.equal(find(host, '.vk-flow-body').textContent, 'Step 1\nStep 2');
		assert.equal(find(host, '.vk-flow-caption').textContent, 'Keep seed fixed');
		assert.equal(host.querySelectorAll('.vk-flow-block.vk-filled').length, 1);
		assert.equal(host.querySelector('script'), null);
		assert.equal(host.querySelectorAll('.vk-flow a').length, 1);
		find(host, '.vk-flow a').click();
		assert.deepEqual(opened.pop(), ['Methods', 'Home.md', false]);
		const img = find(host, '.vk-flow img');
		assert.equal(img.getAttribute('loading'), 'lazy');
		assert.ok(img.parentElement.nextElementSibling.classList.contains('vk-flow-copy'));
		assert.deepEqual(resources.splice(0), ['Covers/A.png']);
		img.dispatchEvent(new Event('error'));
		assert.equal(host.querySelector('.vk-flow img'), null);
		view.close();
		assert.equal(host.childElementCount, 0);
	}
});

test('flow editor adds a comparison, picks an image on demand, reorders rows and saves a list', async (t) => {
	const env = await setup(t);
	const { app, files, host } = env;
	files.set('Covers/A.png', '');
	app.commands.get('create-view').callback();
	const form = find(document, '.vk-editor');
	find(form, '.vk-template[data-type="flow"]').click();
	change(find(form, 'select[name="destination"]'), 'file');
	change(find(form, 'input[name="path"]'), 'Figure.view', 'input');
	change(find(form, 'select[aria-label="图文样式"]'), 'list');
	change(find(form, 'textarea[name="description"]'), 'Line 1\nLine 2', 'input');
	find(form, '.vk-compare').click();
	change(find(form, 'input[name="compare-title"]'), 'Variant B', 'input');
	assert.equal(app.vault.listings, 0);
	find(form, '[aria-label="选择库内图片"]').click();
	find(document, '.mock-suggestions button').click();
	assert.equal(app.vault.listings, 1);
	find(form, '[aria-label="下移"]').click();
	find(form, '.vk-add-item').click();
	change(find(form, 'details[open] input[name="title"]'), 'Conclusion', 'input');
	find(form, '.vk-save').click();
	await settle();
	const spec = vk.parseView(files.get('Figure.view'));
	assert.equal(spec.variant, 'list');
	assert.equal(spec.items[1].compare.title, 'Variant B');
	assert.equal(spec.items[1].image, 'Covers/A.png');
	assert.equal(spec.items[1].description, 'Line 1\nLine 2');
	assert.equal(spec.items[3].title, 'Conclusion');
	const view = fileView(env);
	await view.open('Figure.view');
	find(host, '.vk-flow[data-variant="list"]');
	await view.close();
});
