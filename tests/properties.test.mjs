import assert from 'node:assert/strict';
import test from 'node:test';
import { change, entry, find, items, mount, setup } from './harness.mjs';

const actions = 'PDF=note.pdf, Slides=note.slides';
function paper(extra = {}) {
	return entry('Research note', {
		'note.title': 'Universal coding',
		'note.description': 'Unknown distributions',
		'note.icon': 'book-open',
		'note.color': '#527eac',
		'note.target': '[[Topics/Coding]]',
		'note.cover': 'Covers/chart.png',
		'note.status': 'Draft',
		'note.category': 'Papers',
		'note.topic': 'Compression',
		'note.pdf': 'https://example.org/paper.pdf',
		'note.slides': '[[Talks/Coding]]',
		...extra,
	});
}
const titles = (host) => items(host).map((item) => find(item, '.vk-title').textContent);
const extras = (host) => [...host.querySelectorAll('.vk-property')].map((el) => el.dataset.property);
const libraryOrder = [
	'file.name',
	'title',
	'description',
	'topic',
	'status',
	'category',
	'year',
	'rank',
	'slides',
];

test('a nine-column List puts aliases in one header and preserves cell alignment through reorder and hide', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		paper({ 'note.year': 2016, 'note.rank': 1 }),
		paper({ 'note.topic': null, 'note.year': 0, 'note.rank': 2, 'note.slides': null }),
	];
	const settings = {
		layout: 'list',
		order: libraryOrder,
		labels: { 'file.name': '名称', 'note.topic': '专题', 'note.rank': '序号' },
		actions,
	};
	const { view, update } = mount(host, app, rows, settings);
	const check = (labels) => {
		const headers = host.querySelectorAll('.vk-columns');
		assert.equal(headers.length, labels ? 1 : 0);
		const ids = settings.order.map((name) => (name === 'file.name' ? name : 'note.' + name));
		if (labels) {
			const cells = [...headers[0].querySelectorAll(':scope > span')];
			assert.deepEqual(
				cells.map((cell) => cell.dataset.property),
				ids,
			);
			assert.deepEqual(
				cells.map((cell) => cell.textContent),
				labels,
			);
		}
		assert.equal(items(host).length, rows.length);
		for (const item of items(host)) {
			const cells = [...find(item, '.vk-body').children];
			assert.deepEqual(
				cells.map((cell) => cell.dataset.property),
				ids,
			);
			assert.equal(item.querySelector('.vk-property-label, .vk-actions'), null);
			assert.doesNotMatch(item.textContent, /名称|专题|序号|description|status|category|year|slides/);
		}
	};
	check(['名称', 'title', 'description', '专题', 'status', 'category', 'year', '序号', 'slides']);
	const [first, second] = items(host);
	assert.equal(find(first, '[data-property="note.slides"] a').dataset.href, 'Talks/Coding');
	assert.equal(find(second, '[data-property="note.topic"]').textContent, '—');
	assert.equal(find(second, '[data-property="note.year"]').textContent, '0');
	assert.equal(find(second, '[data-property="note.slides"]').textContent, '—');
	settings.order = ['rank', ...libraryOrder.filter((name) => name !== 'rank')];
	update(rows);
	check(['序号', '名称', 'title', 'description', '专题', 'status', 'category', 'year', 'slides']);
	settings.listHeaders = 'hide';
	update(rows);
	check(null);
	view.unload();
});

