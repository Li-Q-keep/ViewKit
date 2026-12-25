import type { App } from 'obsidian';
import { accent, cover, el, icon, linkText } from './ui';
import type { FlowBlock, ViewSpec } from './view-config';

/** 顺序就是文档顺序。分隔符置于两行之间，增删或重排时无需维护连线。 */
export function renderFlow(app: App, panel: HTMLElement, spec: ViewSpec, path: string) {
	const list = spec.variant === 'list';
	panel.dataset.variant = list ? 'list' : 'flow';
	panel.setAttribute('role', 'list');
	function draw(parent: HTMLElement, item: FlowBlock) {
		const block = el(parent, 'div', 'vk-flow-block');
		block.setCssProps({ '--vk-flow-color': accent(item.color || 'blue') });
		block.classList.toggle('vk-filled', !!item.background);
		if (item.image) {
			// 使用和资料封面相同的延迟加载与错误回退，禁止网络图片。
			const frame = cover(
				app,
				block,
				{ title: item.title, sourcePath: path, cover: item.image },
				false,
				true,
			);
			frame.title = item.image;
		}
		const copy = el(block, 'div', 'vk-flow-copy');
		const head = el(copy, 'div', 'vk-flow-head');
		if (item.icon) icon(head, item.icon, item.color || 'blue', spec.tint);
		linkText(app, head, item.title, item.link ?? '', path, 'vk-title');
		if (item.description) el(copy, 'div', 'vk-flow-body', item.description);
		if (item.caption) el(copy, 'div', 'vk-flow-caption', item.caption);
	}
	for (const [index, item] of spec.items.entries()) {
		if (index) {
			const separator = el(panel, 'div', 'vk-flow-separator');
			separator.setAttribute('aria-hidden', 'true');
			if (!list) icon(separator, 'arrow-down', 'blue');
		}
		const row = el(panel, 'div', 'vk-flow-row');
		row.setAttribute('role', 'listitem');
		draw(row, item);
		if (item.compare) draw(row, item.compare);
	}
}
