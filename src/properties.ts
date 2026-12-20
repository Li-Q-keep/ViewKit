import type { BasesPropertyId, BasesViewConfig } from 'obsidian';
import type { CollectionOptions } from './config';
import { fields, isField, type FieldMap } from './fields';

export function propertyId(key: string): BasesPropertyId {
	return /^(?:file|formula|note)\..+/.test(key) ? (key as BasesPropertyId) : `note.${key}`;
}

export interface VisibleColumn {
	id: BasesPropertyId;
	label: string;
	role: 'primary' | 'filename' | 'icon' | 'status' | 'description' | 'property' | 'cover' | 'action';
}

/** 原生属性菜单控制展示。颜色、跳转地址、筛选和分类依赖可独立读取。 */
export interface PropertyPlan {
	columns: VisibleColumn[];
	/** 图标所在的列。可为独立图标列，或借用标题、文件名的位置。 */
	iconColumn?: BasesPropertyId;
	title: boolean;
	cover: boolean;
	useFileName?: boolean;
}

function displayName(config: BasesViewConfig, id: BasesPropertyId) {
	return config.getDisplayName(id) || id.slice(id.indexOf('.') + 1);
}

/** 固定列表也沿用 Bases 的列名和别名。Dataview 没有原生视图配置，使用查询字段名。 */
export function standardColumns(mapping: FieldMap, config?: BasesViewConfig): VisibleColumn[] {
	return (['title', 'status', 'description'] as const).map((key) => {
		const id = propertyId(mapping[key]);
		const label = config ? displayName(config, id) : mapping[key];
		return { id, label, role: key === 'title' ? 'primary' : key };
	});
}

export function configureProperties(config: BasesViewConfig, options: CollectionOptions) {
	// 先统一解析字段映射，否则切换 Follow properties 可能丢失自定义图标及颜色。
	const { mapping } = options;
	const mapped = new Set<string>();
	for (const key of fields) {
		const selected = config.getAsPropertyId(key + 'Field');
		if (selected) mapped.add(key);
		mapping[key] = propertyId(selected || mapping[key]);
	}
	if (mapping.cover === 'note.coverlink') options.fallbackCoverField = 'note.cover';
	options.allowRemoteCover = config.get('remoteCovers') === true;
	if (config.get('followProperties') === false) {
		options.fixedColumns = standardColumns(mapping, config);
		return;
	}
	// order 属于 Bases 自身，不能通过视图选项 get('order') 判断是否勾选了列。
	// getOrder() 返回空数组也有明确含义，不能在用户清空选择后回退到默认字段。
	const order = [...new Set(config.getOrder().map(propertyId))];

	// 默认严格跟随原生属性。显式开启卡片补充字段时，列表仍只显示原始选择。
	const listTitle =
		!order.includes(propertyId(mapping.title)) && order.includes('file.name')
			? 'file.name'
			: mapping.title;
	const supplement = config.get('mappedCards') === true;
	if (!supplement || !mapped.has('title')) mapping.title = listTitle;
	const cardOrder = new Set(order);
	if (supplement) {
		if (mapping.title !== listTitle) cardOrder.delete('file.name');
		for (const key of ['title', 'status', 'description', 'cover'] as const) {
			if (mapped.has(key)) cardOrder.add(propertyId(mapping[key]));
		}
	}
	const actionIds = new Set<string>();
	options.actions = options.actions.filter(({ field }) => {
		const id = propertyId(isField(field) ? mapping[field] : field);
		if (!order.includes(id)) return false;
		actionIds.add(id);
		return true;
	});

	// 每个原生属性都必须保留一个位置。封面和操作在卡片上有专门的区域，
	// 但在列表里仍是用户选中的普通列，不能在字段映射阶段丢弃。
	const planFor = (ids: Iterable<BasesPropertyId>, titleId: string): PropertyPlan => {
		const columns = Array.from(ids, (id): VisibleColumn => {
			const label = displayName(config, id);
			let role: VisibleColumn['role'] = 'property';
			if (id === titleId) role = 'primary';
			else if (id === mapping.icon) role = 'icon';
			else if (id === mapping.description) role = 'description';
			else if (id === mapping.status) role = 'status';
			else if (id === mapping.cover) role = 'cover';
			else if (id === 'file.name') role = 'filename';
			else if (actionIds.has(id)) role = 'action';
			return { id, label, role };
		});

		// 显式选择的图标列优先。装饰图标不占用新列，也不改变默认搜索和排序字段。
		const explicit = columns.find((column) => column.role === 'icon');
		const name = columns.find((column) => column.role === 'primary' || column.role === 'filename');
		const iconColumn = explicit?.id ?? (options.titleIcons ? name?.id : undefined);
		return {
			columns,
			iconColumn,
			title: columns.some((c) => c.role === 'primary'),
			cover: columns.some((c) => c.id === mapping.cover),
		};
	};
	options.listProperties = planFor(order, listTitle);
	options.listProperties.useFileName = mapping.title !== listTitle;
	options.properties = planFor(cardOrder, mapping.title);
	const search = config.get('searchFields');
	if (typeof search !== 'string' || !search.trim()) {
		options.searchFields = options.properties.columns.map((column) =>
			column.role === 'primary' ? 'title' : column.id,
		);
		if (options.listProperties.useFileName) options.searchFields.push('file.name');
	}
}

/** 除已选列外只读组件需要的辅助字段，不会枚举整份笔记的所有属性。 */
export function neededProperties(options: CollectionOptions) {
	const { mapping, properties } = options;
	const keys = new Set<string>(
		properties
			? properties.columns.map((c) => c.id)
			: [mapping.title, mapping.description, mapping.status, mapping.cover],
	);
	if (properties ? properties.iconColumn : options.titleIcons) {
		keys.add(mapping.icon);
		keys.add(mapping.color);
	}
	if (!properties || properties.title || properties.iconColumn) keys.add(mapping.link);
	if (!properties || (options.tabs && options.showControls)) keys.add(mapping.category);
	if (options.fallbackCoverField && keys.has(mapping.cover)) keys.add(options.fallbackCoverField);
	return keys;
}
