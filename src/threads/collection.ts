import { type App, Modal, Notice, type Menu } from 'obsidian';
import { applyLayout, button, dropdown, el, heading, icon } from '../ui';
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
	threadOptionIcons,
	inThreadInbox,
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
		'「新项目」可建项目目录或单篇笔记。配置收件箱后可直接存入其中。点「…」在同一目录新建分支，用目录筛选查看相关线程。',
	);
	el(
		body,
		'p',
		'',
		'点状态标注投入频率或暂停原因。点阶段简述卡在哪里。点铅笔写下一步，点随记保留观察，点旗帜记里程碑。三类记录分别保留最新一条。',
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
		'点文件夹查看项目文件。主笔记可收录子目录，普通单篇与收件箱线程仅显示手动关联。属性名与默认值不同时，在「科研字段与快捷入口」中指定。',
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
	private state!: BrowseState & { status: string; stage: string; folder: string };
	private count!: HTMLElement;
	private out!: HTMLElement;
	private search!: HTMLInputElement;
	private tabs!: HTMLElement;
	private folder!: HTMLSelectElement;
	private stage!: HTMLSelectElement;
	private inboxWarning!: HTMLElement;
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
		this.refreshFilters();
		this.draw();
	}
	createThread(beside?: string) {
		const { options, state } = this;
		const t = options.thread;
		this.showModal(
			threadCreate(
				this.app,
				options,
				(file, fm, body) => {
					if (this.options !== options || !this.original) return;
					if (
						t.source === 'folder' &&
						(t.folder === '/' ||
							file.path.startsWith(t.folder + '/') ||
							inThreadInbox(t, file.path))
					) {
						const row = threadFromFile(this.app, options, file, null, fm);
						if (row && !this.rows.some((r) => r.sourcePath === file.path)) {
							setJournal(row, threadJournal(body, t));
							this.rows = threadSources([row, ...this.rows], options);
							if (state.status && state.status !== row.status) state.status = '';
							state.stage = state.query = this.search.value = '';
							if (state.folder && state.folder !== (row.folder || '/')) state.folder = '';
							this.refreshFilters();
							this.changePage(1);
						}
					}
					new Notice('已创建 · ' + file.path);
				},
				beside,
			),
		);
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
				folder: '',
			};
			this.mount();
		}
		this.refreshFilters();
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
					this.createThread();
				},
				'plus',
			);
			create.classList.add('vk-thread-new');
			el(create, 'span', '', '新项目');
		}
		if (options.description) el(root, 'div', 'vk-subtitle', options.description);
		this.inboxWarning = el(root, 'div', 'vk-hint');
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
		this.folder = dropdown(switches, '项目目录', {}, '', (v) => {
			state.folder = v;
			this.folder.title = v || '全部目录';
			this.changePage(1);
		});
		this.folder.classList.add('vk-folder-filter');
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
	refreshFilters() {
		this.options.thread.domainOptions = [
			...new Set([...this.original!.thread.domainOptions, ...this.rows.flatMap((row) => row.domains)]),
		];
		const t = this.options.thread;
		const missingInbox =
			t.source !== 'query' && t.inboxFolder && !this.app.vault.getFolderByPath(t.inboxFolder);
		this.inboxWarning.hidden = !missingInbox;
		this.inboxWarning.textContent = missingInbox ? '未找到收件箱目录，请检查路径 · ' + t.inboxFolder : '';
		const folders = new Set(this.rows.map((r) => r.folder || '/'));
		this.folder.hidden = t.source === 'query' || folders.size < 2;
		if (this.folder.hidden || !folders.has(this.state.folder)) this.state.folder = '';
		this.folder.replaceChildren();
		el(this.folder, 'option', '', '全部目录').value = '';
		for (const path of [...folders].sort()) el(this.folder, 'option', '', path).value = path;
		this.folder.value = this.state.folder;
		this.folder.title = this.state.folder || '全部目录';

		// 阶段是开放文本，仅列出实际出现的值。
		const labels = new Map(t.stages.map((s) => [s.id, s.label]));
		const choices = new Map<string, string>();
		for (const { stage } of this.rows) if (stage) choices.set(stage, labels.get(stage) ?? stage);
		if (!choices.has(this.state.stage)) this.state.stage = '';
		this.stage.replaceChildren();
		el(this.stage, 'option', '', 'All stages').value = '';
		for (const [id, label] of choices) el(this.stage, 'option', '', label).value = id;
		this.stage.value = this.state.stage;
	}
	draw() {
		const { options, state, tabs } = this;
		const t = options.thread;
		const scoped = state.folder ? this.rows.filter((r) => (r.folder || '/') === state.folder) : this.rows;
		const selected = selectRows(scoped, state, options).filter(
			(r) => !state.stage || state.stage === r.stage,
		);
		const counts = new Map<string, number>();
		for (const r of selected) counts.set(r.status, (counts.get(r.status) || 0) + 1);
		this.count.textContent = selected.length + (selected.length === 1 ? ' thread' : ' threads');
		tabs.replaceChildren();
		const visible = new Set(['', ...t.tabs]);
		if (state.status) visible.add(state.status);
		for (const id of visible) {
			const choice = t.statuses.find((s) => s.id === id);
			const name = id ? choice?.label || id : 'All';
			const count = id ? counts.get(id) || 0 : selected.length;
			const b = button(tabs, name + ' ' + count, () => {
				state.status = id;
				this.changePage(1);
			});
			if (id) b.prepend(icon(b, threadOptionIcons.get(id) || 'circle', choice?.color));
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
			fullSearch || options.filters.some((f) => usesJournal(f.field)) ? scoped : page.items,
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
