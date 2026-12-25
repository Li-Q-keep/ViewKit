import { hasOwnKey } from './compat';
import {
	threadFields,
	threadOptions,
	threadPreferences,
	threadSettings,
	type ThreadSetting,
	type ThreadField,
	type ThreadPreference,
} from './threads/settings';
import { densities, fields, layouts, presets, ratios, type Field, type Raw } from './config';
import { parseFilters, type Filter } from './filters';
import type { Action } from './records';

export const components = [
	'navigation',
	'links',
	'framework',
	'metrics',
	'timeline',
	'flow',
	'collection',
	'heatmap',
] as const;
export const aggregates = ['count', 'first', 'sum', 'average', 'min', 'max'] as const;
export interface MetricQuery {
	query: string;
	aggregate?: (typeof aggregates)[number];
	field?: string;
}
export interface FlowBlock {
	title: string;
	description?: string;
	icon?: string;
	color?: string;
	link?: string;
	image?: string;
	caption?: string;
	background?: boolean;
}
export interface ViewItem extends FlowBlock {
	compare?: FlowBlock;
	value?: string | number;
	metric?: MetricQuery;
	date?: string;
	children?: ViewItem[];
	actions?: Action[];
}
export interface ViewSpec
	extends Partial<Record<ThreadSetting, string>>,
		Partial<Record<ThreadPreference, string | number>> {
	version: 1;
	type: (typeof components)[number];
	heading?: string;
	variant?: 'flow' | 'list';
	description?: string;
	icon?: string;
	columns?: number;
	density?: (typeof densities)[number];
	tint?: boolean;
	items: ViewItem[];
	query?: string;
	fields?: Partial<Record<Field | ThreadField | 'date' | 'value', string>>;
	filters?: Filter[];
	tabs?: boolean;
	preset?: keyof typeof presets;
	layout?: (typeof layouts)[number];
	ratio?: (typeof ratios)[number];
	pageSize?: number;
	showControls?: boolean;
	showCover?: boolean;
	actions?: string;
	searchFields?: string;
	weeks?: number;
	end?: string;
}

export function reference(source: string) {
	const match = /^path:[ \t]*([^\r\n]+)$/.exec(source.trim());
	if (!match?.[1]) throw new Error('请用单行 path: Views/Example.view 引用组件。');
	return viewPath(match[1]);
}

export function viewPath(input: string) {
	const path = input.trim();
	if (
		!/\.view$/.test(path) ||
		/[\p{Cc}<>:"|?*\\]/u.test(path) ||
		path
			.split('/')
			.some((part) => !part || part.startsWith('.') || part.endsWith('.') || part.trim() !== part)
	) {
		throw new Error('请使用库内 .view 路径，例如 Views/Library.view。');
	}
	return path;
}
export function object(value: unknown, location: string): asserts value is Raw {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw new Error(location + ' 应为对象。');
	}
}
export function checkKeys(data: Raw, allowed: string[], location: string) {
	for (const key of Object.keys(data)) {
		if (!allowed.includes(key)) throw new Error(`${location} 不支持字段 ${key}。`);
	}
}
function checkText(obj: Raw, props: string[], location: string) {
	for (const key of props) {
		if (obj[key] !== undefined && typeof obj[key] !== 'string')
			throw new Error(`${location}.${key} 应为文本。`);
	}
}
const itemText = ['title', 'description', 'link', 'color', 'icon', 'date'];
function validateMetric(metric: unknown, at: string) {
	object(metric, at);
	checkKeys(metric, ['query', 'aggregate', 'field'], at);
	checkText(metric, ['query', 'field'], at);
	if (typeof metric.query !== 'string') throw new Error(at + ' 缺少 Dataview 查询。');
	checkQuery(metric.query);
	if (metric.aggregate !== undefined && !aggregates.some((op) => op === metric.aggregate)) {
		throw new Error(at + ' 的统计方式无效。');
	}
}

