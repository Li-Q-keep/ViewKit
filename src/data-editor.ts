import { SuggestModal, type App, type TFile } from 'obsidian';
import { collectionOptions, layouts, ratios } from './config';
import { operators, type Filter } from './filters';
import { button, dropdown, el } from './ui';
import type { ViewSpec } from './view-config';

/** 用户主动打开选择器时才列出文件。默认只选 .view，缩略图单独限制图片扩展名。 */
export class ViewPicker extends SuggestModal<TFile> {
	private files: TFile[];
	constructor(
		app: App,
		private choose: (file: TFile) => void,
		placeholder = '选择一个 .view 文件作为新组件的模板',
		extension: RegExp = /^view$/,
	) {
		super(app);
		this.setPlaceholder(placeholder);
		this.files = app.vault.getFiles().filter((file) => extension.test(file.extension));
	}
	getSuggestions(query: string) {
		return this.files.filter((file) => file.path.toLowerCase().includes(query.toLowerCase()));
	}
	renderSuggestion(file: TFile, node: HTMLElement) {
		node.textContent = file.path;
	}
	onChooseSuggestion(file: TFile) {
		this.choose(file);
	}
}

export interface EditorActions {
	input: (
		parent: HTMLElement,
		name: string,
		label: string,
		value: string | number | undefined,
		update: (value: string) => void,
		hint?: string,
	) => HTMLInputElement;
	preview: () => void;
	run: () => void;
	switchSource: (useQuery: boolean) => void;
}

export function choose(
	parent: HTMLElement,
	name: string,
	label: string,
	values: Record<string, string>,
	current: string,
	update: (next: string) => void,
) {
	const wrap = el(parent, 'label', 'vk-field');
	el(wrap, 'span', '', label);
	const select = dropdown(wrap, label, values, current, update);
	select.name = name;
}

export function group(parent: HTMLElement, title: string) {
	const panel = el(parent, 'details', 'vk-edit-entry');
	el(panel, 'summary', '', title);
	return el(panel, 'div', 'vk-entry-form');
}

const fieldLabels = {
	title: '标题',
	description: '描述',
	status: '状态',
	category: '分类',
	icon: '图标',
	color: '图标颜色',
	cover: '封面',
	link: '目标',
	date: '日期',
	value: '数值',
};
const operatorLabels = {
	eq: '等于',
	neq: '不等于',
	contains: '包含',
	gt: '大于',
	gte: '大于等于',
	lt: '小于',
	lte: '小于等于',
	empty: '为空',
	notEmpty: '不为空',
};

export function filterList(root: HTMLElement, spec: ViewSpec, ui: Pick<EditorActions, 'input' | 'preview'>) {
	root.replaceChildren();
	el(root, 'div', 'vk-hint', '使用列名或映射后的字段名。结果须满足全部条件。');
	const rebuild = () => {
		filterList(root, spec, ui);
		ui.preview();
	};
	for (const [index, filter] of (spec.filters ?? []).entries()) {
		const row = el(root, 'div', 'vk-rule');
		ui.input(
			row,
			'filterField',
			'字段',
			filter.field,
			(v) => {
				filter.field = v;
			},
			'status',
		);
		choose(
			row,
			'filterOp',
			'条件',
			Object.fromEntries(operators.map((op) => [op, operatorLabels[op]])),
			filter.op,
			(v) => {
				filter.op = v as Filter['op'];
				if (v === 'empty' || v === 'notEmpty') delete filter.value;
				rebuild();
			},
		);
		if (filter.op !== 'empty' && filter.op !== 'notEmpty') {
			ui.input(row, 'filterValue', '比较值', filter.value, (v) => {
				filter.value = v;
			});
		} else el(row, 'span');
		button(
			row,
			'删除筛选条件',
			() => {
				spec.filters?.splice(index, 1);
				rebuild();
			},
			'x',
		);
	}
	button(root, '添加筛选条件', () => {
		(spec.filters ??= []).push({ field: '', op: 'eq', value: '' });
		rebuild();
		root.querySelector<HTMLInputElement>('.vk-rule:last-of-type input')?.focus();
	}).classList.add('vk-add-filter');
}

export function integer(
	parent: HTMLElement,
	ui: Pick<EditorActions, 'input'>,
	name: string,
	label: string,
	value: number,
	max: number,
	change: (n: number) => void,
) {
	const input = ui.input(parent, name, label, value, (raw) => change(Number(raw)));
	input.type = 'number';
	input.min = '1';
	input.max = String(max);
	input.step = '1';
}

