import { type App, Modal, Notice, type Menu } from 'obsidian';
import { applyLayout, button, dropdown, el, heading } from '../ui';
import { pagination } from '../collection';
import { selectRows, selectPage, type BrowseState } from '../controls';
import type { Raw } from '../config';
import { JournalReader, setJournal } from './reader';
import { threadCard } from './card';
import { threadCreate } from './editing';
import { threadJournal } from './journal';
import {
	type ThreadRow,
	type ThreadOptions,
	type ThreadConfig,
	threadFromFile,
	threadRow,
	threadSources,
} from './model';

function threadGuide(app: App, t: ThreadConfig) {
	const modal = new Modal(app);
	modal.setTitle('Research Threads · 使用说明');
	modal.modalEl.classList.add('viewkit', 'vk-thread-editor');
	const body = el(modal.contentEl, 'div', 'vk-thread-guide');
	el(
		body,
		'p',
		'',
		'点「新项目」建立项目文件夹和 README。点卡片标题打开主笔记，点状态或阶段切换选项。「…」中可以统一编辑项目属性。',
	);
	el(
		body,
		'p',
		'',
		'研究过程中点「随记」，记录发现和下次的切入点。点旗帜记里程碑。记录按顺序追加，卡片显示最后一条。',
	);
	el(
		body,
		'pre',
		'',
		[
			'## ' + (t.logHeading || '研究记录'),
			'- 2026-12-19 16:20 · 已复现基线，短窗口在突变后恢复更快。',
			'  - 继续：打开 [[对照实验]]，比较稳定区间的误差。',
			'',
			'## 里程碑',
			'- [x] 2026-12-19 · 完成基线复现',
			'',
			'## 相关文件',
			'- [[2 Areas/统计学习/滑动平均]]',
		].join('\n'),
	);
	el(
		body,
		'p',
		'',
		'点文件夹查看项目文件。默认收录子目录，勾选外部文件后保存双链。属性名与默认值不同时，在「科研字段与快捷入口」中指定。',
	);
	el(
		body,
		'p',
		'vk-hint',
		'组件设置中可更改主笔记识别、新建结构、文件范围和字段显示长度。预览与 Dataview 查询只读。',
	);
	button(body, '关闭', () => modal.close());
	modal.open();
	return modal;
}
export class ThreadCollection {
	private rows: ThreadRow[] = [];
	private original?: ThreadOptions;
	options!: ThreadOptions;
	private state!: BrowseState & { status: string; stage: string };
	private count!: HTMLElement;
	private out!: HTMLElement;
	private search!: HTMLInputElement;
	private tabs!: HTMLElement;
	private stage!: HTMLSelectElement;
	private layoutButtons: HTMLButtonElement[] = [];
	private reader: JournalReader;
	private menu?: Menu;
	private modal?: Modal;
	constructor(
		readonly app: App,
		private root: HTMLElement,
	) {
		this.reader = new JournalReader(app, () => this.draw());
	}
	showMenu(menu: Menu, trigger: HTMLElement) {
		this.menu?.hide();
		this.menu = menu;
		const box = trigger.getBoundingClientRect();
		menu.showAtPosition({ x: box.left, y: box.bottom });
	}
	showModal(modal: Modal | undefined | Promise<Modal | undefined>) {
		const current = this.options;
		void Promise.resolve(modal)
			.then((dialog) => {
				if (!dialog) return;
				if (this.options !== current || !this.original) dialog.close();
				else this.modal = dialog;
			})
			.catch(() => new Notice('无法打开项目窗口。'));
	}
	private changePage(page: number) {
		this.state.page = page;
		this.draw();
	}
	applyJournal(row: ThreadRow, raw: string) {
		const current = this.rows.find((r) => r.file === row.file && r.sourcePath === row.sourcePath);
		if (!current) return;
		setJournal(current, threadJournal(raw, this.options.thread));
		this.draw();
	}
	applyProps(row: ThreadRow, fm: Raw) {
		const index = this.rows.indexOf(row);
		if (index < 0 || !row.logTarget || row.file?.path !== row.sourcePath) return;
		const next = threadRow(this.app, this.options, fm, row.file, { getValue: (id) => row.values[id] });
		if (row.journal) setJournal(next, row.journal);
		Object.assign(row, next);
		this.refreshStages();
		this.draw();
	}
	update(rows: ThreadRow[], options: ThreadOptions) {
		const prev = this.original;
		const t = options.thread;
		this.rows = rows;
		this.reader.reset(t);
		if (JSON.stringify(prev) !== JSON.stringify(options)) {
			this.options = {
				...options,
				thread: { ...t },
				layout: prev?.layout === options.layout ? this.options.layout : options.layout,
			};
			this.original = options;
			this.state = {
				pageSize: options.pageSize,
				page: 1,
				query: '',
				sort: 'default',
				status: t.initial,
				stage: '',
			};
			this.mount();
		}
		this.refreshStages();
		this.draw();
	}
	mount() {
		const { root, options, state } = this;
		const t = options.thread;
		root.replaceChildren();
		root.classList.add('vk-threads');
		root.dataset.compact = String(options.density === 'compact');
		applyLayout(root, options.density, options.columns, options.ratio);
		const head = heading(root, options.heading || 'Research Threads', options.icon || 'git-branch');
		this.count = el(head, 'span', 'vk-count');
		this.count.setAttribute('aria-live', 'polite');
		button(
			head,
			'查看项目用法与正文格式',
			() => this.showModal(threadGuide(this.app, t)),
			'circle-help',
		).classList.add('vk-thread-help');
		if (!t.preview && t.source !== 'query') {
			const create = button(
				head,
				'新建项目',
				() => {
					this.showModal(
						threadCreate(this.app, options, (file, fm, body) => {
							if (this.options !== options || !this.original) return;
							if (
								t.source === 'folder' &&
								(t.folder === '/' || file.path.startsWith(t.folder + '/'))
							) {
								const row = threadFromFile(this.app, options, file, null, fm);
								if (row && !this.rows.some((r) => r.sourcePath === file.path)) {
									setJournal(row, threadJournal(body, t));
									this.rows = threadSources([row, ...this.rows], options);
									if (state.status && state.status !== row.status) state.status = '';
									state.stage = state.query = this.search.value = '';
									this.refreshStages();
									this.changePage(1);
								}
							}
							new Notice('已创建 · ' + file.path);
						}),
					);
				},
				'plus',
			);
			create.classList.add('vk-thread-new');
			el(create, 'span', '', '新项目');
		}
		if (options.description) el(root, 'div', 'vk-subtitle', options.description);
		const bar = el(root, 'div', 'vk-tools');
		bar.hidden = !options.showControls;
		this.search = el(bar, 'input', 'vk-search');
		this.search.type = 'search';
		this.search.placeholder = 'Search research threads…';
		this.search.setAttribute('aria-label', 'Search research threads');
		this.search.oninput = () => {
			state.query = this.search.value;
			this.changePage(1);
		};
		this.tabs = el(bar, 'div', 'vk-tabs');
		const switches = el(bar, 'div', 'vk-switches');
		const group = el(switches, 'div', 'vk-group');
		this.layoutButtons = (['cards', 'list'] as const).map((layout) =>
			button(group, layout === 'cards' ? 'Cards' : 'List', () => {
				options.layout = layout;
				this.draw();
			}),
		);
		this.stage = dropdown(switches, 'Stage', {}, '', (v) => {
			state.stage = v;
			this.changePage(1);
		});
		dropdown(
			switches,
			'Sort',
			{
				default: 'Default order',
				'title-asc': 'Title ↑',
				'title-desc': 'Title ↓',
				'stage-asc': 'Stage',
				'status-asc': 'Status',
			},
			state.sort,
			(v) => {
				state.sort = v;
				this.changePage(1);
			},
		);
		const sizes = [...new Set([4, 6, 12, 24, 48, state.pageSize])];
		dropdown(
			switches,
			'Page size',
			Object.fromEntries(sizes.map((n) => [n, n + ' / 页'])),
			String(state.pageSize),
			(v) => {
				state.pageSize = Number(v);
				this.changePage(1);
			},
		);
		this.out = el(root, 'div', 'vk-results');
	}
	refreshStages() {
		this.options.thread.domainOptions = [
			...new Set([...this.original!.thread.domainOptions, ...this.rows.flatMap((row) => row.domains)]),
		];
		const choices = new Map(this.options.thread.stages.map((s) => [s.id, s.label]));
		for (const { stage } of this.rows) if (stage && !choices.has(stage)) choices.set(stage, stage);
		if (!choices.has(this.state.stage)) this.state.stage = '';
		this.stage.replaceChildren();
		el(this.stage, 'option', '', 'All stages').value = '';
		for (const [id, label] of choices) el(this.stage, 'option', '', label).value = id;
		this.stage.value = this.state.stage;
	}
	draw() {
		const { options, state, tabs } = this;
		const t = options.thread;
		const selected = selectRows(this.rows, state, options).filter(
			(r) => !state.stage || state.stage === r.stage,
		);
		const counts = new Map<string, number>();
		for (const r of selected) counts.set(r.status, (counts.get(r.status) || 0) + 1);
		this.count.textContent = selected.length + (selected.length === 1 ? ' thread' : ' threads');
		tabs.replaceChildren();
		const visible = new Set(['', ...t.tabs]);
		if (counts.has('secondary') && !t.explicitTabs) visible.add('secondary');
		if (state.status) visible.add(state.status);
		for (const id of visible) {
			const name = id ? t.statuses.find((s) => s.id === id)?.label || id : 'All';
			const count = id ? counts.get(id) || 0 : selected.length;
			const b = button(tabs, name + ' ' + count, () => {
				state.status = id;
				this.changePage(1);
			});
			b.setAttribute('aria-pressed', String(id === state.status));
		}
		this.layoutButtons.forEach((b, i) =>
			b.setAttribute('aria-pressed', String(options.layout === (i ? 'list' : 'cards'))),
		);
		this.out.replaceChildren();
		const page = selectPage(
			state.status ? selected.filter((r) => r.status === state.status) : selected,
			state,
		);
		state.page = page.page;
		// 默认仅取当前页正文。用户在正文相关字段中检索时再扩展到其他候选项目。
		const usesJournal = (field: string) => ['resume', 'memo', 'milestone'].includes(field);
		const fullSearch = state.query.trim() && options.searchFields.some(usesJournal);
		this.reader.request(
			fullSearch || options.filters.some((f) => usesJournal(f.field)) ? this.rows : page.items,
		);
		if (!page.total) {
			el(
				this.out,
				'div',
				'vk-empty',
				this.rows.length
					? '没有匹配的线程，试试 All 或更换筛选条件。'
					: '暂无研究线程，请检查数据来源和 type 属性。',
			);
			return;
		}
		const grid = el(this.out, 'div', 'vk-grid vk-thread-grid');
		grid.dataset.layout = options.layout;
		for (const row of page.items) threadCard(this, grid, row);
		pagination(this.out, page, state.pageSize, (n) => this.changePage(n));
	}
	dispose() {
		this.reader.reset();
		this.menu?.hide();
		if (this.modal?.modalEl.isConnected) this.modal.close();
		this.original = undefined;
		this.rows = [];
		this.root.replaceChildren();
		this.root.classList.remove('vk-threads');
		delete this.root.dataset.compact;
	}
}
