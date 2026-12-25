// Test-only plugin. Installed in a new disposable vault, never bundled into ViewKit.
const { Plugin, apiVersion, MarkdownView } = require('obsidian');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shown = (root, selector) =>
	[...root.querySelectorAll(selector)].find((el) => el.getBoundingClientRect().width > 0);
async function until(check, reason) {
	for (let i = 0; i < 100; i++) {
		const value = check();
		if (value) return value;
		await delay(100);
	}
	throw new Error(reason);
}

module.exports = class ViewKitProbe extends Plugin {
	onload() {
		this.app.workspace.onLayoutReady(() => {
			window.vkDesktopProbe = this;
		});
		this.register(() => {
			delete window.vkDesktopProbe;
		});
	}

	async open(path, mode, selector) {
		const { workspace, vault } = this.app;
		if (!vault.getName().startsWith('ViewKitTest-')) throw new Error('Unexpected vault');
		const file = vault.getFileByPath(path);
		if (!file) throw new Error('Missing fixture ' + path);
		const leaf = (this.leaf = workspace.getLeaf('tab'));
		await leaf.openFile(file, { active: true, state: mode ? { mode, source: false } : {} });
		await workspace.revealLeaf(leaf);
		if (mode && (!(leaf.view instanceof MarkdownView) || leaf.view.getMode() !== mode)) {
			throw new Error('Wrong Markdown mode: ' + JSON.stringify(leaf.getViewState()));
		}
		if (mode === 'source') leaf.view.editor.setCursor({ line: 0, ch: 0 });
		const root = leaf.view.containerEl;
		await until(
			() => shown(root, selector),
			'No visible ' + selector + ' in ' + path + ' (' + mode + ')',
		);
		await delay(300);
		return {
			path,
			mode,
			apiVersion,
			theme: document.body.classList.contains('theme-dark') ? 'dark' : 'light',
		};
	}

	async checkFlow(narrow = false) {
		const root = this.leaf.view.containerEl;
		const flow = await until(() => shown(root, '.vk-flow[data-variant="flow"]'), 'Flow should render');
		const list = await until(() => shown(root, '.vk-flow[data-variant="list"]'), 'List should render');
		const pair = flow.querySelectorAll('.vk-flow-row')[1].children;
		const left = pair[0].getBoundingClientRect(),
			right = pair[1].getBoundingClientRect();
		if (
			flow.querySelectorAll('.vk-flow-separator svg').length !== 2 ||
			list.querySelector('.vk-flow-separator svg')
		)
			throw new Error('Wrong separators');
		if (narrow ? right.top < left.bottom : right.left < left.right)
			throw new Error('Comparison layout failed');
		for (const panel of [flow, list])
			if (panel.scrollWidth > panel.clientWidth + 2) throw new Error('Flow overflows');
		for (const img of list.querySelectorAll('img')) {
			img.scrollIntoView({ block: 'nearest' });
			await until(() => img.naturalWidth > 0, 'Image did not load');
			if (
				img.getBoundingClientRect().right >
				img.closest('.vk-flow-block').querySelector('.vk-flow-copy').getBoundingClientRect().left
			)
				throw new Error('Image must stay to the left');
		}
		if (list.querySelectorAll('img').length !== 2) throw new Error('Missing local thumbnail');
		flow.closest('.vk-canvas').scrollIntoView({ block: 'start', behavior: 'instant' });
		await delay(250);
	}

	async openFlowEditor() {
		const flow = shown(this.leaf.view.containerEl, '.vk-flow');
		flow.closest('.vk-embed').querySelector('[aria-label="编辑组件"]').click();
		const editor = await until(() => shown(document, '.vk-editor'), 'No flow editor');
		const style = editor.querySelector('[aria-label="图文样式"]');
		for (const variant of ['list', 'flow']) {
			style.value = variant;
			style.dispatchEvent(new Event('change'));
			await until(
				() =>
					editor.querySelector(
						'.vk-preview .vk-flow[data-variant="' +
							variant +
							'"] .vk-flow-row:nth-child(3) .vk-flow-block:nth-child(2)',
					),
				'Lost comparison',
			);
		}
		const blocks = editor.querySelectorAll('.vk-preview .vk-flow-row')[1].children;
		const left = blocks[0].getBoundingClientRect(),
			right = blocks[1].getBoundingClientRect();
		if (innerWidth > 1000 && right.left < left.right)
			throw new Error('Editor comparison stacked too early');
		await delay(300);
	}

	async checkThreads() {
		const root = shown(this.leaf.view.containerEl, '.vk-threads');
		await until(
			() =>
				root.querySelectorAll('.vk-thread').length === 5 && root.textContent.includes('核对第 6 步'),
			'Research journal did not load: ' + root.textContent.slice(0, 350),
		);
		if (root.querySelectorAll('.vk-thread-status svg').length !== 5)
			throw new Error('Missing status icons');
		const folders = root.querySelector('select[aria-label="项目目录"]');
		for (const [path, count] of [
			['Inbox', 1],
			['1 Projects/Demo/窗口更新规则', 2],
			['', 5],
		]) {
			folders.value = path;
			folders.dispatchEvent(new Event('change'));
			if (root.querySelectorAll('.vk-thread').length !== count)
				throw new Error('Wrong folder filter ' + path);
		}
		const layout = root.querySelector('[aria-label="List"]');
		layout.click();
		if (!root.querySelector('.vk-thread-grid[data-layout="list"]'))
			throw new Error('Thread List did not render');
		root.querySelector('[aria-label="Cards"]').click();
		await delay(200);
	}
	// 写入操作只允许在临时库的专属新建项目中执行。
	async writeThread() {
		const { vault } = this.app;
		if (!vault.getName().startsWith('ViewKitTest-')) throw new Error('Unexpected vault');
		const root = this.leaf.view.containerEl;
		const dialog = () => shown(document, '.vk-thread-editor');
		const save = async () => {
			const box = dialog();
			box.querySelector('.vk-save').click();
			await until(
				() => !box.isConnected || box.querySelector('.vk-error').textContent,
				'Save timed out',
			);
			if (box.isConnected) throw new Error(box.querySelector('.vk-error').textContent);
			await delay(230);
		};
		const current = () =>
			[...root.querySelectorAll('.vk-thread')].find(
				(node) => node.querySelector('.vk-thread-title')?.textContent === 'Probe project',
			);
		root.querySelector('.vk-thread-new').click();
		const name = dialog().querySelector('input');
		dialog().querySelector('input[name="project-resume"]').value = 'Run baseline';
		name.value = 'Probe project';
		name.dispatchEvent(new Event('input'));
		await save();
		const file = vault.getFileByPath('1 Projects/Demo/Probe project/README.md');
		if (!file || !current()) throw new Error('Missing project');
		current().querySelector('.vk-thread-status').click();
		dialog().querySelector('input[value="waiting"]').click();
		await save();
		current().querySelector('.vk-thread-stage').click();
		dialog().querySelector('input[name="project-stage"]').value = '需要核实第 4 组样本';
		await save();
		current().querySelector('[aria-label="新增随记"]').click();
		await until(dialog, 'No journal dialog');
		dialog().querySelector('textarea').value = 'Baseline checked';
		await save();
		if (!current().textContent.includes('Run baseline')) throw new Error('Memo displaced resume point');
		current().querySelector('.vk-thread-files').click();
		await until(dialog, 'No files dialog');
		dialog().querySelector('[aria-label="关联其他文件"]').click();
		const search = dialog().querySelector('input[type="search"]');
		search.value = 'Citation Key.md';
		search.dispatchEvent(new Event('input'));
		dialog().querySelector('input[aria-label="Citation Key.md"]').click();
		await save();
		const text = await vault.read(file);
		for (const fragment of [
			'status: waiting',
			'需要核实第 4 组样本',
			'Run baseline',
			'Baseline checked',
			'[[Citation Key]]',
			'# Probe project',
		])
			if (!text.includes(fragment)) throw new Error('Missing ' + fragment + ' in ' + text);
	}

	async addBranches() {
		const { vault } = this.app;
		if (!vault.getName().startsWith('ViewKitTest-')) throw new Error('Unexpected vault');
		const root = this.leaf.view.containerEl;
		const project = shown(root, '.vk-thread').closest('.vk-thread');
		if (!project.querySelector('.vk-thread-title').textContent.includes('Probe project'))
			throw new Error('Test project must be first');
		project.querySelector('.vk-thread-menu').click();
		const action = await until(
			() =>
				[...document.querySelectorAll('.menu-item')].find((item) =>
					item.textContent.includes('同目录新建线程'),
				),
			'Menu action missing',
		);
		action.click();
		for (const [name, mode, path] of [
			['Branch probe', 'note', '1 Projects/Demo/Probe project/Branch probe.md'],
			['Inbox probe', 'inbox', 'Inbox/Inbox probe.md'],
		]) {
			if (mode === 'inbox') shown(root, '.vk-thread-new').click();
			const form = await until(() => shown(document, '.vk-thread-editor'), 'Missing thread form');
			const choice = form.querySelector('select');
			if (mode === 'inbox') {
				choice.value = mode;
				choice.dispatchEvent(new Event('change'));
			}
			if (choice.value !== mode) throw new Error('Incorrect thread mode');
			const title = form.querySelector('input');
			title.value = name;
			title.dispatchEvent(new Event('input'));
			form.querySelector('[value="secondary"]').click();
			form.querySelector('.vk-save').click();
			const file = await until(() => vault.getFileByPath(path), 'Missing ' + path);
			if (!(await vault.read(file)).includes('status: secondary'))
				throw new Error('Wrong status in ' + path);
			await until(() => !form.isConnected, 'Dialog did not close');
			if (!root.textContent.includes(name)) throw new Error('Missing new thread in list');
		}
	}

	async clip(selector) {
		const el = shown(
			selector === '.vk-editor' || selector === '.vk-thread-editor'
				? document
				: this.leaf.view.containerEl,
			selector,
		);
		if (!el) throw new Error('Cannot capture ' + selector);
		el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
		await delay(200);
		const box = el.getBoundingClientRect();
		if (!box.width || !box.height) throw new Error('Invisible view ' + selector);
		const components = [...el.querySelectorAll('.viewkit')].filter((node) => node.offsetWidth > 0);
		const last = components.at(-1);
		const bottom =
			last && selector === '.markdown-preview-sizer'
				? last.getBoundingClientRect().bottom + 16
				: box.bottom;
		const list = selector === '.vk-bases';
		const menuBottom =
			shown(document, '.bases-toolbar-menu-item')?.parentElement?.getBoundingClientRect().bottom ?? 0;
		const x = Math.max(0, Math.floor(box.left) - 4);
		const y = Math.max(0, Math.floor(box.top) - (list ? 50 : 4));
		return {
			x,
			y,
			width: Math.min(innerWidth, Math.ceil(box.right) + 4) - x,
			height:
				Math.min(
					innerHeight,
					list
						? Math.ceil(
								Math.max(
									menuBottom + 58,
									el.querySelector('.vk-results').getBoundingClientRect().bottom,
								),
							) + 16
						: Math.ceil(bottom) + 4,
				) - y,
			scale: 1,
		};
	}

	async library() {
		const root = this.leaf.view.containerEl;
		const items = () => [...root.querySelectorAll('.viewkit .vk-item')];
		const text = () =>
			items()
				.map((el) => el.innerText)
				.join(' ');
		await until(
			() => items().length === 4 && text().includes('通用信源编码'),
			'Expected four cards in rank order',
		);
		await until(
			() => items().every((item) => item.querySelector('img')?.naturalWidth),
			'Cover images did not load',
		);
		const papers = shown(root, '.vk-tabs [data-category="Papers"]');
		if (!papers) throw new Error('Missing Papers tab');
		papers.click();
		await until(() => items().length === 3, 'Wrong tab count');
		shown(root, '.vk-tabs [data-category=""]').click();
		const first = text();
		root.querySelector('.viewkit button[aria-label="Next page"]').click();
		await until(() => items().length === 4 && text() !== first, 'Next page did not change');
		const input = root.querySelector('.viewkit input[type=search]');
		input.value = '通用信源编码';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await until(
			() => items().length === 1 && text().includes(input.value),
			'Search did not return the expected card',
		);
		return '4 covers loaded, page changed, search returned one card';
	}

	async properties() {
		const list = shown(this.leaf.view.containerEl, '.vk-ordered');
		const items = [...list.querySelectorAll('.vk-item')];
		if (
			items.length !== 10 ||
			items.some(
				(item) =>
					!item.querySelector('.vk-title') ||
					!item.querySelector('.vk-description') ||
					!item.querySelector('.vk-icon') ||
					item.querySelector('.vk-status,.vk-actions,.vk-property,.vk-cover'),
			)
		) {
			throw new Error('Expected title, description and icon only');
		}
		return 'Native list: 10 items, 3 selected fields';
	}

	// 对比浏览器实际排版，避免类名相同但继承了不同的主题字号或链接样式。
	listStyle() {
		const list = shown(this.leaf.view.containerEl, '.vk-ordered');
		const rows = [...list.querySelectorAll('.vk-body')];
		for (const row of rows) {
			if (
				row.querySelectorAll('.vk-icon').length !== 1 ||
				!row.querySelector('.vk-name-cell .vk-tint svg')
			)
				throw new Error('Expected one colored icon beside the name');
		}
		const row = rows[0];
		const font = (selector) => {
			const element = row.querySelector(selector);
			if (!element) return null;
			const style = getComputedStyle(element);
			return [
				style.fontFamily,
				style.fontSize,
				style.fontWeight,
				style.lineHeight,
				style.color,
				style.textDecorationLine,
			];
		};
		const glyph = row.querySelector('.vk-icon');
		const style = getComputedStyle(glyph);
		if (style.getPropertyValue('--vk-ink').trim() !== '#a07e45' || !glyph.offsetWidth)
			throw new Error('Context Tree Lab icon color did not come from the note');
		return {
			firstName: font('.vk-name'),
			title: font('.vk-title'),
			status: font('.vk-status'),
			description: font('.vk-description'),
			icon: [style.color, style.backgroundColor, glyph.offsetWidth, glyph.offsetHeight],
			height: row.offsetHeight,
			columns: getComputedStyle(row).gridTemplateColumns,
			header: !!shown(list, '.vk-columns'),
		};
	}

	// 复现用户的五列配置。表头和单元格均须可见，并且与源文件实际属性相符。
	async selectedProperties() {
		const list = shown(this.leaf.view.containerEl, '.vk-ordered');
		const expected = 'file.name,note.slides,note.status,note.title,note.year';
		const check = (parent) => {
			const cells = [...parent.children];
			const ids = cells.map((cell) => cell.dataset.property).join(',');
			if (ids !== expected || cells.some((cell) => !cell.offsetWidth || !cell.offsetHeight))
				throw new Error('Missing or hidden selected properties: ' + ids);
		};
		check(list.querySelector('.vk-columns'));
		const rows = [...list.querySelectorAll('.vk-item .vk-body')];
		if (rows.length !== 6) throw new Error('Expected exactly one page of six records');
		for (const row of rows) check(row);
		const input = this.leaf.view.containerEl.querySelector('.vk-search');
		input.value = 'simons.berkeley.edu';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		const row = await until(
			() => shown(this.leaf.view.containerEl, '.vk-ordered .vk-body'),
			'Missing slide link',
		);
		check(row);
		const text = [...row.children].map((c) => c.innerText.trim());
		if (
			text[0] !== 'Online Learning' ||
			!text[1].includes('simons.berkeley.edu') ||
			text[2] !== 'Insight' ||
			text[3] !== '信息论与在线学习' ||
			text[4] !== '2012' ||
			!row.querySelector('a[href^="https://simons.berkeley.edu"]')
		)
			throw new Error('Selected values mismatch ' + JSON.stringify(text));
		input.value = '';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		return text;
	}

	async narrowList() {
		const view = shown(this.leaf.view.containerEl, '.viewkit.vk-bases');
		view.style.width = '340px';
		await delay(150);
		const row = shown(view, '.vk-body');
		const icon = shown(row, '.vk-icon').getBoundingClientRect();
		const name = shown(row, '.vk-name').getBoundingClientRect();
		if (view.scrollWidth > view.clientWidth + 1) throw new Error('Narrow list overflow');
		const header = shown(view, '.vk-columns');
		if (header) this.alignedColumns(header);
		if (icon.right > name.left || icon.bottom <= name.top || name.bottom <= icon.top)
			throw new Error('Narrow list lost the icon beside its name');
		view.style.removeProperty('width');
		await delay(150);
	}

	alignedColumns(header) {
		const list = header.closest('.vk-list');
		const cells = [...header.children];
		for (const row of list.querySelectorAll('.vk-body')) {
			if (row.children.length !== cells.length) throw new Error('Column count mismatch');
			cells.forEach((label, index) => {
				const cell = row.children[index];
				const x = (el) => el.getBoundingClientRect().left;
				if (label.dataset.property !== cell.dataset.property || Math.abs(x(label) - x(cell)) > 1)
					throw new Error('Misaligned ' + label.dataset.property);
				if (!['none', 'normal'].includes(getComputedStyle(cell, '::before').content))
					throw new Error('Repeated label on ' + label.dataset.property);
			});
		}
	}

	alignedMobileList() {
		const view = shown(this.leaf.view.containerEl, '.vk-bases');
		if (view.scrollWidth > view.clientWidth + 1) throw new Error('Swipe moved the whole page');
		this.alignedColumns(shown(view, '.vk-columns'));
	}

	async detailsLayout(layout) {
		const root = this.leaf.view.containerEl;
		shown(root, '.vk-group button[aria-label="' + layout + '"]').click();
		await delay(200);
		const view = shown(root, '.vk-bases');
		const items = [...view.querySelectorAll('.vk-item')];
		if (
			items.length !== 4 ||
			view.querySelector('.vk-property-label') ||
			view.scrollWidth > view.clientWidth + 1
		)
			throw new Error('Missing records, repeated labels or view overflow');
		if (layout === 'List') {
			const header = shown(view, '.vk-columns');
			if (!header || header.children.length !== 9) throw new Error('Missing nine-column header');
			this.alignedColumns(header);
		} else {
			const meta = items[0].querySelector('.vk-meta');
			if (!meta || meta.childElementCount !== 5 || !items[1].querySelector('.vk-actions a'))
				throw new Error('Missing metadata or action');
			if (items.some((item) => item.scrollWidth > item.clientWidth + 1))
				throw new Error('Card overflow');
		}
		return [layout, 'record heights', items.map((item) => item.offsetHeight)];
	}

	propertyMenu() {
		const root = this.leaf.view.containerEl;
		const target = [...root.querySelectorAll('*')]
			.filter((n) => n.offsetWidth && /^(属性|Properties)$/.test(n.textContent.trim()))
			.at(-1);
		if (!target) throw new Error('Missing native Properties control');
		const rect = target.getBoundingClientRect();
		return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
	}

	// 仅测试探针操作原生菜单；发布插件只调用 BasesViewConfig 的公开接口。
	async propertyPoint(name, checkbox = true) {
		const label = await until(
			() =>
				[...document.querySelectorAll('.bases-toolbar-menu-item-name')].find(
					(n) => n.offsetWidth && n.innerText === name,
				),
			'Missing property ' + name,
		);
		const item = label.closest('.bases-toolbar-menu-item');
		const el = checkbox
			? item.querySelector('input')
			: item.querySelector('.bases-toolbar-menu-item-info-icon') || label;
		el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
		await delay(150);
		const box = el.getBoundingClientRect();
		return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
	}

	nativeNames() {
		return [...document.querySelectorAll('.bases-toolbar-menu-item')]
			.filter((n) => n.offsetWidth && n.querySelector('input')?.checked)
			.map((n) => n.innerText);
	}

	checkEmpty() {
		const root = this.leaf.view.containerEl;
		return {
			visible: this.nativeNames(),
			items: root.querySelectorAll('.vk-ordered .vk-item').length,
			message: root.querySelector('.vk-empty')?.textContent,
			text: root.querySelector('.vk-item')?.innerText,
		};
	}

	async verifyColumns(expected) {
		const list = shown(this.leaf.view.containerEl, '.vk-ordered');
		const order = () =>
			[...list.querySelectorAll('.vk-item:first-of-type .vk-body > [data-property]')]
				.map((cell) => cell.dataset.property)
				.join(',');
		await until(() => order() === expected, 'Wanted ' + expected + ', got ' + order());
		if (list.querySelectorAll('.vk-item').length !== 10)
			throw new Error('Selecting a field filtered rows');
		return order();
	}

	async narrow() {
		const view = shown(this.leaf.view.containerEl, '.viewkit.vk-bases');
		view.style.width = '340px';
		await delay(250);
		if (view.scrollWidth > view.clientWidth + 1) throw new Error('Narrow pane overflow');
		const cards = view.querySelectorAll('.vk-item');
		if (cards[0].offsetLeft !== cards[1].offsetLeft) throw new Error('Expected single column');
	}

	async checkComponents(types) {
		const root = this.leaf.view.containerEl;
		for (const type of types) {
			await until(() => shown(root, '.viewkit .vk-' + type), 'Missing component ' + type);
		}
		if (types.includes('metrics')) {
			const projects = shown(root, '.vk-bases');
			if (
				projects.querySelectorAll('.vk-item').length !== 3 ||
				projects.querySelector('.vk-pages') ||
				!projects.innerText.includes('MF+index')
			)
				throw new Error('Native view-level filter failed');
		}
		const branch = shown(root, '.vk-framework summary');
		if (branch) {
			branch.click();
			await until(
				() => shown(root, '.vk-framework details[open] .vk-branch'),
				'Hierarchy failed to expand',
			);
		}
		if (shown(root, '.vk-error')) throw new Error('Invalid component');
	}

	async dataview(enabled) {
		const root = this.leaf.view.containerEl;
		const count = (sel) => [...root.querySelectorAll(sel)].filter((el) => el.offsetWidth).length;
		if (!enabled) {
			await until(() => count('.viewkit .vk-error') === 3, 'Missing plugin not reported');
			return 'Dataview disabled, three local notices';
		}
		await until(() => count('.viewkit .vk-list .vk-item') === 4, 'Wrong TABLE count');
		await until(() => count('.viewkit .vk-cards .vk-item') === 3, 'Wrong LIST count');
		await until(() => count('.viewkit .vk-day:not([data-level="0"])') === 6, 'Wrong heatmap count');
		return 'Dataview TABLE + LIST + 6 heatmap dates';
	}

	async inline(enabled, mode) {
		const root = this.leaf.view.containerEl;
		const metrics = await until(() => shown(root, '.vk-metrics'), 'Metrics missing');
		const values = () => [...metrics.querySelectorAll('.vk-value')].map((el) => el.textContent);
		if (enabled) {
			await until(() => values().join(',') === '5,3,2018', 'Unexpected Dataview metric values');
		} else if (values()[0] !== '5' || metrics.querySelectorAll('.vk-metric-error').length !== 2) {
			throw new Error('A missing Dataview should leave manual values usable');
		}
		const key = 'Inline ' + mode;
		shown(root, '.vk-embed [aria-label="编辑组件"]').click();
		const field = await until(
			() => document.querySelector('.vk-editor input[name=heading]'),
			'No inline editor',
		);
		field.value = key;
		field.dispatchEvent(new Event('input', { bubbles: true }));
		document.querySelector('.vk-editor button.vk-save').click();
		await until(
			() =>
				shown(root, '.vk-navigation')?.closest('.vk-embed')?.querySelector('.vk-heading')
					?.innerText === key,
			'Inline edit not committed',
		);
		return 'Inline saved, metrics: ' + values().join(',');
	}

	async openPicker() {
		const editor = this.leaf.view.editor;
		editor.setCursor({ line: editor.lastLine(), ch: editor.getLine(editor.lastLine()).length });
		document.querySelector('.vk-create-ribbon').click();
		const modal = await until(
			() => document.querySelector('.vk-editor'),
			'Ribbon did not open the editor',
		);
		if (modal.querySelector('input[name=path]')) throw new Error('Inline creation requested a file');
		const picker = modal.querySelector('.vk-pick-icon');
		picker.click();
		await delay(300);
	}

	async openRibbon(enabled) {
		const modal = document.querySelector('.vk-editor');
		modal.querySelector('[data-type=metrics]').click();
		modal.querySelector('.vk-pick-icon').click();
		const search = modal.querySelector('.vk-icon-search');
		search.value = '阅读';
		search.dispatchEvent(new Event('input', { bubbles: true }));
		modal.querySelector('[data-icon=book-open]').click();
		modal.querySelector('.vk-pick-color').click();
		modal.querySelector('.vk-swatch[data-color=green]').click();
		const choice = modal.querySelector('[name=metricSource]');
		choice.value = 'query';
		choice.dispatchEvent(new Event('change', { bubbles: true }));
		modal.querySelector('.vk-test-metric').click();
		await until(
			() =>
				enabled
					? modal.querySelector('.vk-preview .vk-value')?.textContent === '10'
					: modal.querySelector('output')?.textContent.includes('Dataview'),
			'Metric preview failed',
		);
		if (modal.scrollWidth > modal.clientWidth + 1) throw new Error('Editor viewport overflow');
		const content = modal.querySelector('.vk-block-code').value;
		if (
			!content.startsWith('```viewkit') ||
			!content.includes('book-open') ||
			!content.includes('LIST FROM')
		)
			throw new Error('Code missing picker results');
	}

	async insertBlock() {
		const editor = this.leaf.view.editor;
		const original = editor.getValue();
		const count = this.app.vault.getFiles().length;
		const block = document.querySelector('.vk-block-code').value;
		document.querySelector('.vk-editor .vk-save').click();
		await until(() => editor.getValue().includes(block), 'Insert failed');
		if (!editor.getValue().startsWith(original) || this.app.vault.getFiles().length !== count)
			throw new Error('Inline insertion changed the wrong content');
	}

	async editComponent() {
		this.leaf.view.containerEl.querySelector('[aria-label="编辑组件"]').click();
		await until(
			() => document.querySelector('.vk-editor .vk-preview .vk-entry'),
			'Missing editor preview',
		);
	}

	async saveComponent() {
		const heading = document.querySelector('.vk-editor input[name="heading"]');
		heading.value = 'Test amendment';
		heading.dispatchEvent(new Event('input', { bubbles: true }));
		document.querySelector('.vk-editor .vk-save').click();
		await until(
			() => this.leaf.view.containerEl.querySelector('.vk-heading')?.innerText === heading.value,
			'Editor did not update file',
		);
	}

	async closeLeaf() {
		const roots = [...this.leaf.view.containerEl.querySelectorAll('.viewkit')];
		this.leaf.detach();
		this.leaf = null;
		await until(() => roots.every((el) => !el.isConnected), 'ViewKit stayed connected after close');
	}
};
