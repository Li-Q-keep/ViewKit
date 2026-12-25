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

test('Inbox is opt-in, deduplicates nested sources and never collects untyped siblings', async (t) => {
	const { app } = await setup(t);
	const files = folder(app, [
		['Projects/Model/README.md', { type: 'project' }],
		['Projects/Model/Experiment.md', { type: 'project' }],
		['Inbox/Loose.md', { type: 'project' }],
		['Inbox/Unrelated.md', {}],
		['Inbox/README.md', {}],
	]);
	const model = new vk.TFolder('Projects/Model', files.slice(0, 2));
	const projects = new vk.TFolder('Projects', [model]);
	const inbox = new vk.TFolder('Inbox', files.slice(2));
	app.vault.getFolderByPath = (p) => [projects, model, inbox].find((d) => d.path === p);
	const withInbox = config({ folder: 'Projects', inboxFolder: 'Inbox/' });
	assert.equal(vk.threadFolderRows(app, config({ folder: 'Projects', inboxFolder: 'Missing' })).length, 2);
	const rows = vk.threadFolderRows(app, withInbox);
	assert.deepEqual(
		rows.map((r) => r.title),
		['Model', 'Experiment', 'Loose'],
	);
	assert.equal(vk.threadFolderRows(app, config({ folder: 'Projects' })).length, 2);
	assert.equal(
		vk.threadFolderRows(
			app,
			config({ folder: 'Projects', inboxFolder: 'Inbox', projectSource: 'readme' }),
		).length,
		2,
	);
	assert.equal(vk.threadFolderRows(app, config({ folder: 'Projects', inboxFolder: model.path })).length, 2);
	assert.equal(vk.threadFileIndex(app, rows[0], withInbox.thread).size, 1);
	for (const row of rows.slice(1)) assert.equal(vk.threadFileIndex(app, row, withInbox.thread).size, 0);
	assert.equal(vk.inThreadInbox(withInbox.thread, 'Inbox-old/Other.md'), false);
	for (const inboxFolder of ['../Outside', '/', 'C:/test', '.obsidian', true])
		assert.throws(() => config({ inboxFolder }));
});

test('free stage, folder selector and status icons preserve old values and editable aliases', async (t) => {
	const env = await setup(t);
	const { app, host } = env;
	folder(app, [
		[
			'Lab/A.md',
			{ type: 'project', status: 'secondary', stage: '等反馈，需核实第 3 组', remind: '补图' },
		],
		['Inbox/B.md', { type: 'project', stage: 'writing', status: 'pause' }],
	]);
	app.vault.cachedRead = async () => '## 研究记录\n- 只补了一条随记';
	const view = embed(env, JSON.stringify({ ...research, fields: { resume: 'remind' } }));
	await view.ready;
	assert.equal(find(host, '.vk-thread-status svg').dataset.icon, 'layers');
	assert.equal(find(host, '.vk-resume-text').textContent, '补图');
	assert.match(find(host, '.vk-resume-memo').textContent, /只补/);
	const stage = '等反馈，需核实第 3 组';
	change(find(host, 'select[aria-label="Stage"]'), stage);
	assert.equal(host.querySelectorAll('.vk-thread').length, 1);
	find(host, 'button.vk-thread-stage').click();
	assert.equal(find(document, 'input[name="project-stage"]').value, stage);
	assert.match(find(document, '.vk-thread-editor').textContent, /待实施/);
	click(document, '取消');
	change(find(host, 'select[aria-label="Stage"]'), '');
	change(find(host, 'select[aria-label="项目目录"]'), 'Inbox');
	assert.equal(find(host, '.vk-thread-stage').textContent, 'Writing');
	assert.equal(find(host, '.vk-thread-status svg').dataset.icon, 'pause');
	change(find(host, '.vk-search'), 'lab', 'input');
	assert.equal(host.querySelectorAll('.vk-thread').length, 0);
	change(find(host, 'select[aria-label="项目目录"]'), '');
	assert.equal(find(host, '.vk-thread-title').textContent, 'A');
	view.close();
});

test('notes in the Inbox and same-folder branches are created as independent Markdown files', async (t) => {
	const env = await setup(t);
	const { app, host, files } = env;
	const group = new vk.TFolder('Lab/Shared', [new TFile('Lab/Shared/README.md')]);
	const lab = new vk.TFolder('Lab', [group]);
	const inbox = new vk.TFolder('Inbox');
	app.vault.getFolderByPath = (p) => [group, lab, inbox].find((f) => f.path === p) ?? null;
	files.set('Lab/Shared/README.md', 'original note');
	const lookup = app.vault.getFileByPath;
	app.vault.getFileByPath = (p) => (p === group.children[0].path ? group.children[0] : lookup(p));
	app.metadataCache.getFileCache = () => ({ frontmatter: { type: 'project' }, headings: [] });
	const view = embed(env, JSON.stringify({ ...research, folder: 'Lab', inboxFolder: 'Inbox' }));
	await view.ready;
	click(host, '项目操作');
	vk.Menu.last.items.find((i) => i.title === '同目录新建线程').run();
	const mode = () => find(document, '.vk-thread-editor select');
	assert.equal(mode().value, 'note');
	change(find(document, '.vk-thread-editor input'), 'Experiment', 'input');
	find(document, '.vk-thread-editor .vk-save').click();
	await settle();
	assert.ok(files.has('Lab/Shared/Experiment.md'));
	assert.equal(files.get('Lab/Shared/README.md'), 'original note');
	find(host, '.vk-thread-new').click();
	change(mode(), 'inbox');
	change(find(document, '.vk-thread-editor input'), 'Loose', 'input');
	change(find(document, 'input[name="project-stage"]'), '等待数据', 'input');
	change(find(document, 'input[name="project-resume"]'), '比较两条曲线', 'input');
	find(document, 'input[value="secondary"]').click();
	find(document, '.vk-thread-editor .vk-save').click();
	await settle();
	const saved = files.get('Inbox/Loose.md');
	assert.ok(saved);
	const props = vk.parseYaml(vk.getFrontMatterInfo(saved).frontmatter);
	assert.equal(props.stage, '等待数据');
	assert.equal(props.status, 'secondary');
	assert.equal(props.resume, '比较两条曲线');
	assert.equal(host.querySelectorAll('.vk-thread').length, 3);
	assert.equal(files.has('Inbox/README.md'), false);
	view.close();
});

test('latest memo and next step are independent through successive journal edits', () => {
	let raw = vk.threadJournalAppend('', {}, { memo: 'Observation', resume: 'Compare plots' });
	raw = vk.threadJournalAppend(raw, {}, { memo: 'New result' });
	assert.equal(vk.threadJournal(raw, {}).resume, 'Compare plots');
	raw = vk.threadJournalAppend(raw, {}, { resume: 'Update figure' });
	assert.equal(vk.threadJournal(raw, {}).memo, 'New result');
	assert.equal(vk.threadJournal(raw, {}).resume, 'Update figure');
});