/** 一个条目代表一行，只允许在右侧附加一个独立对比块。 */
function validateFlow(items: unknown) {
	if (!Array.isArray(items)) throw new Error('items 应为数组。');
	const fields = ['title', 'description', 'caption', 'image', 'color', 'icon', 'link'];
	const block = (item: unknown, at: string, paired = false): number => {
		object(item, at);
		checkKeys(item, [...fields, 'background', ...(paired ? [] : ['compare'])], at);
		checkText(item, fields, at);
		if (typeof item.title !== 'string' || !item.title.trim()) throw new Error(at + ' 缺少标题。');
		if (item.background !== undefined && typeof item.background !== 'boolean')
			throw new Error(at + '.background 应为布尔值。');
		return item.compare === undefined ? 1 : 1 + block(item.compare, at + '.compare', true);
	};
	let count = 0;
	for (const [index, item] of items.entries() as ArrayIterator<[number, unknown]>)
		count += block(item, 'items[' + index + ']');
	return count;
}

function validateItems(items: unknown, location: string, level = 1, metrics = false): number {
	if (!Array.isArray(items)) throw new Error(location + ' 应为数组。');
	if (level > 12) throw new Error('层级不能超过 12 层。');
	let total = items.length;
	for (const [index, item] of items.entries() as ArrayIterator<[number, unknown]>) {
		const at = `${location}[${index}]`;
		object(item, at);
		checkKeys(item, [...itemText, 'value', 'children', 'actions', ...(metrics ? ['metric'] : [])], at);
		if (item.metric !== undefined) validateMetric(item.metric, at + '.metric');
		checkText(item, itemText, at);
		if (typeof item.title !== 'string' || !item.title.trim()) throw new Error(at + ' 缺少标题。');
		if (item.value !== undefined && typeof item.value !== 'string' && !Number.isFinite(item.value)) {
			throw new Error(at + ' 的 value 应为数字或文本。');
		}
		if (item.actions !== undefined) {
			if (!Array.isArray(item.actions)) throw new Error(at + ' 的 actions 应为数组。');
			for (const action of item.actions as unknown[]) {
				object(action, at);
				checkKeys(action, ['label', 'link'], at);
				if (
					typeof action.label !== 'string' ||
					!action.label.trim() ||
					typeof action.link !== 'string' ||
					!action.link.trim()
				)
					throw new Error(at + ' 操作需要 label 和 link。');
			}
		}
		if (item.children !== undefined) total += validateItems(item.children, at + '.children', level + 1);
	}
	return total;
}