test('Cards and Gallery group short values, skip empty fields and render names and actions only once', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		paper({ 'note.year': 2016, 'note.rank': 1 }),
		paper({
			'note.topic': '',
			'note.category': null,
			'note.year': 0,
			'note.rank': false,
			'note.slides': null,
		}),
	];
	const { view } = mount(host, app, rows, {
		layout: 'list',
		order: libraryOrder,
		labels: { 'file.name': '名称', 'note.topic': '专题', 'note.rank': '序号' },
		actions,
		linkField: 'note.target',
	});
	for (const layout of ['Cards', 'Gallery']) {
		find(host, 'button[aria-label=' + layout + ']').click();
		assert.equal(host.querySelector('.vk-columns, .vk-property-label'), null);
		const [first, second] = items(host);
		for (const item of [first, second]) {
			assert.doesNotMatch(item.textContent, /名称|专题|序号|category|year|—/);
			assert.equal(item.querySelectorAll('.vk-meta').length, 1);
			assert.equal(item.querySelectorAll('a[data-href="Library/Research note.md"]').length, 1);
			assert.equal(item.querySelectorAll('a[data-href="Topics/Coding"]').length, 1);
			for (const value of ['Universal coding', 'Research note', 'Draft', 'Unknown distributions']) {
				assert.equal(item.textContent.split(value).length - 1, 1, value);
			}
		}
		const metadata = (item) =>
			[...item.querySelectorAll('.vk-meta .vk-property')]
				.filter((cell) => cell.dataset.property !== 'file.name')
				.map((cell) => [cell.dataset.property, find(cell, '.vk-property-value').textContent]);
		assert.deepEqual(metadata(first), [
			['note.topic', 'Compression'],
			['note.category', 'Papers'],
			['note.year', '2016'],
			['note.rank', '1'],
		]);
		assert.deepEqual(metadata(second), [
			['note.year', '0'],
			['note.rank', 'false'],
		]);
		assert.equal(first.querySelectorAll('a[data-href="Talks/Coding"]').length, 1);
		assert.equal(find(first, '.vk-actions').textContent, 'Slides');
		assert.equal(first.querySelector('.vk-meta [data-property="note.slides"]'), null);
		assert.equal(second.querySelector('.vk-actions'), null);
	}
	view.unload();
});

test('a card with no populated extra properties leaves no empty metadata row', async (t) => {
	const { app, host } = await setup(t);
	const rows = [paper({ 'note.topic': '', 'note.category': null, 'note.slides': null })];
	const { view } = mount(host, app, rows, {
		layout: 'cards',
		order: ['title', 'topic', 'category', 'year', 'slides'],
		actions,
	});
	for (const layout of ['Cards', 'Gallery']) {
		find(host, 'button[aria-label=' + layout + ']').click();
		const item = find(host, '.vk-item');
		assert.equal(item.querySelector('.vk-meta, .vk-actions, .vk-property'), null);
		assert.equal(item.textContent, 'Universal coding');
	}
	view.unload();
});

test('the five selected properties appear in native order with their values and no default columns', async (t) => {
	const { app, host } = await setup(t);
	const raw = {
		preset: 'index',
		order: ['file.name', 'slides', 'status', 'title', 'year'],
		pageSize: 6,
		tabs: true,
	};
	const rows = [paper({ 'note.year': 2012 }), entry('No slides', { 'note.year': 0 })];
	const { view, update } = mount(host, app, rows, raw);
	const headers = () => [...host.querySelectorAll('.vk-columns > span')].map((el) => el.dataset.property);
	const order = ['file.name', 'note.slides', 'note.status', 'note.title', 'note.year'];
	assert.deepEqual(headers(), order);
	for (const item of items(host)) {
		assert.deepEqual(
			[...find(item, '.vk-body').children].map((el) => el.dataset.property),
			order,
		);
		assert.equal(item.querySelector('.vk-description'), null);
		assert.equal(item.querySelectorAll('.vk-body .vk-icon').length, 1);
		find(item, '[data-property="file.name"] .vk-icon');
	}
	const [first, second] = items(host);
	find(first, '.vk-icon.vk-tint svg[data-icon$="book-open"]');
	find(second, '.vk-icon.vk-tint svg[data-icon$="file-text"]');
	assert.equal(find(first, '.vk-icon').style.getPropertyValue('--vk-ink'), '#527eac');
	assert.equal(find(first, '[data-property="file.name"] a').textContent, 'Research note');
	assert.equal(find(first, '[data-property="note.slides"] a').dataset.href, 'Talks/Coding');
	assert.equal(find(first, '.vk-status').textContent, 'Draft');
	assert.equal(find(first, '.vk-title').textContent, 'Universal coding');
	assert.equal(find(first, '[data-property="note.year"] .vk-property-value').textContent, '2012');
	assert.equal(find(second, '[data-property="note.slides"] .vk-property-value').textContent, '—');
	assert.equal(find(second, '[data-property="note.year"] .vk-property-value').textContent, '0');
	raw.order = ['year', 'title', 'icon', 'slides'];
	update(rows);
	assert.deepEqual(headers(), ['note.year', 'note.title', 'note.icon', 'note.slides']);
	assert.equal(items(host)[0].querySelectorAll('.vk-icon').length, 1);
	find(items(host)[0], '[data-property="note.icon"] .vk-icon');
	view.unload();
});

