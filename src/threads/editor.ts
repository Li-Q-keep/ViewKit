import type { App } from 'obsidian';
import { choose, integer, group, filterList, type EditorActions } from '../data-editor';
import { collectionOptions, csv } from '../config';
import { hasOwnKey } from '../compat';
import { button, el, icon } from '../ui';
import type { ViewSpec } from '../view-config';
import { threadPathPicker, threadInput } from './dialog';
import {
	threadOptionIcons,
	threadFields,
	threadSettings,
	threadPreferences,
	threadHints,
	threadChoices,
	threadDefaults,
	type ThreadSetting,
	type ThreadPreference,
	type ThreadField,
} from './settings';

interface ThreadEditor extends Pick<EditorActions, 'input' | 'preview' | 'run'> {
	app: App;
	populate: () => void;
	query: { last?: string };
}
export function threadControls(form: HTMLElement, spec: ViewSpec, editor: ThreadEditor) {
	const input = editor.input;
	const preview = () => editor.preview();
	const dql = spec.query !== void 0;
	const pref = (parent: HTMLElement, key: ThreadPreference) => {
		const [label, fallback, choices] = threadPreferences[key];
		choose(parent, key, label, choices, String(spec[key] ?? fallback), (value) => {
			spec[key] = value;
			preview();
		});
	};
	choose(
		form,
		'source',
		'科研线程来源',
		{ folder: '项目目录 · Markdown 属性', query: 'Dataview 查询 · 只读' },
		dql ? 'query' : 'folder',
		(source) => {
			if (source === 'query')
				spec.query =
					editor.query.last ||
					'TABLE title, summary, status, stage, progress, resume, domains, workspace, repository, notes\nWHERE type = "project"';
			else {
				editor.query.last = spec.query;
				delete spec.query;
			}
			editor.populate();
		},
	);
	const setting = (parent: HTMLElement, key: ThreadSetting) =>
		input(
			parent,
			key,
			threadSettings[key],
			spec[key],
			(v) => {
				if (v.trim()) spec[key] = v.trim();
				else delete spec[key];
			},
			threadHints[key],
		);
	if (dql) {
		const code = threadInput(form, 'Dataview · TABLE / LIST', spec.query ?? '', true);
		code.oninput = () => {
			spec.query = code.value;
			preview();
		};
		button(form, '运行查询预览', editor.run).classList.add('vk-run-query');
	} else {
		const data = el(form, 'div', 'vk-pair');
		threadPathPicker(editor.app, setting(data, 'folder'), true);
		setting(data, 'projectType');
		threadPathPicker(editor.app, setting(form, 'inboxFolder'), true);
		el(
			form,
			'div',
			'vk-hint',
			'收件箱只收录匹配 type 的单篇线程，无需 README。同一项目下可并列保存多篇线程笔记。',
		);
		const management = group(form, '项目文件管理');
		for (const key of ['projectSource', 'createMode', 'internalFiles'] as const) pref(management, key);
		threadPathPicker(editor.app, setting(management, 'template'), false);
		for (const key of ['logHeading', 'domainChoices'] as const) setting(management, key);
		el(
			management,
			'div',
			'vk-hint',
			'目录留空时从库根目录读取。项目 README 优先于同目录的文件夹同名笔记。预览只读。',
		);
	}
	const opts = collectionOptions({ ...spec });
	const appearance = el(form, 'div', 'vk-pair');
	choose(
		appearance,
		'layout',
		'布局',
		{ cards: '卡片', list: '列表' },
		opts.layout === 'gallery' ? 'cards' : opts.layout,
		(v) => {
			spec.layout = v === 'list' ? 'list' : 'cards';
			preview();
		},
	);
	choose(
		appearance,
		'density',
		'信息密度',
		{ default: '标准', compact: '紧凑', comfortable: '宽松' },
		opts.density,
		(v) => {
			spec.density = v as ViewSpec['density'];
			preview();
		},
	);
	integer(appearance, { input }, 'columns', '列数', opts.columns, 6, (n) => (spec.columns = n));
	integer(appearance, { input }, 'pageSize', '每页条数', opts.pageSize, 100, (n) => (spec.pageSize = n));
	const lengths = el(group(form, '卡片内容与显示长度'), 'div', 'vk-pair');
	for (const key of Object.keys(threadPreferences) as ThreadPreference[]) {
		if (key.endsWith('Lines') || key.endsWith('Count')) pref(lengths, key);
	}
	const controls = group(form, '状态、阶段与搜索');
	const statusEditor = el(controls, 'div');
	const drawChoices = () => {
		statusEditor.replaceChildren();
		const choices = threadChoices(spec.statuses || threadDefaults.statuses);
		const labels = Object.fromEntries(choices.map(({ id, label }) => [id, label]));
		choose(
			statusEditor,
			'initialStatus',
			'默认显示',
			{ all: 'All', ...labels },
			spec.initialStatus || threadDefaults.initialStatus,
			(id) => {
				spec.initialStatus = id;
				preview();
			},
		);
		const tabs = new Set(
			csv(spec.statusTabs ?? (spec.statuses ? Object.keys(labels) : threadDefaults.statusTabs)),
		);
		el(statusEditor, 'div', 'vk-hint', '显示状态标签');
		const row = el(statusEditor, 'div', 'vk-editor-row');
		for (const { id, label, color } of choices) {
			const chip = el(row, 'label', 'vk-toggle');
			const check = el(chip, 'input');
			check.type = 'checkbox';
			check.checked = tabs.has(id);
			icon(chip, threadOptionIcons.get(id) || 'circle', color);
			el(chip, 'span', '', label);
			check.onchange = () => {
				if (check.checked) tabs.add(id);
				else tabs.delete(id);
				spec.statusTabs = [...tabs].filter((key) => hasOwnKey(labels, key)).join(',');
				preview();
			};
		}
	};
	drawChoices();
	const expert = group(controls, '自定义状态与阶段选项');
	const statusInput = setting(expert, 'statuses');
	statusInput.onchange = drawChoices;
	setting(expert, 'stages');
	el(
		expert,
		'div',
		'vk-hint',
		'状态用英文逗号分隔，如 active=推进中:green,secondary=低频:blue。阶段仅提供建议，不限制输入。',
	);
	input(
		controls,
		'searchFields',
		'搜索字段',
		spec.searchFields,
		(v) => (spec.searchFields = v),
		'title, summary, resume, stage',
	);
	const mapping = group(form, '科研字段与快捷入口');
	el(
		mapping,
		'div',
		'vk-hint',
		dql ? '填写查询结果的列名。查询结果只读。' : '留空使用同名属性。新建与编辑也使用这里指定的属性名。',
	);
	const fields = el(mapping, 'div', 'vk-pair');
	for (const [key, label] of Object.entries(threadFields) as [ThreadField, string][]) {
		input(
			fields,
			'field-' + key,
			label,
			spec.fields?.[key],
			(v) => {
				if (v.trim()) (spec.fields ??= {})[key] = v.trim();
				else if (spec.fields) delete spec.fields[key];
			},
			key,
		);
	}
	input(mapping, 'actions', '额外入口', spec.actions, (v) => (spec.actions = v), 'PDF=pdf, LaTeX=tex');
	filterList(group(form, '筛选条件'), spec, { input, preview });
}