export function isDate(day: unknown): day is string {
	if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
	const parsed = new Date(day + 'T00:00:00Z');
	return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

export function checkQuery(source: string) {
	if (!/^\s*(TABLE|LIST)\b/i.test(source) || /```/.test(source)) {
		throw new Error('仅支持 Dataview TABLE 和简单 LIST 查询。');
	}
}

export function templateKey(spec: Pick<ViewSpec, 'type' | 'preset'>) {
	return spec.type === 'collection' && spec.preset === 'research' ? 'research' : spec.type;
}
function validateData(data: Raw) {
	const research = data.type === 'collection' && data.preset === 'research';
	if (research) {
		checkText(data, Object.keys(threadSettings), 'Research Threads');
		threadOptions(data, data.query !== undefined ? 'query' : 'folder');
	}
	checkText(data, ['query', 'searchFields', 'actions', 'end'], 'View');
	if ((data.type === 'collection' && !research) || data.query !== undefined)
		checkQuery(typeof data.query === 'string' ? data.query : '');
	if ((data.query || research) && !hasOwnKey(data, 'items')) data.items = [];
	if (data.fields !== undefined) {
		object(data.fields, 'fields');
		const names = research ? Object.keys(threadFields) : [...fields, 'date', 'value'];
		checkKeys(data.fields, names, 'fields');
		checkText(data.fields, names, 'fields');
	}
	if (data.filters !== undefined) {
		if (!Array.isArray(data.filters)) throw new Error('filters 应为数组。');
		data.filters = parseFilters(data.filters);
	}
	for (const key of ['showControls', 'showCover', 'tabs']) {
		if (data[key] !== undefined && typeof data[key] !== 'boolean') throw new Error(key + ' 应为布尔值。');
	}
	if (data.layout !== undefined && !layouts.some((k) => k === data.layout)) throw new Error('布局无效。');
	if (data.ratio !== undefined && !ratios.some((k) => k === data.ratio)) throw new Error('封面比例无效。');
	if (
		data.preset !== undefined &&
		(typeof data.preset !== 'string' ||
			!Object.keys(presets).includes(data.preset) ||
			(data.preset === 'research' && !research))
	) {
		throw new Error('预设无效。');
	}
	for (const [key, max] of [
		['weeks', 53],
		['pageSize', 100],
	] as const) {
		const v = data[key];
		if (v !== undefined && (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > max)) {
			throw new Error(`${key} 应为 1 至 ${max} 的整数。`);
		}
	}
	if (data.end !== undefined && !isDate(data.end))
		throw new Error('请使用 YYYY-MM-DD 格式的有效截止日期。');
}

export function parseView(source: string): ViewSpec {
	// 所有入口（文件、引用、编辑器和模板）都经过这里。将来升级版本时在校验前迁移。
	let data: unknown;
	try {
		data = JSON.parse(source.replace(/^\uFEFF/, ''));
	} catch {
		throw new Error('无法解析 .view，请检查 JSON 引号和逗号。');
	}
	object(data, 'View');
	if (data.version !== 1) throw new Error('仅支持 version 为 1 的 .view 文件。');
	if (!components.some((key) => data.type === key)) throw new Error('不支持此组件类型。');
	const labels = ['heading', 'description', 'icon'];
	const allowed = ['version', 'type', ...labels, 'columns', 'density', 'tint', 'items'];
	if (data.type === 'flow') {
		allowed.push('variant');
		if (data.variant !== undefined && data.variant !== 'flow' && data.variant !== 'list')
			throw new Error('图文样式应为 flow 或 list。');
	}
	if (data.type === 'collection' || data.type === 'heatmap') {
		allowed.push(
			'query',
			'fields',
			'filters',
			'tabs',
			'preset',
			'layout',
			'ratio',
			'pageSize',
			'showControls',
			'showCover',
			'actions',
			'searchFields',
			'weeks',
			'end',
		);
		if (data.type === 'collection' && data.preset === 'research')
			allowed.push(...Object.keys(threadSettings), ...Object.keys(threadPreferences));
		validateData(data);
	}
	checkKeys(data, allowed, 'View');
	checkText(data, labels, 'View');
	if (
		data.columns !== undefined &&
		(typeof data.columns !== 'number' ||
			!Number.isInteger(data.columns) ||
			data.columns < 1 ||
			data.columns > 6)
	)
		throw new Error('列数应为 1 到 6 的整数。');
	if (data.density !== undefined && !densities.some((d) => d === data.density))
		throw new Error('密度参数无效。');
	if (data.tint !== undefined && typeof data.tint !== 'boolean') throw new Error('tint 应为布尔值。');
	const count =
		data.type === 'flow'
			? validateFlow(data.items)
			: validateItems(data.items, 'items', 1, data.type === 'metrics');
	if (count > 1000) throw new Error('静态组件最多支持 1000 条记录，请拆分视图。');
	if (data.type === 'heatmap' && !data.query) {
		for (const item of data.items as ViewItem[]) {
			if (
				!isDate(item.date) ||
				(item.value !== undefined &&
					(!String(item.value).trim() ||
						!Number.isFinite(Number(item.value)) ||
						Number(item.value) < 0))
			) {
				throw new Error('热力图需要 YYYY-MM-DD 日期和非负数值。');
			}
		}
	}
	return data as unknown as ViewSpec;
}