test('List preserves raw cover and action columns even with images disabled and across layout switches', async (t) => {
	const { app, host, resources } = await setup(t);
	const { view } = mount(host, app, [paper()], {
		order: ['pdf', 'title', 'cover', 'slides'],
		actions,
		showCover: false,
		layout: 'list',
	});
	const cells = () => [...find(host, '.vk-list .vk-body').children].map((el) => el.dataset.property);
	const expected = ['note.pdf', 'note.title', 'note.cover', 'note.slides'];
	assert.deepEqual(cells(), expected);
	assert.equal(find(host, '.vk-body [data-property="note.pdf"] a').href, 'https://example.org/paper.pdf');
	assert.equal(find(host, '.vk-body [data-property="note.cover"] a').dataset.href, 'Covers/chart.png');
	assert.equal(host.querySelector('.vk-actions'), null);
	find(host, 'button[aria-label=Cards]').click();
	assert.equal(find(host, '.vk-actions').textContent, 'PDFSlides');
	find(host, 'button[aria-label=List]').click();
	assert.deepEqual(cells(), expected);
	assert.deepEqual(resources, []);
	change(find(host, 'input[type=search]'), 'chart.png', 'input');
	assert.equal(items(host).length, 1);
	view.unload();
});

test('cover alone and arbitrary mixed property types are real selections', async (t) => {
	const { app, host } = await setup(t);
	const rows = [paper({ 'note.是否完成': false, 'note.关键词': ['entropy', 'coding'], 'formula.分数': 0 })];
	const raw = { order: ['cover'], layout: 'list', labels: { 'note.关键词': '检索词' } };
	const { view, update } = mount(host, app, rows, raw);
	assert.equal(find(host, '.vk-property-value').textContent, 'Covers/chart.png');
	raw.order = ['关键词', '是否完成', 'formula.分数', 'file.path', 'color', 'category', 'topic'];
	update(rows);
	assert.equal(find(host, '.vk-columns').childElementCount, 7);
	assert.equal(find(host, '.vk-columns [data-property="note.关键词"]').textContent, '检索词');
	assert.equal(host.querySelector('.vk-property-label'), null);
	assert.deepEqual(
		[...host.querySelectorAll('.vk-property-value')].map((el) => el.textContent),
		['entropy,coding', 'false', '0', 'Library/Research note.md', '#527eac', 'Papers', 'Compression'],
	);
	for (const layout of ['Cards', 'Gallery']) {
		find(host, 'button[aria-label=' + layout + ']').click();
		assert.equal(extras(host).length, 7);
		assert.equal(find(host, '.vk-item').querySelector('.vk-icon, .vk-title, .vk-description'), null);
	}
	view.unload();
});

