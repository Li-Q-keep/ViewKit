import type { BasesAllOptions, BasesViewConfig } from 'obsidian';
import { hasOwnKey } from '../compat';
import { collectionOptions, csv, text, type CollectionOptions, type Raw } from '../config';
import type { ViewSpec } from '../view-config';

/** 三个入口共用同一份字段名和默认值。写回时也按映射定位，不根据内容猜测。 */
export const threadFields = {
	title: '标题',
	summary: '研究问题',
	status: '状态',
	stage: '阶段',
	resume: '恢复点',
	progress: '进展',
	domains: '领域',
	icon: '图标',
	color: '图标颜色',
	workspace: '工作区',
	repository: '仓库',
	notes: '相关笔记',
	draft: '草稿',
	slides: '展示',
	checkpoint: '复盘日期',
	deadline: '截止日期',
};
export type ThreadField = keyof typeof threadFields;
const fieldKeys = Object.keys(threadFields) as ThreadField[];

export const threadDefaults = {
	folder: '/',
	projectType: 'project',
	initialStatus: 'all',
	statuses:
		'active=Active:green,secondary=Secondary:blue,waiting=Waiting:orange,incubating=Incubating:purple,paused=Paused:blue,archived=Archived:cyan',
	stages: 'idea=Idea,learning=Learning,modeling=Modeling,exploring=Exploring,validating=Validating,writing=Writing,revision=Revision',
	statusTabs: 'active,secondary,waiting,incubating,paused,archived',
};
export const threadHints = {
	...threadDefaults,
	inboxFolder: 'Inbox',
	logHeading: '研究记录',
	domainChoices: '信息论,在线学习',
	template: 'Templates/Research Project.md',
};
export const threadSettings = {
	folder: '项目目录',
	inboxFolder: '收件箱目录（可选）',
	projectType: 'type 属性值',
	template: '新建笔记模板路径',
	logHeading: '快速记录的二级标题',
	domainChoices: '备选领域（逗号分隔）',
	initialStatus: '默认状态（all 显示全部）',
	statusTabs: '状态标签（按顺序，逗号分隔）',
	statuses: '状态（标识=名称:颜色）',
	stages: '阶段建议（标识=名称，可自由输入）',
};
export type ThreadSetting = keyof typeof threadSettings;

const lines = { 1: '1 行', 2: '2 行' };
const counts = { 0: '隐藏', 1: '1 项', 2: '2 项' };
export const threadPreferences = {
	projectSource: [
		'项目主笔记',
		'auto',
		{ auto: '项目 README 优先', readme: '仅 README（可无 type）', typed: '所有匹配 type 的笔记' },
	],
	createMode: ['新建项目结构', 'readme', { readme: '项目文件夹 + README.md', note: '单篇 Markdown 笔记' }],
	internalFiles: [
		'项目内文件',
		'recursive',
		{ recursive: '含所有子目录', direct: '仅同级文件', manual: '仅手动关联' },
	],
	titleLines: ['标题', '1', lines],
	summaryLines: ['研究问题', '2', lines],
	progressLines: ['进展说明', '1', lines],
	resumeLines: ['恢复点', '2', lines],
	milestoneLines: ['最新里程碑', '1', { 0: '隐藏', ...lines }],
	domainCount: ['领域', '2', counts],
	fileCount: ['文件名预览', '1', counts],
	linkCount: ['每种链接', '1', { 1: '1 项', 2: '2 项' }],
} as const;
export type ThreadPreference = keyof typeof threadPreferences;
type Preferences = { [Key in ThreadPreference]: keyof (typeof threadPreferences)[Key][2] };

export function threadPreferenceValues(spec: Raw): Preferences {
	// Bases 下拉框返回字符串，JSON 文件也支持数字。明确保留 0 表示隐藏。
	const entries = Object.entries(threadPreferences).map(([key, [, fallback, choices]]) => {
		const value = spec[key] === undefined ? fallback : spec[key];
		if ((typeof value !== 'string' && typeof value !== 'number') || !hasOwnKey(choices, String(value))) {
			throw new Error('无效的科研视图选项 · ' + key);
		}
		return [key, /^[012]$/.test(String(value)) ? Number(value) : value];
	});
	return Object.fromEntries(entries) as Preferences;
}

export function threadBaseControls(): BasesAllOptions[] {
	return [
		{
			type: 'group',
			displayName: '项目文件与卡片',
			items: Object.entries(threadPreferences).map(([key, [displayName, value, options]]) => ({
				type: 'dropdown',
				key,
				displayName,
				default: value,
				options,
			})),
		},
		{
			type: 'group',
			displayName: 'Research Threads',
			items: Object.entries(threadSettings).map(([key, displayName]) => ({
				type: 'text',
				key,
				displayName,
				placeholder: threadHints[key as ThreadSetting],
			})),
		},
		{
			type: 'group',
			displayName: 'Research fields',
			items: Object.entries(threadFields).map(([key, label]) => ({
				type: 'property',
				key: key + 'Field',
				displayName: label + ' · ' + key,
				default: 'note.' + key,
			})),
		},
	];
}

/** 同一状态在筛选、编辑和卡片里使用相同图标。自定义状态使用圆点。 */
export const threadOptionIcons = new Map(
	Object.entries({
		active: 'play',
		secondary: 'layers',
		waiting: 'hourglass',
		incubating: 'sprout',
		paused: 'pause',
		archived: 'archive',
	}),
);

