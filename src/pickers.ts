import { hasOwnKey } from './compat';
import { getIconIds, setIcon } from 'obsidian';
import { accent, button, el } from './ui';

type Select = (value: string) => void;
const colors = {
	red: '红',
	orange: '橙',
	yellow: '黄',
	green: '绿',
	cyan: '青',
	blue: '蓝',
	purple: '紫',
	pink: '粉',
};

// 只补充常用图标的中文关键词。实际可选项来自本机注册表，避免打包图标库。
const keywords: Record<string, string> = {
	'book-open': '书籍 阅读 文献 教材',
	library: '图书馆 书架 资料库 知识库 文献',
	folder: '文件夹 目录 项目',
	'file-text': '文件 文档 笔记 论文',
	notebook: '笔记本 记录 日记',
	network: '关系 网络 层级 结构 思维导图',
	'calendar-days': '日历 日期 时间',
	'chart-column': '数据 统计 指标 柱状图 图表',
	star: '星标 收藏 重点',
	'graduation-cap': '学校 学习 教育 毕业',
	lightbulb: '灵感 想法 灯泡',
	search: '搜索 查找 放大镜',
	house: '主页 首页 房屋',
	bookmark: '书签 收藏',
	map: '地图 导航',
	'layout-grid': '布局 网格 导航',
	link: '链接 引用',
	list: '清单 列表',
	clock: '时间 时钟',
	pencil: '铅笔 写作 编辑',
	tag: '标签 分类',
	'flask-conical': '实验 研究 科学',
	presentation: '幻灯片 演示 报告',
	image: '图片 图像 封面',
};

function iconPanel(panel: HTMLElement, value: string, choose: Select) {
	const query = el(panel, 'input', 'vk-icon-search');
	query.type = 'search';
	query.placeholder = '搜索图标，如 书、项目、book';
	query.setAttribute('aria-label', '搜索图标');
	const grid = el(panel, 'div', 'vk-icon-grid');
	const nav = el(panel, 'div', 'vk-picker-nav');
	const size = 12;
	let page = 0;
	const prev = button(nav, '上一页图标', () => draw(page - 1), 'chevron-left');
	const count = el(nav, 'span', 'vk-hint');
	count.setAttribute('aria-live', 'polite');
	const next = button(nav, '下一页图标', () => draw(page + 1), 'chevron-right');

	// 同一个图标可能同时注册了带 lucide- 前缀及不带前缀的名称。
	const available = new Set(
		getIconIds()
			.map((id) => id.replace(/^lucide-/, ''))
			.filter((id) => /^[a-z0-9-]+$/.test(id)),
	);
	const popular = Object.keys(keywords).filter((name) => available.has(name));
	const catalog = [...popular, ...[...available].filter((name) => !hasOwnKey(keywords, name)).sort()];
	let results = catalog;

	function draw(index: number) {
		page = index;
		grid.replaceChildren();
		for (const id of results.slice(page * size, (page + 1) * size)) {
			const option = button(grid, id, () => choose(id), id);
			option.classList.add('vk-icon-choice');
			option.dataset.icon = id;
			option.setAttribute('aria-pressed', String(id === value.replace(/^lucide-/, '')));
			el(option, 'span', '', id);
		}
		const pages = Math.ceil(results.length / size);
		count.textContent = pages
			? `${index + 1} / ${pages} · ${results.length} 个图标`
			: '未找到图标，请换一个词';
		prev.disabled = !page;
		next.disabled = page + 1 >= pages;
	}

	query.oninput = () => {
		const terms = query.value
			.toLowerCase()
			.trim()
			.replace(/^lucide-/, '')
			.split(/\s+/);
		results = catalog.filter((id) =>
			terms.every(
				(term) => id.includes(term) || (hasOwnKey(keywords, id) && keywords[id]?.includes(term)),
			),
		);
		draw(0);
	};
	query.onkeydown = (event) => {
		if (event.isComposing || !results.length) return;
		const first = grid.querySelector<HTMLButtonElement>('button');
		if (event.key === 'Enter' || event.key === 'ArrowDown') {
			event.preventDefault();
			if (event.key === 'Enter') first?.click();
			else first?.focus();
		}
	};
	draw(0);
	query.focus();
}

function colorPanel(panel: HTMLElement, value: string, choose: Select) {
	const palette = el(panel, 'div', 'vk-palette');
	for (const [key, label] of Object.entries(colors)) {
		const option = button(palette, label, () => choose(key));
		option.classList.add('vk-swatch');
		option.dataset.color = key;
		option.title = label + ' · ' + key;
		option.setAttribute('aria-pressed', String(key === value));
		option.setCssProps({ '--vk-choice': accent(key) });
	}
	const custom = el(panel, 'label', 'vk-custom-label', '自定义颜色');
	const picker = el(custom, 'input', 'vk-custom-color');
	picker.type = 'color';
	// 原生取色器只接受六位十六进制颜色。
	picker.value = /^#[\da-f]{6}$/i.test(value)
		? value
		: /^#[\da-f]{3}$/i.test(value)
			? value.replace(/[\da-f]/gi, '$&$&')
			: '#527eac';
	picker.onchange = () => choose(picker.value);
	const selected = palette.querySelector<HTMLButtonElement>('[aria-pressed=true]');
	(selected ?? palette.querySelector('button'))?.focus();
}

/** 保留原始文本框。点选后沿用手动输入的事件，草稿与实时预览只需维护一条更新路径。 */
export function attachPicker(input: HTMLInputElement, kind: 'icon' | 'color'): void {
	const field = input.parentElement;
	const pair = field?.parentElement;
	if (!field || !pair) return;
	const container = pair;
	const row = el(pair, 'div', 'vk-picker-field');
	row.append(field);
	const trigger = button(row, kind === 'icon' ? '选择图标' : '选择颜色', toggle);
	trigger.replaceChildren();
	trigger.classList.add('vk-pick-' + kind);
	trigger.setAttribute('aria-expanded', 'false');
	let panel: HTMLElement | undefined;

	function update() {
		const value = input.value;
		if (kind === 'color') trigger.setCssProps({ '--vk-choice': accent(value) });
		else {
			trigger.replaceChildren();
			if (/^[a-z0-9-]+$/.test(value)) setIcon(trigger, value);
			if (!trigger.firstChild) setIcon(trigger, 'shapes');
		}
	}
	function close() {
		panel?.remove();
		panel = undefined;
		trigger.setAttribute('aria-expanded', 'false');
		trigger.focus();
	}
	function select(value: string) {
		input.value = value;
		input.dispatchEvent(new Event('input', { bubbles: true }));
		close();
	}
	function toggle() {
		if (panel) return close();
		// 同一编辑器只展开一个选择器，避免同时保留多组搜索和预览节点。
		input.closest('.vk-editor')?.querySelector<HTMLButtonElement>('.vk-picker-close')?.click();
		panel = el(container, 'div', 'vk-picker-panel');
		trigger.setAttribute('aria-expanded', 'true');
		panel.onkeydown = (event) => {
			if (event.key === 'Escape' && !event.isComposing) {
				event.preventDefault();
				event.stopPropagation();
				close();
			}
		};
		if (kind === 'icon') iconPanel(panel, input.value, select);
		else colorPanel(panel, input.value, select);
		const footer = el(panel, 'div', 'vk-picker-footer');
		button(footer, '恢复默认', () => select('')).classList.add('vk-picker-reset');
		button(footer, '关闭', close).classList.add('vk-picker-close');
	}
	input.addEventListener('input', update);
	update();
}