test('Properties controls all three layouts, including after local layout switches', async (t) => {
	const { app, host, resources, opened } = await setup(t);
	const { view, options } = mount(host, app, [paper()], {
		layout: 'list',
		order: ['icon', 'title', 'description'],
		linkField: 'note.target',
		actions,
	});
	const controls = options.flatMap((o) => (o.type === 'group' ? o.items : [o]));
	const follow = controls.find((o) => o.key === 'followProperties');
	assert.equal(follow?.type, 'toggle');
	assert.equal(follow.default, true);
	for (const layout of ['List', 'Gallery', 'Cards']) {
		find(host, 'button[aria-label="' + layout + '"]').click();
		const item = find(host, '.vk-' + layout.toLowerCase() + ' .vk-item');
		const glyph = find(item, '.vk-top .vk-icon');
		find(glyph, 'svg[data-icon$="book-open"]');
		assert.equal(glyph.style.getPropertyValue('--vk-ink'), '#527eac');
		assert.equal(find(item, '.vk-title').textContent, 'Universal coding');
		assert.equal(find(item, '.vk-description').textContent, 'Unknown distributions');
		assert.equal(item.querySelector('.vk-status, .vk-cover, .vk-actions, .vk-property'), null);
		assert.doesNotMatch(item.textContent, /Draft|Papers|#527eac|Topics\/Coding/);
	}
	assert.deepEqual(resources, []);
	find(host, 'a.vk-title').click();
	assert.equal(opened[0][0], 'Topics/Coding');
	view.unload();
});

test('the public getOrder result drives subsequent updates even without a raw order key', async (t) => {
	const { app, host } = await setup(t);
	const rows = [paper()];
	const { view, config, update } = mount(host, app, rows, { layout: 'list' });
	config.getOrder = () => ['note.description'];
	update(rows);
	const item = find(host, '.vk-item');
	assert.equal(find(item, '.vk-description').textContent, 'Unknown distributions');
	assert.equal(item.querySelector('.vk-title, .vk-icon, .vk-status'), null);
	config.getOrder = () => ['file.name'];
	update(rows);
	assert.deepEqual(titles(host), ['Research note']);
	find(host, '.vk-item .vk-name-cell .vk-icon');
	assert.equal(find(host, '.vk-item').querySelector('.vk-status, .vk-description'), null);
	view.unload();
});

test('mapped note, formula and file fields use the selected IDs, with a file-name fallback', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		paper({ 'formula.Caption': 'Short name', 'file.folder': 'Library' }),
		entry('No formula', { 'file.folder': 'Archive' }),
	];
	const settings = {
		titleField: 'formula.Caption',
		descriptionField: 'file.folder',
		statusField: 'note.stage',
		order: ['formula.Caption', 'file.folder'],
	};
	const { view, update } = mount(host, app, rows, settings);
	assert.deepEqual(titles(host), ['Short name', 'No formula']);
	assert.deepEqual(
		items(host).map((item) => find(item, '.vk-description').textContent),
		['Library', 'Archive'],
	);
	assert.deepEqual(extras(host), []);
	settings.order = ['file.name'];
	update(rows);
	assert.deepEqual(titles(host), ['Research note', 'No formula']);
	assert.equal(host.querySelector('.vk-description'), null);
	view.unload();
});

test('card metadata keeps labels in hints and preserves literal values through reordering', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		paper({ 'formula.Score': 0, 'file.folder': 'Library', 'note.topic': '<b>Compression</b>' }),
	];
	const settings = {
		order: ['title', 'topic', 'formula.Score', 'file.folder'],
		labels: { 'note.topic': '研究主题', 'formula.Score': 'Rating' },
	};
	const { view, update } = mount(host, app, rows, settings);
	assert.deepEqual(extras(host), ['note.topic', 'formula.Score', 'file.folder']);
	const topic = find(host, '.vk-property[data-property="note.topic"]');
	const hint = (cell) => [cell.title, cell.getAttribute('aria-label')].join(' ');
	assert.match(hint(topic), /研究主题/);
	assert.equal(topic.textContent, '<b>Compression</b>');
	assert.equal(topic.querySelector('b'), null);
	const score = find(host, '.vk-property[data-property="formula.Score"]');
	assert.match(hint(score), /Rating/);
	assert.equal(score.textContent, '0');
	assert.match(find(host, '.vk-property[data-property="file.folder"]').textContent, /Library/);
	settings.order = ['title', 'formula.Score', 'topic'];
	update(rows);
	assert.deepEqual(extras(host), ['formula.Score', 'note.topic']);
	view.unload();
});

test('selected extra values participate in default search while unselected values do not', async (t) => {
	const { app, host } = await setup(t);
	const { view } = mount(host, app, [paper(), entry('Other')], { order: ['title', 'note.topic'] });
	const search = find(host, 'input[type="search"]');
	change(search, 'compression', 'input');
	assert.deepEqual(titles(host), ['Universal coding']);
	change(search, 'unknown distributions', 'input');
	assert.equal(items(host).length, 0);
	view.unload();
});

