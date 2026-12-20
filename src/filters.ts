import { field, type Row } from './records';

export const operators = ['eq', 'neq', 'contains', 'gt', 'gte', 'lt', 'lte', 'empty', 'notEmpty'] as const;
export interface Filter {
	field: string;
	op: (typeof operators)[number];
	value?: string;
}

export function parseFilters(input: unknown): Filter[] {
	if (input === undefined || input === null || input === '') return [];
	let filters = input;
	if (typeof filters === 'string') {
		try {
			filters = JSON.parse(filters) as object;
		} catch {
			throw new Error('过滤条件应为 JSON 数组。');
		}
	}
	if (!Array.isArray(filters)) throw new Error('过滤条件应为数组。');
	return (filters as unknown[]).map((item, i) => {
		const rule = item as Partial<Filter> | null;
		if (
			!rule ||
			typeof rule.field !== 'string' ||
			!rule.field.trim() ||
			!rule.op ||
			!operators.includes(rule.op) ||
			Object.keys(rule).some((k) => !['field', 'op', 'value'].includes(k)) ||
			(rule.value !== undefined && typeof rule.value !== 'string') ||
			(rule.op !== 'empty' && rule.op !== 'notEmpty' && rule.value === undefined)
		) {
			throw new Error(`第 ${i + 1} 个过滤条件无效，请检查 field、op 和 value。`);
		}
		return { field: rule.field.trim(), op: rule.op, value: rule.value };
	});
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function compare(left: string, right: string) {
	if (left && right && Number.isFinite(Number(left)) && Number.isFinite(Number(right))) {
		return Number(left) - Number(right);
	}
	return collator.compare(left, right);
}
export function matches(row: Row, rules: Filter[]) {
	return rules.every((rule) => {
		const value = field(row, rule.field).trim().toLocaleLowerCase();
		const test = rule.value?.trim().toLocaleLowerCase() ?? '';
		switch (rule.op) {
			case 'empty':
				return !value;
			case 'notEmpty':
				return !!value;
			case 'contains':
				return value.includes(test);
			case 'eq':
				return value === test;
			case 'neq':
				return value !== test;
			case 'lt':
				return !!value && compare(value, test) < 0;
			case 'lte':
				return !!value && compare(value, test) <= 0;
			case 'gt':
				return !!value && compare(value, test) > 0;
			case 'gte':
				return !!value && compare(value, test) >= 0;
		}
	});
}
