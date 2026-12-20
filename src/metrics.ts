import { hasOwnKey } from './compat';
import { queryData, type QueryData } from './dataview';
import type { MetricQuery, ViewItem, ViewSpec } from './view-config';

type Result = { value?: string | number; error?: string };

// 测试结果、异常提示都不写入配置文件。草稿或渲染副本释放后，附加信息一并回收。
const displayed = new WeakMap<ViewItem, { key: string; result: Result }>();

function metricKey(path: string, metric: MetricQuery) {
	return JSON.stringify([path, metric.query.trim(), metric.aggregate ?? 'count', metric.field?.trim()]);
}

export function metricResult(item: ViewItem, path: string): Result {
	if (!item.metric) return { value: item.value };
	const entry = displayed.get(item);
	return entry?.key === metricKey(path, item.metric) ? entry.result : {};
}

function aggregate(rows: QueryData, metric: MetricQuery): Result {
	const op = metric.aggregate ?? 'count';
	if (op === 'count') return { value: rows.length };
	if (!rows.length) return { value: op === 'sum' ? 0 : '—' };
	const field = metric.field?.trim() || 'value';
	if (!hasOwnKey(rows[0]!.cells, field)) return { error: '查询结果缺少列 ' + field };
	if (op === 'first') return { value: rows[0]!.cells[field] || '—' };

	// 跳过空值，非数值则明确提示，避免因强制转换把错误数据显示为 0。
	let count = 0;
	let total = 0;
	let min = Infinity;
	let max = -Infinity;
	for (const row of rows) {
		const text = row.cells[field]?.trim();
		if (!text) continue;
		const n = Number(text);
		if (!Number.isFinite(n)) return { error: field + ' 列含非数值，请检查查询。' };
		total += n;
		min = Math.min(min, n);
		max = Math.max(max, n);
		count++;
	}
	if (!count) return { value: op === 'sum' ? 0 : '—' };
	if (op === 'min') return { value: min };
	if (op === 'max') return { value: max };
	if (!Number.isFinite(total)) return { error: '统计结果超出数值范围。' };
	return { value: op === 'average' ? Number((total / count).toFixed(2)) : total };
}

function failure(e: unknown): Result {
	return { error: e instanceof Error ? e.message : 'Dataview 查询失败。' };
}

export async function previewMetric(item: ViewItem, path: string): Promise<Result> {
	const metric = item.metric;
	if (!metric) return {};
	const key = metricKey(path, metric);
	displayed.delete(item);
	let result: Result;
	try {
		result = aggregate(await queryData(metric.query, path), metric);
	} catch (e) {
		result = failure(e);
	}
	if (metric === item.metric && key === metricKey(path, metric)) displayed.set(item, { key, result });
	return result;
}

/** 每个挂载实例只保留标量结果。共享 DQL 的条目合并查询，统计完成后即可释放原始行。 */
export class MetricCache {
	private cache = new Map<string, Result>();
	private generation = 0;

	clear() {
		this.generation++;
		this.cache.clear();
	}

	async resolve(spec: ViewSpec, path: string): Promise<ViewSpec> {
		const ticket = ++this.generation;
		const groups = new Map<string, ViewItem[]>();
		const next = new Map<string, Result>();
		const items = spec.items.map((item) => ({ ...item }));
		const apply = (item: ViewItem, key: string, result: Result) => {
			item.value = result.value;
			displayed.set(item, { key, result });
			if (!result.error) next.set(key, result);
		};
		for (const item of items) {
			if (!item.metric) continue;
			const key = metricKey(path, item.metric);
			const saved = this.cache.get(key);
			if (saved) {
				apply(item, key, saved);
				continue;
			}
			const query = item.metric.query.trim();
			const group = groups.get(query) ?? [];
			group.push(item);
			groups.set(query, group);
		}

		// 依次查询，避免大库并发建立多份结果。关闭视图后不再发起后续请求。
		for (const [query, group] of groups) {
			let rows: QueryData | undefined;
			let error: Result = {};
			try {
				rows = await queryData(query, path);
			} catch (e) {
				error = failure(e);
			}
			if (ticket !== this.generation) return spec;
			for (const item of group) {
				const metric = item.metric!;
				const key = metricKey(path, metric);
				apply(item, key, next.get(key) ?? (rows ? aggregate(rows, metric) : error));
			}
		}
		this.cache = next;
		return { ...spec, items };
	}
}