test('List respects column moves, with an explicitly selected filename separate from the mapped title', async (t) => {
	const { app, host } = await setup(t);
	const rows = [paper()];
	const settings = { layout: 'list', order: ['title', 'status', 'file.name', 'description'] };
	const { view, update } = mount(host, app, rows, settings);
	const cells = () =>
		[
			...find(host, '.vk-list .vk-item').querySelectorAll(
				'.vk-name, .vk-description, .vk-status, .vk-property',
			),
		].map((cell) => (cell.classList.contains('vk-filename') ? 'vk-filename' : cell.classList[0]));
	assert.deepEqual(cells(), ['vk-title', 'vk-status', 'vk-filename', 'vk-description']);
	assert.deepEqual(titles(host), ['Universal coding']);
	assert.match(find(host, '[data-property="file.name"] .vk-filename').textContent, /Research note/);
	find(host, '[data-property="note.title"] .vk-icon');
	assert.equal(find(host, '.vk-item').querySelectorAll('.vk-icon').length, 1);
	settings.order = ['description', 'title', 'topic'];
	update(rows);
	assert.deepEqual(cells(), ['vk-description', 'vk-title', 'vk-property']);
	assert.equal(host.querySelector('select[aria-label="Sort"] option[value="status-asc"]'), null);
	view.unload();
});

test('selecting cover and individual actions reveals only those roles', async (t) => {
	const { app, host, resources } = await setup(t);
	const rows = [paper()];
	const settings = { layout: 'gallery', order: ['note.title', 'cover', 'pdf'], actions };
	const { view, update } = mount(host, app, rows, settings);
	find(host, '.vk-item img.vk-cover');
	assert.deepEqual(resources, ['Covers/chart.png']);
	assert.equal(find(host, '.vk-actions').textContent, 'PDF');
	assert.deepEqual(extras(host), []);
	settings.order = ['note.title', 'note.slides', 'note.status'];
	update(rows);
	assert.equal(find(host, '.vk-status').textContent, 'Draft');
	assert.equal(find(host, '.vk-actions').textContent, 'Slides');
	assert.equal(host.querySelector('.vk-cover'), null);
	assert.deepEqual(resources, ['Covers/chart.png']);
	view.unload();
});

test('explicitly empty order offers guidance and can recover by selecting a property', async (t) => {
	const { app, host } = await setup(t);
	const rows = [paper()];
	const settings = { order: [] };
	const { view, update } = mount(host, app, rows, settings);
	assert.equal(items(host).length, 0);
	assert.match(find(host, '.vk-empty').textContent, /属性|propert/i);
	settings.order = ['title'];
	update(rows);
	assert.equal(host.querySelector('.vk-empty'), null);
	assert.deepEqual(titles(host), ['Universal coding']);
	view.unload();
});

test('legacy mappings remain available when Follow properties is off', async (t) => {
	const { app, host } = await setup(t);
	const rows = [paper()];
	const settings = { actions, followProperties: false };
	const { view, update } = mount(host, app, rows, settings);
	for (const patch of [{}, { order: ['file.name'], followProperties: false }]) {
		Object.assign(settings, patch);
		update(rows);
		assert.deepEqual(titles(host), ['Universal coding']);
		for (const selector of [
			'.vk-top .vk-icon',
			'.vk-status',
			'.vk-cover',
			'.vk-description',
			'.vk-actions',
		]) {
			find(host, selector);
		}
	}
	settings.followProperties = true;
	update(rows);
	assert.deepEqual(titles(host), ['Research note']);
	find(host, '.vk-item .vk-icon');
	assert.equal(host.querySelector('.vk-cover, .vk-status, .vk-description, .vk-actions'), null);
	view.unload();
});

