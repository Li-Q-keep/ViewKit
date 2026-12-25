import { type App, type BasesPropertyId, TFile, TFolder, NullValue } from 'obsidian';
import { hasOwnKey } from '../compat';
import { isField } from '../fields';
import type { Raw } from '../config';
import type { Row } from '../records';
import type { ThreadOptions, ThreadChoice } from './settings';
export * from './settings';

export interface ThreadLink {
	label: string;
	glyph: string;
	url: string;
	kind: string;
}
export interface ThreadJournal {
	memo: string;
	resume: string;
	milestone: string;
	links: string[];
	editableLinks: string[];
}
export interface ThreadRow extends Row {
	progress: string;
	resume: string;
	stage: string;
	checkpoint: string;
	deadline: string;
	links: ThreadLink[];
	folder: string;
	file: TFile | null;
	props: Raw;
	domains: string[];
	propertyResume: string;
	journal: ThreadJournal | null;
	journalError?: boolean;
	readme: boolean;
	/** 只有直接从库中取得的项目文件才可写。查询和预览不得生成此对象。 */
	logTarget?: { file: TFile; path: string };
}
interface Entry {
	getValue: (id: BasesPropertyId) => unknown;
}
export function threadValue(value: unknown): string {
	if (value == null || value === NullValue.value) return '';
	// 仅展平一层列表，避免循环 YAML 锚点或复杂嵌套值耗尽调用栈。
	if (Array.isArray(value))
		return value
			.filter((item) => !Array.isArray(item))
			.map(threadValue)
			.filter(Boolean)
			.join(', ');
	if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
		return String(value).trim();
	if (
		typeof value === 'object' &&
		typeof value.toString === 'function' &&
		value.toString !== Object.prototype.toString
	) {
		const display: unknown = value.toString.call(value);
		return typeof display === 'string' ? display.trim() : '';
	}
	return '';
}
export function threadFieldValues(value: unknown): string[] {
	return (Array.isArray(value) ? value : [value]).map(threadValue).filter(Boolean);
}
function threadChoiceId(choices: ThreadChoice[], value: string) {
	const name = value.toLowerCase();
	return (
		choices.find((item) => item.id.toLowerCase() === name || item.label.toLowerCase() === name)?.id ??
		value
	);
}
function statusId(choices: ThreadChoice[], value: string) {
	const id = threadChoiceId(choices, value);
	// 尊重用户定义的状态，只有未定义 pause 时才兼容旧拼写。
	if (id.toLowerCase() === 'pause' && !choices.some((s) => s.id === id))
		return choices.find((s) => s.id === 'paused')?.id ?? id;
	return id;
}

/** 以完整目录段匹配，避免将 Inbox-old 当成 Inbox 的子目录。 */
export function inThreadInbox(t: ThreadOptions['thread'], path: string) {
	return !!t.inboxFolder && (path === t.inboxFolder || path.startsWith(t.inboxFolder + '/'));
}