export interface ThreadChoice {
	id: string;
	label: string;
	color: string;
}
export function threadChoices(input: unknown): ThreadChoice[] {
	const result = new Map<string, ThreadChoice>();
	for (const part of csv(input)) {
		const [name = '', rest] = part.split('=');
		const id = name.trim();
		const key = id.toLowerCase();
		if (!id || key === 'all' || result.has(key)) continue;
		const [label, color] = (rest || id).split(':');
		result.set(key, { id, label: label?.trim() || id, color: color?.trim() || 'blue' });
	}
	return [...result.values()];
}

export interface ThreadConfig extends Preferences {
	source: 'folder' | 'query' | 'bases';
	preview: boolean;
	fields: Record<ThreadField, string>;
	statuses: ThreadChoice[];
	stages: ThreadChoice[];
	domainOptions: string[];
	tabs: string[];
	folder: string;
	inboxFolder: string;
	template: string;
	type: string;
	logHeading: string;
	initial: string;
}
export interface ThreadOptions extends CollectionOptions {
	thread: ThreadConfig;
}

export function threadVaultPath(path: string) {
	return (
		!/[\p{Cc}<>:"|?*\\]/u.test(path) &&
		path.split('/').every((s) => s && s.trim() === s && !s.startsWith('.') && !s.endsWith('.'))
	);
}

export function threadOptions(
	input: ViewSpec | Raw,
	source: ThreadConfig['source'],
	preview = false,
): ThreadOptions {
	const spec: Raw = { ...input, preset: 'research' };
	const options = collectionOptions(spec);
	const logHeading = text(spec.logHeading);
	// 不允许自定义标题在保存时吞掉本节后面的内容。
	if (/%%|<!--|-->/.test(logHeading)) throw new Error('随记标题不能包含注释标记。');
	if (/[\p{Cc}]|^#|\s#+$/u.test(logHeading) || ['里程碑', '相关文件'].includes(logHeading))
		throw new Error('请填写单行二级标题，不能包含 ## 或与里程碑、相关文件重名。');
	const dir = text(spec.folder) || threadDefaults.folder;
	const folder = dir === '/' ? dir : dir.replace(/\/+$/, '');
	const inboxFolder = text(spec.inboxFolder).replace(/\/+$/, '');
	if (text(spec.inboxFolder) && !threadVaultPath(inboxFolder)) throw new Error('请填写库内收件箱目录。');
	const template = text(spec.template);
	if (folder !== '/' && !threadVaultPath(folder)) throw new Error('请填写库内项目目录。');
	if (template && (!threadVaultPath(template) || !/\.md$/i.test(template)))
		throw new Error('请填写库内 Markdown 模板路径。');

	const fields = {} as ThreadConfig['fields'];
	const mapping = spec.fields as Raw | undefined;
	for (const key of fieldKeys) {
		const name = text(mapping?.[key]) || key;
		const field = source === 'query' ? name : name.replace(/^note\./, '');
		if (!field.trim() || /[\p{Cc}]/u.test(field)) throw new Error('无效的科研字段 · ' + key);
		fields[key] = field;
	}
	const statuses = threadChoices(spec.statuses ?? threadDefaults.statuses);
	const stages = threadChoices(spec.stages ?? threadDefaults.stages);
	if (!statuses.length) throw new Error('至少保留一个状态。');
	// 未配置时显示默认标签，手动全部取消时则保留空字符串的语义。
	const explicitTabs = spec.statusTabs !== undefined;
	const ids =
		spec.statuses && !explicitTabs
			? statuses.map((s) => s.id)
			: csv(spec.statusTabs ?? threadDefaults.statusTabs);
	const tabs = [...new Set(ids)].filter((id) => statuses.some((s) => s.id === id));
	const initial = text(spec.initialStatus);
	if (!text(spec.searchFields)) {
		options.searchFields = [
			'title',
			'description',
			'resume',
			'memo',
			'milestone',
			'progress',
			'stage',
			'status',
			'category',
			'file.name',
			'file.folder',
		];
	}
	if (options.layout === 'gallery') options.layout = 'cards';
	return {
		...options,
		thread: {
			...threadPreferenceValues(spec),
			domainOptions: csv(spec.domainChoices),
			fields,
			statuses,
			stages,
			tabs,
			source,
			preview,
			folder,
			inboxFolder,
			template,
			type: text(spec.projectType) || threadDefaults.projectType,
			logHeading,
			initial: options.showControls && statuses.some((s) => s.id === initial) ? initial : '',
		},
	};
}

export function threadBaseOptions(config: BasesViewConfig, raw: Raw): ThreadOptions {
	const spec: Raw = { ...raw };
	for (const key of [...Object.keys(threadSettings), ...Object.keys(threadPreferences)]) {
		const value = config.get(key);
		if (value == null) continue;
		if (value === '' && key !== 'statusTabs') delete spec[key];
		else spec[key] = value;
	}
	const fields: Partial<Record<ThreadField, string>> = {};
	for (const key of fieldKeys) {
		const id = config.getAsPropertyId(key + 'Field');
		if (id) fields[key] = id;
	}
	return threadOptions({ ...spec, fields }, 'bases');
}
