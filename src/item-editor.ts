import type { App } from 'obsidian';
import { ViewPicker } from './data-editor';
import { button, el, imageExtension } from './ui';
import { metricEditor } from './metric-editor';
import type { FlowBlock, ViewItem, ViewSpec } from './view-config';

/** 每次编辑器切换草稿时，重新绑定当前条目。折叠的子树在展开时才创建表单控件。 */
export class ItemEditor {
	constructor(
		private app: App,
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
		el(form, 'div', 'vk-section-name', this.draft.type === 'flow' ? '图文行' : '条目');
		if (this.draft.type === 'flow')
			el(
				form,
				'div',
				'vk-hint',
				'一条对应一行。可在同一行添加对比块，窄屏自动上下排列。缩略图始终在文字左侧。',
			);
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
				if (this.draft.type === 'flow') {
					this.flowBlock(body, item);
					if (item.compare) {
						const other = item.compare;
						el(body, 'div', 'vk-section-name', '右侧对比块');
						this.input(body, 'compare-title', '对比标题', other.title, (v) => {
							other.title = v;
						});
						this.flowBlock(body, other);
					}
					button(body, item.compare ? '移除对比块' : '添加并排对比块', () => {
						if (item.compare) delete item.compare;
						else item.compare = { title: '对比项', color: 'purple', background: true };
						redraw(item);
						root
							.querySelector<HTMLInputElement>('details[open] input[name="compare-title"]')
							?.select();
					}).classList.add('vk-compare');
				} else if (this.draft.type === 'heatmap') {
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
		button(root, parent ? '添加子项' : this.draft.type === 'flow' ? '添加一行' : '添加条目', () => {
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

	private flowBlock(parent: HTMLElement, item: FlowBlock) {
		const body = el(parent, 'label', 'vk-field');
		el(body, 'span', '', '正文');
		const text = el(body, 'textarea', 'vk-flow-input');
		text.rows = 2;
		text.name = 'description';
		text.value = item.description ?? '';
		text.oninput = () => {
			item.description = text.value;
			this.preview();
		};
		this.input(
			parent,
			'caption',
			'注释',
			item.caption,
			(v) => {
				item.caption = v;
			},
			'补充说明、参数或数据来源',
		);
		const pair = el(parent, 'div', 'vk-pair');
		this.input(pair, 'icon', 'Lucide 图标', item.icon, (v) => {
			item.icon = v;
		});
		this.input(
			pair,
			'color',
			'主题色',
			item.color,
			(v) => {
				item.color = v;
			},
			'blue 或 #527eac',
		);
		const wrap = el(parent, 'label', 'vk-toggle');
		const fill = el(wrap, 'input');
		fill.type = 'checkbox';
		fill.name = 'background';
		fill.checked = !!item.background;
		fill.onchange = () => {
			item.background = fill.checked;
			this.preview();
		};
		el(wrap, 'span', '', '用主题色填充浅色卡片');
		const picker = el(parent, 'div', 'vk-picker-field');
		const input = this.input(
			picker,
			'image',
			'缩略图',
			item.image,
			(v) => {
				item.image = v;
			},
			'库内图片路径或 [[示例.png]]',
		);
		button(
			picker,
			'选择库内图片',
			() => {
				new ViewPicker(
					this.app,
					(file) => {
						input.value = item.image = file.path;
						this.preview();
					},
					'搜索库内图片',
					imageExtension,
				).open();
			},
			'image',
		);
		this.input(
			parent,
			'link',
			'标题链接',
			item.link,
			(v) => {
				item.link = v;
			},
			'可选 · [[内部链接]] 或 https://…',
		);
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
