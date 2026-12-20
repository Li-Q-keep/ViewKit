import { checkQuery } from './view-config';
import type { Raw } from './config';

// 仅声明 Dataview 对外接口中使用的部分，避免将可选插件打包为依赖。
interface DataviewAPI {
	query(
		source: string,
		originFile: string,
	): Promise<{ successful: boolean; value?: unknown; error?: unknown }>;
}
interface SourceRow {
	cells: Record<string, string>;
	path: string;
	label: string;
}
export type QueryData = SourceRow[];

function object(value: unknown): value is Raw {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}
function link(value: unknown) {
	return object(value) && typeof value.path === 'string' ? value.path : '';
}
function display(value: unknown) {
	if (!object(value)) return '';
	const alias = value.display;
	return typeof alias === 'string' && alias
		? alias
		: (link(value).split('/').pop()?.replace(/\.md$/i, '') ?? '');
}
function cell(value: unknown): string {
	if (value == null) return '';
	if (Array.isArray(value)) return value.map(cell).join(', ');
	if (object(value)) {
		if (link(value)) return link(value) + (typeof value.subpath === 'string' ? '#' + value.subpath : '');
		if (typeof value.toISODate === 'function') {
			const iso = (value.toISODate as () => unknown).call(value);
			return typeof iso === 'string' ? iso : '';
		}
		if (value instanceof Date && Number.isFinite(value.getTime()))
			return value.toISOString().slice(0, 10);
		return '';
	}
	return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
		? String(value)
		: '';
}

function listRow(value: unknown): SourceRow {
	// LIST 表达式返回带 key/value 的 ListPairWidget，裸 LIST 通常直接返回 Link。
	const pair = object(value) && ('key' in value || 'id' in value) && 'value' in value;
	const key = pair ? (value.key ?? value.id) : value;
	const item = pair ? value.value : value;
	const path = link(key) || link(item);
	const label = display(key) || cell(key) || display(item) || cell(item);
	return {
		path,
		label,
		cells: { title: label, link: path, description: pair ? cell(item) : '', value: cell(item) },
	};
}

export async function queryData(query: string, path: string): Promise<QueryData> {
	// 配置只能进入 DQL 查询接口。此函数不执行 JS，也不调用 Dataview 的渲染接口。
	checkQuery(query);
	const api = (window as Window & { DataviewAPI?: DataviewAPI }).DataviewAPI;
	if (typeof api?.query !== 'function') throw new Error('此组件需要 Dataview。请启用插件并刷新。');
	const result = await api.query(query.trim(), path);
	if (!result || typeof result.successful !== 'boolean') throw new Error('Dataview 返回了无效数据。');
	if (!result.successful)
		throw new Error('Dataview · ' + (typeof result.error === 'string' ? result.error : '查询失败'));
	const data = result.value;
	if (!object(data) || !Array.isArray(data.values)) throw new Error('Dataview 返回了无效数据。');
	const rows = data.values as unknown[];
	if (data.type === 'list') return rows.map(listRow);
	if (
		data.type !== 'table' ||
		!Array.isArray(data.headers) ||
		data.headers.some((h) => typeof h !== 'string')
	) {
		throw new Error('仅支持 Dataview TABLE 和简单 LIST。');
	}
	const headers = data.headers as string[];
	return rows.map((row) => {
		if (!Array.isArray(row)) throw new Error('Dataview 表格行无效。');
		const values = row as unknown[];
		const id = values[0];
		const cells = Object.fromEntries(headers.map((name, i) => [name, cell(values[i])]));
		return { cells, path: link(id), label: display(id) || cell(id) };
	});
}
