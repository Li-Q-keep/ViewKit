import { field, type Row } from './records';
import type { CollectionOptions } from './config';
import { matches } from './filters';

export interface BrowseState {
	query: string;
	sort: string;
	page: number;
	pageSize: number;
	category?: string;
}

export const sorts = {
	default: 'Default order',
	'title-asc': 'Title ↑',
	'title-desc': 'Title ↓',
	'status-asc': 'Status',
	'category-asc': 'Category',
};
/** 原生视图只列出可见或显式指定的排序字段。 */
export function sortChoices(options: CollectionOptions): Record<string, string> {
	const { properties, mapping, searchFields } = options;
	if (!properties) return sorts;
	const choices: Record<string, string> = { default: sorts.default };
	if (properties.title) {
		choices['title-asc'] = sorts['title-asc'];
		choices['title-desc'] = sorts['title-desc'];
	}
	for (const role of ['status', 'category'] as const) {
		if (
			properties.columns.some((c) => c.id === mapping[role]) ||
			searchFields.includes(mapping[role]) ||
			searchFields.includes(role) ||
			(role === 'category' && options.tabs)
		) {
			choices[role + '-asc'] = sorts[`${role}-asc`];
		}
	}
	for (const column of properties.columns) {
		if (column.role !== 'primary' && column.role !== 'status' && column.id !== mapping.category) {
			choices[column.id + '-asc'] = column.label + ' ↑';
			choices[column.id + '-desc'] = column.label + ' ↓';
		}
	}
	return choices;
}
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function rowCategories(row: Row) {
	return row.categories ?? (row.category ? [row.category] : []);
}
export function selectRows<T extends Row>(rows: T[], state: BrowseState, options: CollectionOptions) {
	const terms = state.query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
	let selected =
		terms.length || options.filters.length || state.category
			? rows.filter((row) => {
					if (state.category && !rowCategories(row).includes(state.category)) return false;
					if (!matches(row, options.filters)) return false;
					if (!terms.length) return true;
					const haystack = options.searchFields
						.map((k) => field(row, k))
						.join(' ')
						.toLocaleLowerCase();
					return terms.every((term) => haystack.includes(term));
				})
			: rows;
	if (state.sort !== 'default') {
		// 属性名本身也可以带连字符，只去掉最后的方向后缀。
		let key = state.sort.replace(/-(asc|desc)$/, '');
		if (key === 'title' && options.layout === 'list' && options.listProperties?.useFileName)
			key = 'file.name';
		const descending = state.sort.endsWith('-desc');
		selected = selected.slice().sort((a, b) => {
			const left = field(a, key);
			const right = field(b, key);
			if (!left || !right) return Number(!!right) - Number(!!left);
			return collator.compare(left, right) * (descending ? -1 : 1);
		});
	}
	return selected;
}

export function selectPage<T extends Row>(rows: T[], state: BrowseState, options?: CollectionOptions) {
	const selected = options ? selectRows(rows, state, options) : rows;
	const total = selected.length;
	const pages = Math.max(1, Math.ceil(total / state.pageSize));
	const page = Math.min(pages, Math.max(1, state.page));
	const start = (page - 1) * state.pageSize;
	return { items: selected.slice(start, start + state.pageSize), page, pages, total };
}
