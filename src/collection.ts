import { hasOwnKey } from './compat';
import type { App } from 'obsidian';
import { layouts, type CollectionOptions } from './config';
import { rowCategories, selectPage, selectRows, sortChoices, type BrowseState } from './controls';
import type { Row } from './records';
import { matches } from './filters';
import { applyLayout, button, dropdown, el, heading } from './ui';
import { renderItems } from './collection-item';

export class Collection {
	private rows: Row[] = [];
	// 仅缓存当前筛选顺序。数据更新时清空，翻页和外观变更直接复用。
	private selection?: { key: string; rows: Row[] };
	private options!: CollectionOptions;
	private original?: CollectionOptions;
	private state: BrowseState = { pageSize: 12, query: '', page: 1, sort: 'default' };
	private out!: HTMLElement;
	private count?: HTMLElement;
	private layoutButtons: HTMLButtonElement[] = [];
	private tabs?: HTMLElement;
	private coverToggle?: HTMLElement;

	constructor(
		private app: App,
		private root: HTMLElement,
	) {}
	update(rows: Row[], options: CollectionOptions) {
		this.rows = rows;
		this.selection = undefined;
		if (JSON.stringify(this.original) !== JSON.stringify(options)) {
			// 属性显隐变化时保留本地布局、搜索和页码。只有对应的原生设置变更才重置。
			const old = this.original;
			const preserve = options.showControls && old?.showControls;
			this.options = {
				...options,
				layout: preserve && old.layout === options.layout ? this.options.layout : options.layout,
				showCover:
					preserve && old.showCover === options.showCover
						? this.options.showCover
						: options.showCover,
			};
			const size =
				preserve && old.pageSize === options.pageSize ? this.state.pageSize : options.pageSize;
			const validSort = preserve && hasOwnKey(sortChoices(options), this.state.sort);
			this.state = {
				pageSize: size,
				page: preserve ? this.state.page : 1,
				query: preserve ? this.state.query : '',
				sort: validSort ? this.state.sort : 'default',
				category: preserve && options.tabs ? this.state.category : '',
			};
			this.original = options;
			this.mount();
		}
		if (this.tabs) this.categories();
		this.draw();
	}

	private mount() {
		const { options: opts, root } = this;
		root.replaceChildren();
		this.count = undefined;
		this.tabs = undefined;
		this.coverToggle = undefined;
		applyLayout(root, opts.density, opts.columns, opts.ratio);
		if (opts.heading || opts.showControls) {
			const header = heading(root, opts.heading, opts.icon || 'library');
			if (opts.showControls) {
				this.count = el(header, 'span', 'vk-count');
				this.count.setAttribute('aria-live', 'polite');
			}
		}
		if (opts.description) el(root, 'div', 'vk-subtitle', opts.description);
		this.layoutButtons = [];
		if (opts.showControls) this.toolbar();
		this.out = el(root, 'div', 'vk-results');
	}

	private categories() {
		const tabBar = this.tabs;
		if (!tabBar) return;
		tabBar.replaceChildren();
		const counts = new Map<string, number>();
		let multiple = false;
		for (const row of this.rows) {
			if (!matches(row, this.options.filters)) continue;
			if (row.categories) multiple = true;
			// 每条笔记在同一分类下只计一次，同频时保留 Bases 顺序。
			for (const name of rowCategories(row)) counts.set(name, (counts.get(name) ?? 0) + 1);
		}
		let distinct = [...counts.keys()];
		if (multiple) distinct = distinct.sort((a, b) => counts.get(b)! - counts.get(a)!).slice(0, 5);
		if (this.state.category && !distinct.includes(this.state.category)) this.state.category = '';
		tabBar.hidden = !distinct.length;
		const switchTab = (key: string) => {
			this.state.category = key;
			this.changePage(1);
		};
		if (distinct.length > 20) {
			// 分类数量多时避免标签撑满整个笔记。
			dropdown(
				tabBar,
				'Category',
				Object.fromEntries(['', ...distinct].map((k) => [k, k || 'All'])),
				this.state.category ?? '',
				switchTab,
			);
			return;
		}
		for (const key of ['', ...distinct]) {
			const b = button(tabBar, key || 'All', () => switchTab(key));
			b.dataset.category = key;
		}
	}

