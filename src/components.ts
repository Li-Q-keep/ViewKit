import type { App } from 'obsidian';
import { collectionOptions, fields } from './config';
import { record } from './records';
import { actions, applyLayout, el, heading, icon, linkText } from './ui';
import type { ViewItem, ViewSpec } from './view-config';
import { renderFlow } from './flow';
import { metricResult } from './metrics';

const staticOptions = collectionOptions(Object.fromEntries(fields.map((key) => [key + 'Field', key])));
const symbols = {
	navigation: 'layout-grid',
	links: 'library',
	framework: 'network',
	metrics: 'chart-no-axes-column',
	timeline: 'history',
	flow: 'workflow',
};

export function renderStatic(app: App, root: HTMLElement, spec: ViewSpec, path: string) {
	const kind = spec.type;
	if (kind === 'collection' || kind === 'heatmap') throw new Error('请选择数据视图。');
	const grid = kind === 'navigation' || kind === 'metrics' || kind === 'links';
	const columns = spec.columns ?? (kind === 'metrics' ? 3 : kind === 'navigation' ? 2 : 1);
	root.replaceChildren();
	applyLayout(root, spec.density ?? 'default', columns, '16:9');
	if (spec.heading) heading(root, spec.heading, spec.icon || symbols[kind]);
	if (spec.description) el(root, 'div', 'vk-subtitle', spec.description);
	const panel = el(root, 'div', (grid ? 'vk-grid ' : '') + 'vk-' + kind);
	if (!spec.items.length) el(panel, 'div', 'vk-empty', '暂无内容');

	if (kind === 'flow') return renderFlow(app, panel, spec, path);

	function draw(item: ViewItem, parent: HTMLElement) {
		const row = record(
			{
				title: item.title,
				link: item.link ?? '',
				icon: item.icon ?? '',
				color: item.color ?? '',
				description: item.description ?? '',
			},
			staticOptions,
			path,
		);
		row.actions = item.actions ?? [];
		const branch = kind === 'framework' && !!item.children?.length;
		const wrapper = el(parent, branch ? 'details' : 'div', 'vk-entry');
		const line = branch ? el(wrapper, 'summary', 'vk-line') : el(wrapper, 'div', 'vk-line');
		if (kind === 'timeline' && item.date) el(line, 'time', 'vk-date', item.date);
		if (row.icon || kind === 'navigation') {
			icon(line, row.icon || 'book-open', row.color, spec.tint ?? kind === 'navigation');
		}
		const body = el(line, 'div', 'vk-copy');
		linkText(app, body, row.title, row.link, path, kind === 'links' ? 'vk-link' : 'vk-title');
		if (kind === 'metrics') {
			const result = metricResult(item, path);
			el(body, 'div', 'vk-value', String(result.value ?? '—'));
			if (result.error) el(body, 'div', 'vk-metric-error', result.error);
		}
		if (row.description) el(body, 'div', 'vk-description', row.description);
		actions(app, body, row);
		if (branch && item.children) {
			const children = el(wrapper, 'div', 'vk-branch');
			for (const child of item.children) draw(child, children);
		}
	}
	for (const item of spec.items) draw(item, panel);
}
