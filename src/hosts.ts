import {
	FileView,
	MarkdownRenderChild,
	Notice,
	type App,
	type MarkdownPostProcessorContext,
	type Plugin,
	type TFile,
	type WorkspaceLeaf,
} from 'obsidian';
import { renderStatic } from './components';
import { ViewEditor } from './editor';
import { ViewPicker } from './data-editor';
import { editingTarget, insertionTarget, parseInline } from './inline';
import { MetricCache } from './metrics';
import { queryData, renderDynamic, type QueryData } from './dynamic';
import { button, el } from './ui';
import { parseView, reference, viewPath, type ViewSpec } from './view-config';

const fileType = 'viewkit-file';

function showError(root: HTMLElement, error: unknown) {
	root.replaceChildren();
	el(root, 'div', 'vk-error', error instanceof Error ? error.message : '无法读取组件。').setAttribute(
		'role',
		'alert',
	);
}

/** 只同步通过本编辑器保存的文件，无需为全库文件变更注册监听器。 */
class ViewStore {
	readonly mounted = new Set<Surface>();
	constructor(readonly app: App) {}
	dispose() {
		for (const view of this.mounted) view.dispose();
	}

	edit(path: string, spec: ViewSpec | null = null, original?: string) {
		const { vault, workspace } = this.app;
		const target = spec ? undefined : insertionTarget(this.app);
		new ViewEditor(
			this.app,
			path,
			spec,
			async (input, draft) => {
				const dest = viewPath(input);
				const affected = [...this.mounted].filter((view) => view.path === dest);
				const content = JSON.stringify(draft, null, 2) + '\n';
				if (original !== undefined) {
					const file = vault.getFileByPath(path);
					if (!file || path !== dest) throw new Error('文件已移动，请重新打开。');
					await vault.process(file, (current) => {
						// 读取、比对、写入在同一次 process 内完成，避免覆盖其他窗口刚提交的修改。
						if (current !== original)
							throw new Error('文件已更改。请重新打开组件以免覆盖其他修改。');
						return content;
					});
				} else {
					if (vault.getAbstractFileByPath(dest)) throw new Error('文件已存在，请更换名称。');
					const folder = dest.slice(0, Math.max(0, dest.lastIndexOf('/')));
					if (folder && !vault.getFolderByPath(folder)) await vault.createFolder(folder);
					const created = await vault.create(dest, content);
					await workspace.getLeaf('tab').openFile(created);
				}
				for (const view of affected) if (this.mounted.has(view)) void view.show();
			},
			target,
		).open();
	}
}

interface InlineSource {
	raw: string;
	context: MarkdownPostProcessorContext;
	node: HTMLElement;
}

/** 独立文件和 Markdown 引用共用一次挂载流程。每个实例只持有自己的查询结果。 */
class Surface {
	private generation = 0;
	private cache?: { query: string; data: QueryData };
	private metrics = new MetricCache();
	private unmount?: () => void;
	private readonly root: HTMLElement;
	constructor(
		private store: ViewStore,
		parent: HTMLElement,
		readonly path: string,
		standalone = false,
		private inline?: InlineSource,
	) {
		this.root = el(parent, 'div', standalone ? 'viewkit vk-file' : 'viewkit vk-embed');
		store.mounted.add(this);
	}
	async show(force = false) {
		// 每次刷新和卸载都使旧票号失效。每个 await 返回后先检查，防止旧数据覆盖新视图。
		const ticket = ++this.generation;
		this.unmount?.();
		this.unmount = undefined;
		if (force) {
			this.cache = undefined;
			this.metrics.clear();
		}
		const { app } = this.store;
		const { root, path } = this;
		root.replaceChildren();
		const tools = el(root, 'div', 'vk-util');
		const canvas = el(root, 'div', 'vk-canvas');
		button(
			tools,
			'刷新组件',
			() => {
				void this.show(true);
			},
			'refresh-cw',
		);
		try {
			let spec: ViewSpec;
			const inline = this.inline;
			if (inline) {
				// 直接消费 Obsidian 传入的围栏内容。渲染内联组件时不读取整篇笔记。
				spec = parseInline(inline.raw);
				button(
					tools,
					'编辑组件',
					() => {
						const target = editingTarget(app, inline.context, inline.node, inline.raw);
						new ViewEditor(app, path, spec, undefined, target).open();
					},
					'sliders-horizontal',
				);
			} else {
				const file = app.vault.getFileByPath(path);
				if (!file) throw new Error('未找到组件文件 · ' + path);
				const raw = await app.vault.read(file);
				if (this.generation !== ticket) return;
				spec = parseView(raw);
				button(tools, '编辑组件', () => this.store.edit(path, spec, raw), 'sliders-horizontal');
			}
			if (spec.type === 'collection' || spec.type === 'heatmap') {
				// 映射和外观不会改变 DQL 结果。只有查询文本变更或强制刷新才重新查询。
				if (spec.query && this.cache?.query !== spec.query) {
					const data = await queryData(spec.query, path);
					if (this.generation !== ticket) return;
					this.cache = { query: spec.query, data };
				}
				this.unmount = renderDynamic(
					app,
					canvas,
					spec,
					path,
					spec.query ? this.cache?.data : undefined,
				);
			} else if (spec.type === 'metrics' && spec.items.some((item) => item.metric)) {
				const resolved = await this.metrics.resolve(spec, path);
				if (this.generation === ticket) renderStatic(app, canvas, resolved, path);
			} else {
				renderStatic(app, canvas, spec, path);
			}
		} catch (error) {
			if (this.generation === ticket) showError(canvas, error);
		}
	}
	dispose() {
		this.generation++;
		this.metrics.clear();
		this.cache = undefined;
		this.unmount?.();
		this.unmount = undefined;
		this.store.mounted.delete(this);
		this.root.remove();
	}
}