test('hidden properties can drive explicit searches, filters, sorting and tabs without leaking into rows', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		paper({ 'note.title': 'One', 'note.status': 'Read', 'note.year': 2020 }),
		paper({
			'note.title': 'Two',
			'note.status': 'Draft',
			'note.category': 'Projects',
			'note.year': 2022,
		}),
		paper({ 'note.title': 'Three', 'note.year': 1980 }),
	];
	const { view } = mount(host, app, rows, {
		order: ['note.title'],
		tabs: true,
		searchFields: 'note.status',
		extraFilters: '[{"field":"note.year","op":"gte","value":"2000"}]',
	});
	assert.deepEqual(titles(host), ['One', 'Two']);
	change(find(host, 'select[aria-label="Sort"]'), 'status-asc');
	assert.deepEqual(titles(host), ['Two', 'One']);
	change(find(host, 'input[type="search"]'), 'Draft', 'input');
	assert.deepEqual(titles(host), ['Two']);
	assert.equal(items(host)[0].textContent, 'Two');
	change(find(host, 'input[type="search"]'), '', 'input');
	find(host, '.vk-tabs [data-category="Papers"]').click();
	assert.deepEqual(titles(host), ['One']);
	assert.equal(items(host)[0].textContent, 'One');
	view.unload();
});

test('hidden unused properties are not fetched just because they are mapped', async (t) => {
	const { app, host } = await setup(t);
	const row = paper();
	const { view } = mount(host, app, [row], {
		order: ['title'],
		descriptionField: 'file.backlinks',
		iconField: 'formula.Symbol',
		colorField: 'formula.Ink',
		titleIcons: false,
		coverField: 'file.embeds',
		actions: 'Source=formula.Repository',
		showControls: false,
	});
	assert.deepEqual(titles(host), ['Universal coding']);
	for (const id of [
		'file.backlinks',
		'formula.Symbol',
		'formula.Ink',
		'file.embeds',
		'formula.Repository',
	]) {
		assert.ok(!row.reads.includes(id), 'Unexpected read of ' + id);
	}
	view.unload();
});

test('one native property is read once even with short names, search and action aliases', async (t) => {
	const { app, host } = await setup(t);
	const row = paper();
	const { view } = mount(host, app, [row], {
		order: ['title', 'topic', 'pdf'],
		actions: 'PDF=pdf',
		searchFields: 'note.pdf,topic,note.topic',
	});
	for (const id of ['note.pdf', 'note.topic'])
		assert.equal(row.reads.filter((key) => key === id).length, 1);
	assert.match(find(host, '.vk-action').textContent, /PDF/);
	view.unload();
});

test('switching Follow properties changes the data source without changing the standard list cells', async (t) => {
	const { app, host } = await setup(t);
	const settings = {
		layout: 'list',
		followProperties: false,
		order: ['title', 'status', 'description'],
		labels: { 'note.status': '进度' },
	};
	const rows = [paper()];
	const { view, update, options } = mount(host, app, rows, settings);
	const controls = options.flatMap((o) => (o.type === 'group' ? o.items : [o]));
	assert.equal(controls.find((option) => option.key === 'titleIcons').default, true);
	assert.equal(controls.find((option) => option.key === 'listHeaders').default, 'auto');
	const original = find(host, '.vk-list').outerHTML;
	for (const follow of [true, false, true]) {
		settings.followProperties = follow;
		update(rows);
		assert.equal(find(host, '.vk-list').outerHTML, original);
		assert.equal(host.querySelector('.vk-columns'), null);
	}
	settings.listHeaders = 'show';
	update(rows);
	assert.equal(find(host, '.vk-columns').childElementCount, 3);
	assert.equal(find(host, '.vk-columns [data-property="note.status"]').textContent, '进度');
	settings.listHeaders = 'hide';
	settings.order.push('topic');
	update(rows);
	assert.equal(host.querySelector('.vk-columns'), null);
	assert.equal(find(host, '.vk-property-value').textContent, 'Compression');
	view.unload();
});

