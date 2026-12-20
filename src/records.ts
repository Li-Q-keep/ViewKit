import { hasOwnKey } from './compat';
import type { CollectionOptions } from './config';
import { fields, isField, type FieldMap } from './fields';

export interface Action {
	label: string;
	link: string;
}
export interface Row extends FieldMap {
	/** 内部链接和本地封面的解析基准。 */
	sourcePath: string;
	actions: Action[];
	categories?: string[];
	fallbackCover?: string;
	/** 保留额外原始列，供搜索、筛选和热力图聚合使用。 */
	values: Record<string, string>;
}

export function field(row: Row, key: string): string {
	// 同名时优先采用映射后的值，保证显示、排序和搜索使用同一个标题。
	if (isField(key)) return row[key];
	return hasOwnKey(row.values, key) ? (row.values[key] ?? '') : '';
}

export function record(
	values: Record<string, string>,
	options: CollectionOptions,
	sourcePath = '',
	fallback = '',
	link = '',
): Row {
	const mapped = {} as FieldMap;
	for (const key of fields) {
		const prop = options.mapping[key];
		mapped[key] = hasOwnKey(values, prop) ? (values[prop] ?? '') : '';
	}
	mapped.title ||= fallback || 'Untitled';
	mapped.link ||= link;
	const row: Row = { ...mapped, sourcePath, actions: [], values };
	for (const { label, field: key } of options.actions) {
		const target = field(row, key);
		if (target) row.actions.push({ label, link: target });
	}
	return row;
}