function collectionAppearance(root: HTMLElement, spec: ViewSpec, ui: EditorActions) {
	root.replaceChildren();
	const options = collectionOptions({ ...spec, filters: undefined });
	const top = el(root, 'div', 'vk-pair');
	choose(
		top,
		'preset',
		'布局预设',
		{ none: '默认', library: '研究资料库', index: '知识索引', spotlight: '精选项目' },
		spec.preset ?? 'none',
		(value) => {
			if (value === 'none') delete spec.preset;
			else spec.preset = value as ViewSpec['preset'];
			for (const k of [
				'layout',
				'columns',
				'pageSize',
				'ratio',
				'showCover',
				'showControls',
				'tabs',
				'density',
			] as const) {
				delete spec[k];
			}
			collectionAppearance(root, spec, ui);
			ui.preview();
		},
	);
	choose(
		top,
		'density',
		'间距',
		{ compact: '紧凑', default: '标准', comfortable: '宽松' },
		options.density,
		(v) => {
			spec.density = v as ViewSpec['density'];
			ui.preview();
		},
	);
	const middle = el(root, 'div', 'vk-pair');
	choose(
		middle,
		'layout',
		'布局',
		{ gallery: '画廊', cards: '卡片', list: '列表' },
		options.layout,
		(value) => {
			spec.layout = layouts.find((k) => k === value);
			ui.preview();
		},
	);
	const size = el(root, 'div', 'vk-pair');
	integer(size, ui, 'columns', '列数', options.columns, 6, (n) => {
		spec.columns = n;
	});
	integer(size, ui, 'pageSize', '每页条数', options.pageSize, 100, (n) => {
		spec.pageSize = n;
	});
	choose(
		middle,
		'ratio',
		'封面比例',
		Object.fromEntries(ratios.map((r) => [r, r])),
		options.ratio,
		(value) => {
			spec.ratio = ratios.find((k) => k === value);
			ui.preview();
		},
	);
	const row = el(root, 'div', 'vk-editor-row');
	for (const [key, label] of [
		['showControls', '工具栏'],
		['tabs', '分类标签'],
		['showCover', '封面'],
		['tint', '底色'],
	] as const) {
		const wrap = el(row, 'label', 'vk-toggle');
		const input = el(wrap, 'input');
		input.type = 'checkbox';
		input.name = key;
		input.checked = options[key];
		input.onchange = () => {
			spec[key] = input.checked;
			ui.preview();
		};
		el(wrap, 'span', '', label);
	}
}

export function dataControls(root: HTMLElement, spec: ViewSpec, ui: EditorActions) {
	const heatmap = spec.type === 'heatmap';
	if (heatmap) {
		choose(
			root,
			'source',
			'数据来源',
			{ static: '手动输入', query: 'Dataview 查询' },
			spec.query === undefined ? 'static' : 'query',
			(v) => ui.switchSource(v === 'query'),
		);
		const range = el(root, 'div', 'vk-pair');
		ui.input(
			range,
			'end',
			'结束日期',
			spec.end,
			(v) => {
				if (v) spec.end = v;
				else delete spec.end;
			},
			'留空为今天',
		).type = 'date';
		integer(range, ui, 'weeks', '周数', spec.weeks ?? 26, 53, (n) => {
			spec.weeks = n;
		});
		if (spec.query === undefined) return;
	}
	const source = el(root, 'label', 'vk-field');
	el(source, 'span', '', 'Dataview 查询 · TABLE / LIST');
	const text = el(source, 'textarea', 'vk-query');
	text.name = 'query';
	text.rows = 5;
	text.spellcheck = false;
	text.value = spec.query ?? '';
	text.oninput = () => {
		spec.query = text.value;
		ui.preview();
	};
	const actions = el(root, 'div', 'vk-editor-row');
	button(actions, '运行查询预览', ui.run).classList.add('vk-run-query');
	el(actions, 'span', 'vk-hint', '切换布局时复用查询结果');
	if (!heatmap) collectionAppearance(el(root, 'div'), spec, ui);
	const mapping = group(root, '字段映射');
	el(mapping, 'div', 'vk-hint', '填写查询结果的列名。留空使用同名列。');
	const grid = el(mapping, 'div', 'vk-pair');
	for (const key of Object.keys(fieldLabels) as Array<keyof typeof fieldLabels>) {
		if (heatmap && !['title', 'date', 'value', 'link'].includes(key)) continue;
		if (!heatmap && ['date', 'value'].includes(key)) continue;
		ui.input(
			grid,
			'field-' + key,
			fieldLabels[key],
			spec.fields?.[key],
			(v) => {
				if (v.trim()) (spec.fields ??= {})[key] = v.trim();
				else if (spec.fields) delete spec.fields[key];
			},
			key,
		);
	}
	if (!heatmap) {
		ui.input(
			mapping,
			'searchFields',
			'搜索范围（逗号分隔）',
			spec.searchFields,
			(v) => {
				spec.searchFields = v;
			},
			'title, description, status, category',
		);
		ui.input(
			mapping,
			'actions',
			'操作名与链接字段',
			spec.actions,
			(v) => {
				spec.actions = v;
			},
			'PDF=pdf, Slides=slides',
		);
	}
	filterList(group(root, '筛选条件'), spec, ui);
}