test('icon and color mappings decorate names but do not add hidden fields to search, sorting or pure data rows', async (t) => {
	const { app, host } = await setup(t);
	const row = paper({ 'formula.Symbol': 'brain', 'note.配色': '#126aff' });
	const settings = {
		layout: 'list',
		iconField: 'formula.Symbol',
		colorField: '配色',
		order: ['title'],
		tint: false,
	};
	const { view, update } = mount(host, app, [row], settings);
	for (const layout of ['List', 'Cards', 'Gallery']) {
		find(host, 'button[aria-label=' + layout + ']').click();
		const icon = find(host, '.vk-item .vk-icon');
		assert.equal(icon.style.getPropertyValue('--vk-ink'), '#126aff');
		find(icon, 'svg[data-icon$="brain"]');
		assert.equal(icon.classList.contains('vk-tint'), false);
	}
	assert.equal(row.reads.filter((key) => key === 'formula.Symbol').length, 1);
	assert.equal(row.reads.filter((key) => key === 'note.配色').length, 1);
	assert.equal(host.querySelector('option[value="formula.Symbol-asc"]'), null);
	const search = find(host, 'input[type=search]');
	change(search, 'brain', 'input');
	assert.equal(items(host).length, 0);
	change(search, '', 'input');
	const pure = paper();
	settings.order = ['topic'];
	update([pure]);
	assert.equal(host.querySelector('.vk-item .vk-icon, .vk-item .vk-title'), null);
	assert.ok(!pure.reads.includes('formula.Symbol') && !pure.reads.includes('note.配色'));
	view.unload();
});

test('the first name carries the decoration while each name keeps its link target', async (t) => {
	const { app, host, opened } = await setup(t);
	const rows = [paper()];
	const settings = { layout: 'list', order: ['file.name', 'title'], linkField: 'note.target' };
	const { view, update } = mount(host, app, rows, settings);
	find(host, '[data-property="file.name"] .vk-icon');
	find(host, '.vk-filename').click();
	find(host, '.vk-title').click();
	assert.deepEqual(
		opened.map(([path]) => path),
		['Library/Research note.md', 'Topics/Coding'],
	);
	settings.order = ['title', 'file.name'];
	update(rows);
	find(host, '[data-property="note.title"] .vk-icon');
	assert.equal(find(host, '.vk-body').querySelectorAll('.vk-icon').length, 1);
	view.unload();
});

test('Title icons opts out of decoration in either mode while an explicit icon column remains visible', async (t) => {
	const { app, host } = await setup(t);
	const settings = { layout: 'list', titleIcons: false, order: ['title'] };
	const { view, update } = mount(host, app, [paper()], settings);
	for (const follow of [false, true]) {
		settings.followProperties = follow;
		const row = paper();
		update([row]);
		assert.equal(host.querySelector('.vk-item .vk-icon'), null);
		assert.ok(!row.reads.includes('note.icon') && !row.reads.includes('note.color'));
	}
	settings.order = ['icon'];
	update([paper()]);
	find(host, '.vk-icon-link .vk-icon.vk-tint');
	assert.equal(host.querySelector('.vk-title'), null);
	settings.order = ['title', 'icon'];
	update([paper()]);
	assert.equal(find(host, '.vk-item').querySelectorAll('.vk-icon').length, 1);
	find(host, '[data-property="note.icon"] .vk-icon');
	view.unload();
});

test('changing visible fields preserves a local List layout, resets a removed sort and keeps the search', async (t) => {
	const { app, host } = await setup(t);
	const rows = [
		paper({ 'note.read-count': 3 }),
		entry('Another', { 'note.title': 'Coding B', 'note.read-count': 12 }),
	];
	const settings = { layout: 'gallery', order: ['title', 'read-count', 'status'] };
	const { view, update } = mount(host, app, rows, settings);
	find(host, 'button[aria-label=List]').click();
	change(find(host, 'input[type=search]'), 'coding', 'input');
	change(find(host, 'select[aria-label=Sort]'), 'note.read-count-desc');
	assert.deepEqual(titles(host), ['Coding B', 'Universal coding']);
	settings.order = ['title', 'description'];
	update(rows);
	find(host, '.vk-list.vk-ordered');
	assert.equal(find(host, 'input[type=search]').value, 'coding');
	assert.equal(find(host, 'select[aria-label=Sort]').value, 'default');
	assert.equal(host.querySelector('.vk-status, .vk-property, .vk-toggle'), null);
	view.unload();
});
