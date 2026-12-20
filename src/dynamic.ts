import type { App } from 'obsidian';
import { Collection } from './collection';
import { collectionOptions, fields } from './config';
import type { QueryData } from './dataview';
import { matches } from './filters';
import { heatmap } from './heatmap';
import { field, record } from './records';
import { applyLayout } from './ui';
import { ThreadCollection } from './threads/collection';
import { threadOptions, threadFolderRows, threadRow } from './threads/model';
import { templateKey, type ViewSpec } from './view-config';

export { queryData, type QueryData } from './dataview';

export function renderDynamic(
	app: App,
	root: HTMLElement,
	spec: ViewSpec,
	path: string,
	data?: QueryData,
	preview = false,
) {
	root.replaceChildren();
	if (templateKey(spec) === 'research') {
		const opts = threadOptions(spec, spec.query ? 'query' : 'folder', preview);
		// 查询结果不携带编辑权限，即使返回了真实文件的路径。
		const rows = spec.query
			? (data ?? []).map((source) =>
					threadRow(
						app,
						opts,
						source.cells,
						source.path ? app.vault.getFileByPath(source.path) : null,
						null,
						source.label,
					),
				)
			: threadFolderRows(app, opts);
		const threads = new ThreadCollection(app, root);
		threads.update(rows, opts);
		return () => threads.dispose();
	}
	const mapping = spec.fields ?? {};
	const props = Object.fromEntries(fields.map((k) => [k + 'Field', mapping[k]?.trim() || k]));
	const options = { ...collectionOptions({ ...spec, ...props }), coverMapped: !!mapping.cover };
	const rows = (data ?? []).map((source) =>
		record(source.cells, options, source.path || path, source.label, source.path),
	);
	if (spec.type === 'heatmap') {
		applyLayout(root, options.density, options.columns, options.ratio);
		const items = spec.query
			? rows
					.filter((row) => matches(row, options.filters))
					.map((row) => ({
						title: row.title,
						link: row.link,
						date: field(row, mapping.date || 'date').slice(0, 10),
						value: field(row, mapping.value || 'value') || 1,
					}))
			: spec.items;
		heatmap(app, root, spec, items, path);
		return () => root.replaceChildren();
	}
	const collection = new Collection(app, root);
	collection.update(rows, options);
	return () => collection.dispose();
}
