import { ListValue, NullValue, type Value, type BasesEntry } from 'obsidian';
import type { CollectionOptions } from './config';
import { isField } from './fields';
import { record, type Row } from './records';
import { neededProperties, propertyId } from './properties';

/**
 * 每次 Bases 推送数据后只计算一次读取清单，供整批记录复用。
 * title 等标准名已由 mapping 解析，额外的搜索和筛选项只需补入原始列。
 */
export function baseProperties(options: CollectionOptions) {
	const keys = neededProperties(options);
	const extra = [
		...options.searchFields,
		...options.actions.map((a) => a.field),
		...options.filters.map((f) => f.field),
	];
	for (const key of extra) keys.add(isField(key) ? options.mapping[key] : key);
	keys.delete('file.path');
	keys.delete('file.name');
	// 同时出现字段简写和完整 ID 时，每条笔记仍然只求值一次。
	const aliases = new Map<ReturnType<typeof propertyId>, string[]>();
	for (const key of keys) {
		const id = propertyId(key);
		const names = aliases.get(id) ?? [];
		names.push(key);
		aliases.set(id, names);
	}
	return aliases;
}

/** ListValue 使用公开的 length()/get()，不把含空格的领域名拆成两个标签。 */
function categories(value: Value, id: string) {
	if (value instanceof ListValue) {
		const names = Array.from({ length: value.length() }, (_, i) => value.get(i))
			.filter((v) => v !== NullValue.value)
			.map((v) => v.toString().trim());
		return [...new Set(names.filter(Boolean))];
	}
	if (id === 'note.tags' || id === 'file.tags')
		return [
			...new Set(
				value
					.toString()
					.split(/[\s,，]+/)
					.filter(Boolean),
			),
		];
	return undefined;
}
export function fromBase(
	entry: BasesEntry,
	options: CollectionOptions,
	properties = baseProperties(options),
): Row {
	let groups: string[] | undefined;
	const { path, basename } = entry.file;
	const values: Record<string, string> = { 'file.path': path, 'file.name': basename };
	for (const [id, names] of properties) {
		let result = '';
		try {
			const value = entry.getValue(id);
			if (value && value !== NullValue.value) {
				result = value.toString();
				if (options.tabs && id === options.mapping.category) groups = categories(value, id);
			}
		} catch {
			// 单个属性或公式无法求值时仍保留这条笔记和其余可用字段。
		}
		for (const name of names) values[name] = result;
	}
	const row = record(values, options, path, basename, path);
	if (groups) row.categories = groups;
	if (options.fallbackCoverField) row.fallbackCover = values[options.fallbackCoverField];
	return row;
}
