import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as settle } from 'node:timers/promises';
import { obsidian as vk, entry, mount, embed, find, setup, change, TFile } from './harness.mjs';

const research = { version: 1, type: 'collection', preset: 'research' };
const read = (data) => vk.parseView(JSON.stringify({ ...research, ...data }));
const config = (data = {}) => vk.threadOptions(read(data), 'folder');
const click = (root, label) => find(root, '[aria-label="' + label + '"]').click();
function folder(app, notes) {
	const files = notes.map(([path]) => new TFile(path));
	app.vault.getRoot = () => new vk.TFolder('/', files);
	app.vault.getFileByPath = (path) => files.find((f) => f.path === path) ?? null;
	app.metadataCache.getFileCache = (file) => ({ frontmatter: notes[files.indexOf(file)][1] });
	return files;
}

test('research is an explicit preset with independent folder, template and display validation', () => {
	assert.deepEqual(read({}).items, []);
	assert.equal(config({ domainCount: 0 }).thread.domainCount, 0);
	assert.deepEqual(config({ statuses: 'ready=就绪:green,busy=等待:blue', statusTabs: '' }).thread.tabs, []);
	assert.deepEqual(config({ statuses: 'ready=就绪:green,busy=等待:blue' }).thread.tabs, ['ready', 'busy']);
	for (const invalid of [
		{ folder: '../outside' },
		{ folder: '/.obsidian' },
		{ template: 'https://example.com/t.md' },
		{ template: 'a.js' },
		{ statusTabs: 3 },
		{ logHeading: '里程碑' },
		{ domainCount: 9 },
		{ projectSource: 'all' },
		{ query: 'dataviewjs alert(1)' },
		{ type: 'heatmap' },
		{ preset: 'library' },
		{ fields: { missing: 'x' } },
	])
		assert.throws(() => read(invalid), JSON.stringify(invalid));
});

test('folder lookup prefers a typed README, skips the selected template and respects readme and typed modes', async (t) => {
	const { app } = await setup(t);
	const notes = [
		['Alpha/Alpha.md', { type: 'project' }],
		['Alpha/README.md', { type: 'project' }],
		['Beta/README.md', {}],
		['Templates/P.md', { type: 'project' }],
		['Beta/Other.md', { type: 'project' }],
	];
	folder(app, notes);
	const paths = (projectSource) =>
		vk
			.threadFolderRows(app, config({ projectSource, template: 'Templates/P.md' }))
			.map((r) => r.sourcePath);
	assert.deepEqual(paths('auto'), ['Alpha/README.md', 'Beta/Other.md']);
	assert.equal(paths('typed').length, 3);
	assert.deepEqual(paths('readme'), ['Alpha/README.md', 'Beta/README.md']);
	assert.throws(() => vk.threadFolderRows(app, config({ folder: 'Missing' })));
});

test('mapped project properties remain separate from read-only calculated and duplicated values', async (t) => {
	const { app } = await setup(t);
	const props = {
		type: 'project',
		state: 'Active',
		status: '50%',
		group: ['Math', 'CS'],
		intro: 'Question',
	};
	const [file] = folder(app, [['Alpha/README.md', props]]);
	const opts = config({
		fields: {
			status: 'state',
			progress: 'status',
			summary: 'intro',
			domains: 'group',
			checkpoint: 'formula.Date',
		},
	});
	const row = vk.threadFromFile(app, opts, file);
	assert.equal(row.title, 'Alpha');
	assert.equal(row.status, 'active');
	assert.equal(row.progress, '50%');
	assert.equal(row.description, 'Question');
	assert.deepEqual(row.domains, props.group);
	assert.equal(row.logTarget.file, file);
	assert.equal(vk.threadCanEdit(opts.thread.fields, 'checkpoint', props), false);
	for (const status of [
		'title',
		'constructor',
		'type',
		'__proto__',
		'file.name',
		'position',
		'formula.A',
	]) {
		assert.equal(vk.threadCanEdit({ ...opts.thread.fields, status }, 'status', props), false, status);
	}
	assert.equal(vk.threadCanEdit(opts.thread.fields, 'status', { state: { value: 9 } }), false);
	for (const source of ['query', 'folder'])
		assert.equal(
			vk.threadRow(app, vk.threadOptions(read({}), source, source === 'folder'), props, file).logTarget,
			undefined,
		);
});

