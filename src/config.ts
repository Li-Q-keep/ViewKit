import type { BasesAllOptions } from 'obsidian';
import { parseFilters } from './filters';
import { fieldDefaults, fields } from './fields';
import type { PropertyPlan, VisibleColumn } from './properties';
export { fields, type Field } from './fields';

export const layouts = ['gallery', 'cards', 'list'] as const;
export const ratios = ['4:1', '3:1', '16:9', '4:3', '1:1', '1:1.3'] as const;
export const densities = ['compact', 'default', 'comfortable'] as const;
export type Raw = Record<string, unknown>;
export function text(value: unknown, fallback = ''): string {
	return typeof value === 'string' ? value.trim() : fallback;
}
export function limit(value: unknown, fallback: number, max: number): number {
	return typeof value === 'number' && Number.isFinite(value)
		? Math.min(max, Math.max(1, Math.floor(value)))
		: fallback;
}
export function choice<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
	return options.find((v) => v === value) ?? fallback;
}
export function csv(value: unknown) {
	return (Array.isArray(value) ? value : text(value).split(',')).map((v) => text(v)).filter(Boolean);
}
export const presets = {
	research: {
		layout: 'cards',
		columns: 1,
		pageSize: 6,
		showCover: false,
		heading: 'Research Threads',
		icon: 'git-branch',
	},
	library: { layout: 'gallery', columns: 2, pageSize: 4, ratio: '4:1', tabs: true },
	index: { layout: 'list', pageSize: 12, tabs: true, showCover: false, density: 'compact' },
	spotlight: { layout: 'cards', columns: 3, pageSize: 3, showCover: false, showControls: false },
};
/** 先应用预设，再由当前组件的显式参数覆盖。这里也处理旧配置和不完整的 Bases 设置。 */
export function collectionOptions(input: Raw) {
	const preset = choice(input.preset, ['library', 'index', 'spotlight', 'research'] as const, 'library');
	const raw: Raw = { ...(input.preset === preset ? presets[preset] : {}), ...input };
	const mapping = { ...fieldDefaults };
	for (const key of fields) mapping[key] = text(raw[key + 'Field']) || fieldDefaults[key];
	const actions = csv(raw.actions).flatMap((part) => {
		const [label, field] = part.split('=').map((s) => s.trim());
		return label && field ? [{ label, field }] : [];
	});
	const selected = csv(raw.searchFields);
	return {
		heading: text(raw.heading),
		icon: text(raw.icon),
		description: text(raw.description),
		layout: choice(raw.layout, layouts, 'gallery'),
		pageSize: limit(raw.pageSize, 12, 100),
		columns: limit(raw.columns, 3, 6),
		ratio: choice(raw.ratio, ratios, '16:9'),
		density: choice(raw.density, densities, 'default'),
		showCover: raw.showCover !== false,
		showControls: raw.showControls !== false,
		titleIcons: raw.titleIcons !== false,
		listHeaders: choice(raw.listHeaders, ['auto', 'show', 'hide'] as const, 'auto'),
		tabs: raw.tabs === true,
		filters: parseFilters(raw.extraFilters ?? raw.filters),
		tint: raw.tint !== false,
		mapping,
		actions,
		searchFields: selected.length ? selected : ['title', 'description', 'status', 'category'],
	};
}
export type CollectionOptions = ReturnType<typeof collectionOptions> & {
	properties?: PropertyPlan;
	listProperties?: PropertyPlan;
	fallbackCoverField?: string;
	allowRemoteCover?: boolean;
	coverMapped?: boolean;
	fixedColumns?: VisibleColumn[];
};

/** 此处的 key 会直接写入 .base。新增选项时避开 filters、sort、order 等原生键。 */
export function baseOptions(research = false): BasesAllOptions[] {
	return [
		{ type: 'text', key: 'heading', displayName: 'Heading' },
		{ type: 'toggle', key: 'followProperties', displayName: 'Follow properties', default: true },
		{
			type: 'dropdown',
			key: 'preset',
			displayName: 'Preset',
			default: 'none',
			options: {
				none: 'Default',
				library: 'Library',
				index: 'Index',
				spotlight: 'Spotlight',
				research: 'Research Threads',
			},
		},
		{ type: 'toggle', key: 'mappedCards', displayName: 'Add mapped properties to cards', default: false },
		{ type: 'toggle', key: 'remoteCovers', displayName: 'Load remote HTTPS covers', default: false },
		{ type: 'toggle', key: 'tabs', displayName: 'Category tabs', default: false },
		{
			type: 'dropdown',
			key: 'layout',
			displayName: 'Layout',
			default: research ? 'cards' : 'gallery',
			options: research
				? { cards: 'Cards', list: 'List' }
				: { gallery: 'Gallery', cards: 'Cards', list: 'List' },
		},
		{
			type: 'slider',
			key: 'columns',
			displayName: 'Columns',
			min: 1,
			max: 6,
			step: 1,
			default: research ? 1 : 3,
		},
		{
			type: 'slider',
			key: 'pageSize',
			displayName: 'Items per page',
			min: 1,
			max: 100,
			step: 1,
			default: research ? 6 : 12,
		},
		{ type: 'toggle', key: 'showControls', displayName: 'Search and layout controls', default: true },
		{ type: 'toggle', key: 'showCover', displayName: 'Show covers', default: true },
		{
			type: 'dropdown',
			key: 'ratio',
			displayName: 'Cover ratio',
			default: '16:9',
			options: Object.fromEntries(ratios.map((v) => [v, v])),
		},
		{
			type: 'dropdown',
			key: 'density',
			displayName: 'Density',
			default: 'default',
			options: { compact: 'Compact', default: 'Default', comfortable: 'Comfortable' },
		},
		{ type: 'toggle', key: 'tint', displayName: 'Tint icons', default: true },
		{ type: 'toggle', key: 'titleIcons', displayName: 'Title icons', default: true },
		{
			type: 'dropdown',
			key: 'listHeaders',
			displayName: 'List headers',
			default: 'auto',
			options: { auto: 'Automatic', show: 'Show', hide: 'Hide' },
		},
		{
			type: 'group',
			displayName: 'Field mapping',
			items: fields.map((key) => ({
				type: 'property',
				key: key + 'Field',
				displayName: key.charAt(0).toUpperCase() + key.slice(1),
				default: fieldDefaults[key],
			})),
		},
		{
			type: 'text',
			key: 'searchFields',
			displayName: 'Search fields',
			placeholder: 'note.title, note.topic',
		},
		{
			type: 'text',
			key: 'actions',
			displayName: 'Link actions',
			placeholder: 'PDF=note.pdf, Slides=note.slides',
		},
		{
			type: 'text',
			key: 'extraFilters',
			displayName: 'Additional filters (JSON)',
			placeholder: '[{"field":"status","op":"notEmpty"}]',
		},
	];
}
