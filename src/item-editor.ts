import { button, el } from './ui';
import { metricEditor } from './metric-editor';
import type { ViewItem, ViewSpec } from './view-config';

/** 每次编辑器切换草稿时，重新绑定当前条目。折叠的子树在展开时才创建表单控件。 */
export class ItemEditor {
	constructor(
		private draft: ViewSpec,
		private input: (
			parent: HTMLElement,
			name: string,
			label: string,
			value: string | number | undefined,
			update: (value: string) => void,
			hint?: string,
		) => HTMLInputElement,
		private preview: () => void,
		private sourcePath: () => string = () => '',
	) {}
	draw(form: HTMLElement) {
		const items = this.draft.items;
		el(form, 'div', 'vk-section-name', '条目');
		this.entries(el(form, 'div', 'vk-entries'), items, 1, items[0]);
	}

	private entries(
		root: HTMLElement,
		list: ViewItem[],
		depth: number,
		selected?: ViewItem,
		parent?: ViewItem,
	) {
		root.replaceChildren();
		const redraw = (item?: ViewItem) => {
			if (parent) parent.children = list;
			this.entries(root, list, depth, item, parent);
			this.preview();
		};
		list.forEach((item, index) => {
			const box = el(root, 'details', 'vk-edit-entry');
			const title = el(box, 'summary', '', item.title || '新条目');
			const edit = () => {
				const body = el(box, 'div', 'vk-entry-form');
				this.input(body, 'title', '标题', item.title, (v) => {
					item.title = v;
					title.textContent = v || '新条目';
				});
				if (this.draft.type === 'heatmap') {
					const pair = el(body, 'div', 'vk-pair');
					this.input(pair, 'date', '日期', item.date, (v) => {
						item.date = v;
					}).type = 'date';
					const value = this.input(pair, 'value', '数值', item.value ?? 1, (v) => {
						item.value = Number(v);
					});
					value.type = 'number';
					value.min = '0';
					this.input(
						body,
						'link',
						'目标',
						item.link,
						(v) => {
							item.link = v;
						},
						'选填 · 笔记路径或 https://…',
					);
				} else {
					if (this.draft.type === 'metrics')
						metricEditor(body, item, this.sourcePath, this.preview);
					if (this.draft.type === 'timeline')
						this.input(body, 'date', '日期', item.date, (v) => {
							item.date = v;
						});
					this.input(body, 'description', '描述', item.description, (v) => {
						item.description = v;
					});
					this.input(
						body,
						'link',
						'目标',
						item.link,
						(v) => {
							item.link = v;
						},
						'笔记路径、[[内部链接]] 或 https://…',
					);
					const pair = el(body, 'div', 'vk-pair');
					this.input(
						pair,
						'icon',
						'Lucide 图标',
						item.icon,
						(v) => {
							item.icon = v;
						},
						'book-open',
					);
					this.input(
						pair,
						'color',
						'图标颜色',
						item.color,
						(v) => {
							item.color = v;
						},
						'blue 或 #527eac',
					);
					this.actions(el(body, 'div', 'vk-entries'), item);
				}
				if (this.draft.type === 'framework' && depth < 12) {
					this.entries(
						el(body, 'div', 'vk-entries'),
						item.children ?? [],
						depth + 1,
						undefined,
						item,
					);
				}
				const tools = el(body, 'div', 'vk-editor-row');
				button(
					tools,
					'上移',
					() => {
						list.splice(index, 1);
						list.splice(index - 1, 0, item);
						redraw(item);
					},
					'arrow-up',
				).disabled = !index;
				button(
					tools,
					'下移',
					() => {
						list.splice(index, 1);
						list.splice(index + 1, 0, item);
						redraw(item);
					},
					'arrow-down',
				).disabled = index === list.length - 1;
				button(
					tools,
					'删除条目',
					() => {
						list.splice(index, 1);
						redraw();
					},
					'trash-2',
				);
			};
			box.open = selected === item;
			if (box.open) edit();
			box.ontoggle = () => {
				if (box.open && box.children.length === 1) edit();
			};
		});
		button(root, parent ? '添加子项' : '添加条目', () => {
			const item: ViewItem = { title: '新条目' };
			if (this.draft.type === 'heatmap') {
				const date = new Date();
				item.date =
					this.draft.end ??
					new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
				item.value = 1;
			}
			list.push(item);
			redraw(item);
			root.querySelector<HTMLInputElement>(':scope > details[open] input[name="title"]')?.select();
		}).classList.add(parent ? 'vk-add-child' : 'vk-add-item');
	}

	private actions(root: HTMLElement, item: ViewItem) {
		root.replaceChildren();
		item.actions?.forEach((action, i) => {
			const row = el(root, 'div', 'vk-editor-row');
			this.input(
				row,
				'label',
				'操作名',
				action.label,
				(v) => {
					action.label = v;
				},
				'PDF',
			);
			this.input(row, 'actionLink', '链接', action.link, (v) => {
				action.link = v;
			});
			button(
				row,
				'删除链接',
				() => {
					item.actions?.splice(i, 1);
					this.actions(root, item);
					this.preview();
				},
				'x',
			);
		});
		button(root, '添加操作链接', () => {
			(item.actions ??= []).push({ label: '', link: '' });
			this.actions(root, item);
			root.querySelector<HTMLInputElement>('.vk-editor-row:last-of-type input')?.focus();
		}).classList.add('vk-add-action');
	}
}