class ViewFile extends FileView {
	private surface?: Surface;
	constructor(
		leaf: WorkspaceLeaf,
		private store: ViewStore,
	) {
		super(leaf);
	}
	getViewType() {
		return fileType;
	}
	getIcon() {
		return 'panels-top-left';
	}
	async onLoadFile(file: TFile) {
		this.surface?.dispose();
		this.surface = new Surface(this.store, this.contentEl, file.path, true);
		await this.surface.show();
	}
	async onRename(file: TFile) {
		await super.onRename(file);
		if (this.surface && this.surface.path !== file.path) await this.onLoadFile(file);
	}
	onUnloadFile(file: TFile) {
		this.surface?.dispose();
		this.surface = undefined;
		return super.onUnloadFile(file);
	}
	onunload() {
		this.surface?.dispose();
	}
}

class Embed extends MarkdownRenderChild {
	constructor(
		container: HTMLElement,
		private store: ViewStore,
		private source: string,
		private context: MarkdownPostProcessorContext,
	) {
		super(container);
	}
	onload() {
		try {
			const inline = this.source.trimStart().startsWith('{');
			const path = inline ? this.context.sourcePath : reference(this.source);
			const binding = inline
				? { raw: this.source, context: this.context, node: this.containerEl }
				: undefined;
			const surface = new Surface(this.store, this.containerEl, path, false, binding);
			this.register(() => surface.dispose());
			void surface.show();
		} catch (error) {
			const box = el(this.containerEl, 'div', 'viewkit');
			showError(box, error);
			this.register(() => box.remove());
		}
	}
}

export function registerHosts(plugin: Plugin) {
	const store = new ViewStore(plugin.app);
	plugin.register(() => store.dispose());
	plugin.registerView(fileType, (leaf) => new ViewFile(leaf, store));
	plugin.registerExtensions(['view'], fileType);
	plugin.registerMarkdownCodeBlockProcessor('viewkit', (source, container, ctx) => {
		ctx.addChild(new Embed(container, store, source, ctx));
	});
	const create = () => store.edit('Views/Untitled.view');
	plugin.addRibbonIcon('layout-grid', '新建组件', create).classList.add('vk-create-ribbon');
	plugin.addCommand({
		id: 'create-view',
		name: '新建组件',
		callback: create,
	});
	plugin.addCommand({
		id: 'insert-view',
		name: '插入组件引用',
		editorCallback: (editor) =>
			new ViewPicker(
				plugin.app,
				(file) => {
					try {
						editor.replaceSelection(
							['```viewkit', 'path: ' + viewPath(file.path), '```', ''].join('\n'),
						);
					} catch {
						new Notice('无法插入此路径。');
					}
				},
				'选择要插入的 .view 文件',
			).open(),
	});
}