test('journals preserve YAML, CRLF, fenced examples and subsequent headings', () => {
	const raw =
		'---\r\ntype: project\r\n---\r\n~~~\r\n## 研究记录\r\n- example\r\n~~~\r\n## 研究记录\r\n\r\n- old\r\n\r\n## Next\r\nBody\r\n';
	const next = vk.threadJournalAppend(
		raw,
		{},
		{ memo: 'new\nline', resume: 'look here', milestone: 'done' },
	);
	assert.ok(next.startsWith(raw.slice(0, raw.indexOf('old') + 3)));
	assert.ok(next.indexOf('look here') < next.indexOf('## Next'));
	assert.doesNotMatch(next, /(?<!\r)\n/);
	assert.deepEqual(vk.threadJournal(next, {}), {
		memo: 'new\nline',
		resume: 'look here',
		milestone: 'done',
		links: [],
		editableLinks: [],
	});
	for (const broken of ['## 研究记录\n## 研究记录', '---\nname: x', '~~~\n', '<!-- open']) {
		assert.throws(() => vk.threadJournalAppend(broken, {}, { memo: 'fail' }));
	}
});

test('link removal only deletes a unique standalone wiki link and never a described duplicate', () => {
	const raw = '## 相关文件\n- [[A]]\n- [[B|alias]]\n- [[C]] extra\n- [[D]]\n- [[D]]\n';
	const next = vk.threadJournalLinks(raw, {}, ['New', 'New'], ['A']);
	assert.ok(next.includes('- [[B|alias]]\n- [[C]] extra\n- [[D]]\n- [[D]]'));
	assert.equal(next.split('[[New]]').length, 2);
	assert.ok(!next.includes('[[A]]'));
	for (const link of ['B', 'C', 'D']) assert.throws(() => vk.threadJournalLinks(raw, {}, [], [link]));
	for (const link of ['../Bad', 'X]]\n- [[Other', 'Title#header'])
		assert.throws(() => vk.threadJournalLinks(raw, {}, [link], []));
});

test('stale body edits, deleted and recreated notes cannot be overwritten', async (t) => {
	const { app, files } = await setup(t);
	const [file] = folder(app, [['Project.md', { type: 'project' }]]);
	files.set(file.path, 'newer');
	const row = vk.threadFromFile(app, config(), file);
	await assert.rejects(vk.threadBodyCommit(app, row, 'older', 'overwrite'));
	app.vault.getFileByPath = () => new TFile(file.path);
	await assert.rejects(vk.threadBodyCommit(app, row, 'newer', 'overwrite'));
	assert.equal(files.get(file.path), 'newer');
});

test('folder views request only current-page journals, search across memo content and unload safely', async (t) => {
	const env = await setup(t);
	const { app, host } = env;
	const files = folder(
		app,
		['Alpha', 'Beta', 'Gamma'].map((name) => [name + '.md', { type: 'project' }]),
	);
	const reads = [];
	app.vault.cachedRead = async (f) => {
		reads.push(f.path);
		return '## 研究记录\n- memo' + files.indexOf(f);
	};
	for (let i = 0; i < 3; i++) {
		reads.length = 0;
		const view = embed(env, JSON.stringify({ ...research, pageSize: 1 }));
		await view.ready;
		assert.deepEqual(reads, ['Alpha.md']);
		assert.equal(host.querySelectorAll('.vk-thread').length, 1);
		click(host, 'Next page');
		await settle();
		assert.deepEqual(reads, ['Alpha.md', 'Beta.md']);
		change(find(host, '.vk-search'), 'memo2', 'input');
		await settle();
		assert.equal(find(host, '.vk-thread-title').textContent, 'Gamma');
		assert.equal(reads.length, 3);
		view.close();
		assert.equal(host.childElementCount, 0);
	}
});

test('Bases switches between research and regular collections with no leftover controls', async (t) => {
	const { host, app } = await setup(t);
	const initial = entry('Book', { 'note.title': 'Title' });
	app.metadataCache.getFileCache = () => ({
		frontmatter: { type: 'project', status: 'active' },
		headings: [],
	});
	app.vault.getFileByPath = () => initial.file;
	const raw = { preset: 'research', order: ['title'] };
	const { view, options, update } = mount(host, app, [initial], raw);
	assert.ok(options.some((o) => o.displayName === 'Research fields'));
	find(host, '.vk-thread-new');
	raw.preset = 'library';
	update([initial]);
	assert.equal(host.querySelector('.vk-thread-new,.vk-threads'), null);
	assert.equal(find(host, '.vk-title').textContent, 'Title');
	raw.preset = 'research';
	update([initial]);
	find(host, '.vk-thread-status');
	view.unload();
	assert.equal(host.childElementCount, 0);
});