	private toolbar() {
		const { options: opts, state } = this;
		const bar = el(this.root, 'div', 'vk-tools');
		const search = el(bar, 'input', 'vk-search');
		search.type = 'search';
		search.value = state.query;
		search.placeholder = opts.properties ? '搜索所选字段…' : '搜索标题、领域、描述、状态…';
		search.setAttribute('aria-label', 'Search');
		search.oninput = () => {
			state.query = search.value;
			this.changePage(1);
		};
		if (opts.tabs) this.tabs = el(bar, 'div', 'vk-tabs');
		const lower = el(bar, 'div', 'vk-switches');
		const group = el(lower, 'div', 'vk-group');
		this.layoutButtons = layouts.map((layout) =>
			button(group, layout[0]?.toUpperCase() + layout.slice(1), () => {
				opts.layout = layout;
				this.draw();
			}),
		);
		const choices = sortChoices(opts);
		if (Object.keys(choices).length > 1)
			dropdown(lower, 'Sort', choices, state.sort, (value) => {
				state.sort = value;
				this.changePage(1);
			});
		const sizes = new Set([4, 8, 12, 24, 48, 100, state.pageSize]);
		dropdown(
			lower,
			'Page size',
			Object.fromEntries(Array.from(sizes, (n) => [n, n + ' / 页'])),
			String(state.pageSize),
			(value) => {
				state.pageSize = Number(value);
				this.changePage(1);
			},
		);
		if (opts.properties && !opts.properties.cover) return;
		const toggle = (this.coverToggle = el(lower, 'label', 'vk-toggle'));
		const check = el(toggle, 'input');
		check.type = 'checkbox';
		check.checked = opts.showCover;
		check.onchange = () => {
			opts.showCover = check.checked;
			this.draw();
		};
		el(toggle, 'span', '', '显示封面');
	}

	private changePage(page: number) {
		this.state.page = page;
		this.draw();
	}

	private draw() {
		// 工具栏保留在 DOM 中，输入中文时重绘结果不会打断输入法。
		const opts = this.options;
		if (this.coverToggle) this.coverToggle.hidden = opts.layout === 'list';
		this.tabs
			?.querySelectorAll('button')
			.forEach((b) =>
				b.setAttribute('aria-pressed', String(b.dataset.category === this.state.category)),
			);
		this.layoutButtons.forEach((b, i) =>
			b.setAttribute('aria-pressed', String(layouts[i] === opts.layout)),
		);
		const key = JSON.stringify([
			this.state.query,
			this.state.sort,
			this.state.category,
			opts.listProperties?.useFileName && opts.layout === 'list',
		]);
		if (key !== this.selection?.key)
			this.selection = { key, rows: selectRows(this.rows, this.state, opts) };
		const { items, page, pages, total } = selectPage(this.selection.rows, this.state);
		this.state.page = page;
		if (this.count) this.count.textContent = total + (total === 1 ? ' item' : ' items');
		this.out.replaceChildren();
		const plan = opts.layout === 'list' ? opts.listProperties : opts.properties;
		if (plan && !plan.columns.length) {
			el(
				this.out,
				'div',
				'vk-empty',
				'请在 Bases 的「属性」菜单中选择要显示的字段，例如 title 和 description。',
			);
			return;
		}
		if (!total) {
			el(this.out, 'div', 'vk-empty', this.rows.length ? '没有匹配项，试试其他关键词。' : '暂无记录');
			return;
		}
		const grid = el(this.out, 'div', 'vk-grid vk-' + opts.layout);
		renderItems(this.app, grid, items, opts);
		pagination(this.out, { page, pages, total, items }, this.state.pageSize, (n) => this.changePage(n));
	}
	dispose() {
		this.root.replaceChildren();
		this.rows = [];
		this.selection = undefined;
		this.layoutButtons = [];
		this.original = undefined;
	}
}

/** 集合和科研线程共享页码、边界处理和结果范围。 */
export function pagination(
	parent: HTMLElement,
	{ page, pages, total, items }: { page: number; pages: number; total: number; items: Row[] },
	pageSize: number,
	changePage: (page: number) => void,
) {
	if (pages > 1) {
		const nav = el(parent, 'nav', 'vk-pages');
		button(nav, 'Previous page', () => changePage(page - 1), 'chevron-left').disabled = page === 1;
		const first = Math.max(1, Math.min(page - 2, pages - 4));
		for (let n = first; n <= Math.min(first + 4, pages); n++) {
			const b = button(nav, String(n), () => changePage(n));
			if (n === page) b.setAttribute('aria-current', 'page');
		}
		button(nav, 'Next page', () => changePage(page + 1), 'chevron-right').disabled = page === pages;
		const start = (page - 1) * pageSize;
		el(parent, 'div', 'vk-range', `${start + 1}–${start + items.length} of ${total}`);
	}
}
