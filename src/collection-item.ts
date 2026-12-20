import { Notice, type App } from 'obsidian';
import type { CollectionOptions } from './config';
import { standardColumns, type VisibleColumn } from './properties';
import type { Row } from './records';
import { actions, cover, el, icon, linkText, target } from './ui';

function glyph(app: App, parent: HTMLElement, row: Row, opts: CollectionOptions, standalone: boolean) {
	const holder = standalone ? linkText(app, parent, '', row.link, row.sourcePath, 'vk-icon-link') : parent;
	if (standalone) holder.setAttribute('aria-label', row.title);
	const symbol = icon(holder, row.icon || 'file-text', row.color, opts.tint);
	symbol.title = row.icon;
}

/** 文件名始终指向笔记本身。标题可以跳转到单独配置的文档。 */
function nameLink(app: App, parent: HTMLElement, row: Row, filename = false) {
	if (filename) {
		linkText(
			app,
			parent,
			row.values['file.name'] || '—',
			row.sourcePath,
			row.sourcePath,
			'vk-name vk-filename',
		);
	} else {
		linkText(app, parent, row.title, row.link, row.sourcePath, 'vk-title vk-name').title = row.title;
	}
}

/** 属性名留给表头、悬停提示和辅助技术，正文只写值。 */
function extra(app: App, body: HTMLElement, row: Row, column: VisibleColumn) {
	const item = el(body, 'div', 'vk-property');
	item.dataset.property = column.id;
	item.setAttribute('aria-label', column.label);
	item.title = column.label;
	const value = row.values[column.id] ?? '';
	const file = column.id === 'file.name' || column.id === 'file.path';
	const clickable =
		file || column.role === 'action' || column.role === 'cover' || /^(?:https?:\/\/|!?\[\[)/i.test(value);
	const cell =
		clickable && value
			? linkText(app, item, value, file ? row.sourcePath : value, row.sourcePath, 'vk-property-value')
			: el(item, 'span', 'vk-property-value', value || '—');
	if (value) cell.title = column.label + ' · ' + value;
	return item;
}

/** 触屏没有悬停提示。只对普通值显示短提示，链接仍由原来的点击事件打开。 */
function metadataLine(footer: HTMLElement) {
	const line = el(footer, 'div', 'vk-meta');
	line.onpointerup = (event) => {
		if (event.pointerType !== 'touch' || event.button !== 0) return;
		const value = (event.target as Element).closest<HTMLElement>('span.vk-property-value');
		if (value?.title) new Notice(value.title, 1800);
	};
	return line;
}

function listCell(app: App, body: HTMLElement, row: Row, options: CollectionOptions, column: VisibleColumn) {
	const plan = options.listProperties;
	switch (column.role) {
		case 'icon': {
			const cell = el(body, 'div', 'vk-top vk-icon-cell');
			glyph(app, cell, row, options, !plan?.title);
			return cell;
		}
		case 'filename':
		case 'primary': {
			const cell = el(body, 'div', 'vk-top vk-name-cell');
			if (plan ? plan.iconColumn === column.id : options.titleIcons)
				glyph(app, cell, row, options, false);
			const displayRow = plan?.useFileName
				? { ...row, title: row.values['file.name'] || '—', link: row.sourcePath }
				: row;
			nameLink(app, cell, displayRow, column.role === 'filename');
			return cell;
		}
		case 'status':
			return el(body, 'span', 'vk-status', row.status || (plan ? '—' : ''));
		case 'description':
			return el(body, 'div', 'vk-description', row.description || (plan ? '—' : ''));
		default:
			return extra(app, body, row, column);
	}
}

// 最小宽度以正文字号为单位。剩余空间优先分配给名称和简介。
const tracks = {
	primary: { min: 11, weight: 2.8 },
	filename: { min: 11, weight: 2.8 },
	description: { min: 11, weight: 2.3 },
	status: { min: 5, weight: 1 },
	property: { min: 7, weight: 1.5 },
	icon: { min: 2, weight: 0 },
	cover: { min: 8, weight: 1.5 },
	action: { min: 8, weight: 1.5 },
};

/** 表头和所有行使用同一份列宽。只在空间不足时横向滚动，不根据列数改写行结构。 */
function setupList(grid: HTMLElement, options: CollectionOptions) {
	const columns =
		options.listProperties?.columns ?? options.fixedColumns ?? standardColumns(options.mapping);
	grid.classList.add('vk-ordered');
	const sizes = columns.map((column) => tracks[column.role]);
	const minimum = sizes.reduce((width, column) => width + column.min, 0);
	grid.setCssProps({
		'--vk-tracks': sizes
			.map(({ min, weight }) => (weight ? `minmax(${min}em, ${weight}fr)` : `${min}em`))
			.join(' '),
		'--vk-row-min': `calc(${minimum}em + ${columns.length - 1} * var(--vk-pad) + 4px)`,
	});
	const extraFields = columns.some((c) => ['property', 'filename', 'cover', 'action'].includes(c.role));
	if (options.listHeaders === 'show' || (options.listHeaders === 'auto' && extraFields)) {
		const header = el(grid, 'div', 'vk-columns');
		for (const column of columns) {
			const name = el(header, 'span', '', column.label);
			name.dataset.property = column.id;
			name.title = column.label;
		}
	}
	return columns;
}

function renderCard(app: App, item: HTMLElement, row: Row, opts: CollectionOptions) {
	const plan = opts.properties;
	// 图片与操作已有独立区域，无法呈现为图片或按钮的非空值仍可作为属性阅读。
	const frame = plan ? plan.cover : opts.fixedColumns || opts.coverMapped || row.cover;
	const image =
		opts.showCover && frame
			? cover(app, item, row, opts.allowRemoteCover, !!plan && !plan.title)
			: undefined;
	const body = el(item, 'div', 'vk-body');
	const showIcon = plan ? !!plan.iconColumn : opts.titleIcons;
	const top = !plan || showIcon || plan.title ? el(body, 'div', 'vk-top') : body;
	if (showIcon) glyph(app, top, row, opts, !!plan && !plan.title);
	if (!plan || plan.title) nameLink(app, top, row);
	if (row.status && (!plan || plan.columns.some((c) => c.role === 'status')))
		el(top, 'span', 'vk-status', row.status).title = row.status;
	if (row.description && (!plan || plan.columns.some((c) => c.role === 'description')))
		el(body, 'div', 'vk-description', row.description).title = row.description;
	// 同一行收纳附加值和操作入口。缺项不占位，数值 0 与布尔值 false 已规范化为非空文本。
	const footer = el(body, 'div', 'vk-card-footer');
	let metadata: HTMLElement | undefined;
	for (const column of plan?.columns ?? []) {
		const value = row.values[column.id];
		if (!value?.trim()) continue;
		if (
			column.role === 'property' ||
			column.role === 'filename' ||
			(column.role === 'cover' && !image && opts.listProperties?.cover) ||
			(column.role === 'action' && !target(value))
		) {
			metadata ??= metadataLine(footer);
			extra(app, metadata, row, column);
		}
	}
	actions(app, footer, row);
	if (!footer.childElementCount) footer.remove();
	if (!body.childElementCount && !image) el(body, 'span', 'vk-description', '—');
}

/** 只接收当前页的记录，每页计算一次列布局。 */
export function renderItems(app: App, grid: HTMLElement, rows: Row[], options: CollectionOptions) {
	const columns = options.layout === 'list' ? setupList(grid, options) : undefined;
	for (const row of rows) {
		const item = el(grid, 'article', 'vk-item');
		if (!columns) {
			renderCard(app, item, row, options);
			continue;
		}
		const body = el(item, 'div', 'vk-body');
		for (const column of columns) {
			const cell = listCell(app, body, row, options, column);
			cell.dataset.property = column.id;
			cell.setAttribute('aria-label', column.label);
			cell.title = column.label;
		}
		// 跟随原生字段时，操作目标已经在对应的列中呈现。
		if (!options.properties) actions(app, body, row);
	}
}