test('research DQL is read-only and does not re-query on layout or stage changes', async (t) => {
	const env = await setup(t);
	const { app, host, window } = env;
	folder(app, [['Project.md', { type: 'project' }]]);
	let calls = 0;
	window.DataviewAPI = {
		query: async () => {
			calls++;
			return {
				successful: true,
				value: {
					type: 'table',
					headers: ['File', 'title', 'stage'],
					values: [[{ path: 'Project.md' }, 'Hello', 'idea']],
				},
			};
		},
	};
	const render = embed(env, JSON.stringify({ ...research, query: 'TABLE title, stage' }));
	await render.ready;
	assert.equal(find(host, '.vk-thread-title').textContent, 'Hello');
	assert.equal(host.querySelector('.vk-thread-new,.vk-thread-menu,.vk-thread-add'), null);
	click(host, 'List');
	change(find(host, 'select[aria-label="Stage"]'), 'idea');
	assert.equal(calls, 1);
	render.close();
});

test('editor keeps research and generic DQL drafts distinct, with read-only previews', async (t) => {
	const { app } = await setup(t);
	folder(app, [['P.md', { type: 'project' }]]);
	app.commands.get('create-view').callback();
	const editor = find(document, '.vk-editor');
	find(editor, '[data-type="research"]').click();
	find(editor, '.vk-preview .vk-thread');
	assert.equal(editor.querySelector('.vk-thread-new'), null);
	change(find(editor, '[name="field-summary"]'), 'abstract', 'input');
	find(editor, '[data-type="collection"]').click();
	assert.doesNotMatch(find(editor, '.vk-block-code').value, /"research"/);
	find(editor, '[data-type="research"]').click();
	assert.equal(find(editor, '[name="field-summary"]').value, 'abstract');
	click(editor, '取消');
});

test('multi-value category tabs use top five by unique records with stable ties', async (t) => {
	const { app, host } = await setup(t);
	const data = [
		['A', 'A', 'B', 'C', 'D', 'E', 'F'],
		['B', 'C'],
		['F', 'B'],
	].map((tags, i) => entry('N' + i, { 'note.tags': tags }));
	const { view } = mount(host, app, data, { order: ['file.name'], tabs: true, categoryField: 'note.tags' });
	assert.deepEqual(
		[...host.querySelectorAll('.vk-tabs button')].map((b) => b.textContent),
		['All', 'B', 'C', 'F', 'A', 'D'],
	);
	click(host, 'F');
	assert.equal(host.querySelectorAll('.vk-item').length, 2);
	view.unload();
});

test('card-only mapped fields leave List in native order, prefer filename and fall back to local art', async (t) => {
	const { host, app } = await setup(t);
	const data = [
		entry('Notes', {
			'note.name': 'Display',
			'note.coverlink': 'https://example.org/a.jpg',
			'note.cover': '![[Art.png]]',
		}),
	];
	const settings = {
		mappedCards: true,
		order: ['file.name'],
		titleField: 'note.name',
		coverField: 'note.coverlink',
		ratio: '1:1.3',
	};
	const { view, update } = mount(host, app, data, settings);
	assert.equal(find(host, '.vk-title').textContent, 'Display');
	assert.equal(find(host, 'img').src, 'app://vault/Art.png');
	click(host, 'List');
	assert.equal(find(host, '.vk-title').textContent, 'Notes');
	assert.equal(host.querySelectorAll('.vk-body > *').length, 1);
	click(host, 'Gallery');
	settings.remoteCovers = true;
	update(data);
	let image = find(host, 'img');
	assert.equal(image.src, 'https://example.org/a.jpg');
	image.dispatchEvent(new Event('error'));
	assert.equal(image.src, 'app://vault/Art.png');
	image.dispatchEvent(new Event('error'));
	assert.equal(find(host, '.vk-cover-placeholder').textContent, 'Display');
	for (const raw of [
		'https://example.org/document.pdf',
		'http://example.org/c.png',
		'javascript:test',
		'https://abc@example.org/a.png',
	]) {
		update([entry('Notes', { 'note.coverlink': raw })]);
		assert.equal(host.querySelector('img'), null);
	}
	view.unload();
});
