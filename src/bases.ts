import {
	BasesView,
	type Plugin,
	type QueryController,
	type BasesViewConfig,
	type BasesAllOptions,
} from 'obsidian';
import { baseOptions, collectionOptions } from './config';
import { baseProperties, fromBase } from './base-adapter';
import { Collection } from './collection';
import { el } from './ui';
import { configureProperties } from './properties';

import { ThreadCollection } from './threads/collection';
import { threadBaseControls, threadBaseOptions, threadFromFile, threadSources } from './threads/model';

// 仅在科研预设下显示项目写入和字段选项，不改动普通视图已保存的设置。
function viewOptions(config: BasesViewConfig): BasesAllOptions[] {
	if (config?.get('preset') !== 'research') return baseOptions();
	const controls = baseOptions(true);
	const hidden = new Set([
		'followProperties',
		'tabs',
		'showCover',
		'ratio',
		'listHeaders',
		'remoteCovers',
		'mappedCards',
	]);
	const visible = controls.filter((control) => !('items' in control) && !hidden.has(control.key));
	return [...visible, ...threadBaseControls()];
}

const viewType = 'viewkit-collection';
// 只有组选项包含 items。按结构拆组，无须依赖新版才引入的文件和文件夹选项类型。
const optionKeys = baseOptions().flatMap((option) =>
	'items' in option ? option.items.map((item) => item.key) : [option.key],
);

class CollectionView extends BasesView {
	readonly type = viewType;
	private readonly root: HTMLElement;
	private collection?: Collection | ThreadCollection;

	constructor(controller: QueryController, parent: HTMLElement) {
		super(controller);
		this.root = parent.ownerDocument.createElement('div');
		this.root.className = 'viewkit vk-bases';
		parent.append(this.root);
	}

	onDataUpdated() {
		// 只取本插件注册过的键，保留 false 等显式值，避免空值覆盖预设。
		const raw = Object.fromEntries(
			optionKeys.map((k) => [k, this.config.get(k)] as const).filter(([, v]) => v != null),
		);
		try {
			if (raw.preset === 'research') {
				const opts = threadBaseOptions(this.config, raw);
				const projects = this.data.data
					.map((entry) => threadFromFile(this.app, opts, entry.file, entry))
					.filter((row) => row !== undefined);
				if (!(this.collection instanceof ThreadCollection)) {
					this.collection?.dispose();
					this.collection = new ThreadCollection(this.app, this.root);
				}
				this.collection.update(threadSources(projects, opts), opts);
				return;
			}
			if (this.collection instanceof ThreadCollection) {
				this.collection.dispose();
				this.collection = undefined;
			}
			const options = collectionOptions(raw);
			configureProperties(this.config, options);
			this.collection ??= new Collection(this.app, this.root);
			const properties = baseProperties(options);
			const rows = this.data.data.map((entry) => fromBase(entry, options, properties));
			this.collection.update(rows, options);
		} catch (error) {
			this.collection?.dispose();
			this.collection = undefined;
			this.root.replaceChildren();
			el(this.root, 'div', 'vk-error', error instanceof Error ? error.message : '请检查视图配置。');
		}
	}

	onunload() {
		this.collection?.dispose();
		this.collection = undefined;
		this.root.remove();
	}
}

export function registerCollection(plugin: Plugin) {
	return plugin.registerBasesView(viewType, {
		name: 'ViewKit collection',
		icon: 'lucide-layout-grid',
		options: viewOptions,
		factory: (controller, el) => new CollectionView(controller, el),
	});
}