export function threadRow(
	app: App,
	options: ThreadOptions,
	data: Raw,
	file: TFile | null,
	entry?: Entry | null,
	label = '',
): ThreadRow {
	const t = options.thread;
	const path = file?.path || '';
	const name = file?.basename || label;
	const folder = path.split('/').slice(0, -1).join('/');
	const readme = t.source !== 'query' && /^readme$/i.test(name);
	const values = Object.create(null) as Record<string, string>;
	const get = (id: string): string => {
		if (hasOwnKey(values, id)) return values[id] ?? '';
		let value: unknown;
		if (t.source !== 'query' && id === 'file.name') value = name;
		else if (t.source !== 'query' && id === 'file.path') value = path;
		else if (entry && /^(?:file|formula)\./.test(id)) {
			try {
				value = entry.getValue(id as BasesPropertyId);
			} catch {
				return '';
			}
		} else if (hasOwnKey(data, id)) value = data[id];
		return (values[id] = threadValue(value));
	};
	const keys = t.fields;
	const row: ThreadRow = {
		actions: [],
		title: get(keys.title) || (readme && folder.split('/').pop()) || name || 'Untitled',
		description: get(keys.summary),
		progress: get(keys.progress),
		resume: get(keys.resume),
		category: get(keys.domains),
		status: statusId(t.statuses, get(keys.status)),
		stage: threadChoiceId(t.stages, get(keys.stage)),
		color: get(keys.color),
		icon: get(keys.icon),
		cover: get('cover'),
		sourcePath: path,
		link: path,
		checkpoint: get(keys.checkpoint),
		deadline: get(keys.deadline),
		values,
		links: [],
		folder,
		file,
		props: { ...data },
		domains: threadFieldValues(data[keys.domains] ?? get(keys.domains)),
		propertyResume: get(keys.resume),
		journal: null,
		readme,
	};
	const linked = new Set<string>();
	const addLink = (id: string, label: string, glyph: string, kind = id) => {
		const raw = hasOwnKey(data, id) ? data[id] : get(id);
		for (const url of threadFieldValues(raw)) {
			if (linked.has(url)) continue;
			linked.add(url);
			row.links.push({ label, glyph, url, kind });
		}
	};
	for (const [key, caption, glyph] of [
		['workspace', 'Workspace', 'folder-open'],
		['repository', 'Repository', 'github'],
		['notes', 'Notes', 'notebook'],
		['draft', 'Draft', 'file-text'],
		['slides', 'Slides', 'presentation'],
	] as const)
		addLink(keys[key], caption, glyph, key);
	for (const action of options.actions) addLink(action.field.replace(/^note\./, ''), action.label, 'link');
	for (const key of [...options.searchFields, ...options.filters.map((rule) => rule.field)]) {
		if (!isField(key)) values[key] = get(key.replace(/^note\./, ''));
	}
	Object.assign(values, {
		stage: row.stage,
		resume: row.resume,
		progress: row.progress,
		summary: row.description,
		'file.name': name,
		'file.folder': folder,
	});
	const writable =
		!t.preview &&
		t.source !== 'query' &&
		file instanceof TFile &&
		file.extension === 'md' &&
		app.vault.getFileByPath(path) === file;
	if (writable) row.logTarget = { file, path };
	return row;
}
export function threadFromFile(
	app: App,
	options: ThreadOptions,
	file: TFile | null,
	entry?: Entry | null,
	frontmatter?: Raw,
) {
	if (!file || file.extension !== 'md' || file.path === options.thread.template) return;
	const data = frontmatter ?? app.metadataCache.getFileCache(file)?.frontmatter ?? {};
	const target = options.thread;
	const readme = /^readme$/i.test(file.basename);
	const type = threadValue(data.type);
	// 收件箱始终显式匹配 type，不会把无关的 README 或零散笔记当成项目。
	if (target.projectSource === 'readme' && !inThreadInbox(target, file.path)) {
		if (!readme || (type && type !== target.type)) return;
	} else if (type !== target.type) return;
	return threadRow(app, options, data, file, entry);
}
export function threadSources(rows: ThreadRow[], options: ThreadOptions) {
	if (options.thread.projectSource !== 'auto') return rows;
	// 仅匹配类型的 README 替代目录同名主笔记，收件箱里的笔记始终独立。
	const index = new Set(rows.filter((row) => row.readme).map((row) => row.folder));
	return rows.filter(
		(row) =>
			row.readme ||
			inThreadInbox(options.thread, row.folder) ||
			!index.has(row.folder) ||
			row.file?.basename !== row.folder.split('/').pop(),
	);
}
export function threadFolderRows(app: App, options: ThreadOptions) {
	const folder =
		options.thread.folder === '/'
			? app.vault.getRoot()
			: app.vault.getFolderByPath(options.thread.folder);
	if (!folder) throw new Error('找不到项目目录 · ' + options.thread.folder);
	const rows: ThreadRow[] = [];
	// 仅在打开目录型组件时遍历所选目录的元数据，不读取 Markdown 正文。
	const visit = (parent: TFolder) => {
		for (const child of parent.children) {
			if (child instanceof TFolder) visit(child);
			else if (child instanceof TFile) {
				const row = threadFromFile(app, options, child);
				if (row) rows.push(row);
			}
		}
	};
	// 若两个根目录嵌套，只遍历较大的子树一次。
	const { inboxFolder, folder: main } = options.thread;
	if (!inboxFolder || main === '/' || inboxFolder === main || inboxFolder.startsWith(main + '/')) {
		visit(folder);
	} else {
		const inbox = app.vault.getFolderByPath(inboxFolder);
		// 收件箱尚未创建或改名时，仍可浏览主目录。视图会提示路径问题。
		if (!inbox || !inThreadInbox(options.thread, main)) visit(folder);
		if (inbox) visit(inbox);
	}
	return threadSources(rows, options);
}
