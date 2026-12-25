import {
	type App,
	type Vault,
	type TFile,
	getFrontMatterInfo,
	parseYaml,
	stringifyYaml,
	Notice,
} from 'obsidian';
import { cloneViewData, hasOwnKey } from '../compat';
import type { Raw } from '../config';
import { group } from '../data-editor';
import { attachPicker } from '../pickers';
import { button, el, icon } from '../ui';
import { isDate } from '../view-config';
import { threadDialog, threadChoice, threadInput, threadPathPicker } from './dialog';
import { threadBodyFile } from './journal';
import {
	inThreadInbox,
	threadFromFile,
	threadOptionIcons,
	threadFields,
	threadFieldValues,
	threadHints,
	threadVaultPath,
	type ThreadOptions,
	type ThreadConfig,
	type ThreadChoice,
	type ThreadField,
	type ThreadRow,
} from './model';
export { threadJournalDialog } from './dialog';
export { threadFileIndex, threadFileLabel, threadFilesDialog, threadResolve } from './files';
type FieldValue = string | string[];
/** 只允许编辑唯一映射到普通属性的字段。保留公式和结构化数据。 */
export function threadCanEdit(fields: ThreadConfig['fields'], key: ThreadField, props: Raw) {
	const name = fields[key];
	if (
		!name ||
		/^(?:file\.|formula\.|note\.|type$|position$|prototype$)|[\p{Cc}]/iu.test(name) ||
		hasOwnKey(Object.prototype, name) ||
		Object.values(fields).filter((v) => v.toLowerCase() === name.toLowerCase()).length !== 1
	)
		return false;
	const value = props?.[name];
	return (
		value == null ||
		typeof value === 'string' ||
		(Array.isArray(value) &&
			['domains', 'notes', 'workspace', 'repository', 'draft', 'slides'].includes(key) &&
			value.every((v) => typeof v === 'string'))
	);
}

async function threadTemplate(
	vault: Vault,
	path: string,
	title: string,
	logHeading: string,
): Promise<{ props: Raw; body: string }> {
	if (!path)
		return { props: {}, body: '## 里程碑\n\n## ' + (logHeading || '研究记录') + '\n\n## 相关文件\n' };
	const file = threadVaultPath(path) && vault.getFileByPath(path);
	if (!file || file.extension !== 'md') throw new Error('请选择库内现有的 Markdown 模板文件。');
	const source = (await vault.read(file)).replace(/^\uFEFF/, '');
	const info = getFrontMatterInfo(source);
	if (!info.exists && /^---\s*$/m.test(source.split('\n', 1)[0] ?? ''))
		throw new Error('模板的属性区未闭合。');
	const props: unknown = info.exists ? (parseYaml(info.frontmatter) ?? {}) : {};
	if (!props || typeof props !== 'object' || Array.isArray(props))
		throw new Error('模板的属性区格式无效。');
	const body = info.exists ? source.slice(info.contentStart) : source;
	return { props: props as Raw, body: body.replaceAll('{{title}}', () => title) };
}
/** 阶段是自由文本。保留旧标识的显示名和快捷填入，保存时不重写未改动的值。 */
function threadStageInput(root: HTMLElement, config: ThreadConfig, value: string) {
	const input = threadInput(root, '阶段 · 为什么停在这里', value);
	input.name = 'project-stage';
	input.placeholder = '验证中，还缺一组对照';
	el(
		root,
		'div',
		'vk-hint',
		'写半句话即可，例如验证中、写初稿、改稿、被打断、等合作者反馈、返修中、待实施。',
	);
	if (config.stages.length) {
		const choices = el(root, 'div', 'vk-thread-options vk-stage-suggestions');
		for (const { id, label } of config.stages) {
			button(choices, label, () => {
				input.value = id;
				input.focus();
			}).title = label + ' · ' + id;
		}
	}
	return () => input.value.trim();
}
function threadPanelChoices(
	root: HTMLElement,
	...args:
		| [key: 'status', choices: ThreadChoice[], selected: string]
		| [key: 'domains', choices: string[], selected: string[]]
) {
	const [key, choices, selected] = args;
	const multiple = key === 'domains';
	const wrap = el(root, 'div', 'vk-field');
	el(wrap, 'span', '', threadFields[key]);
	const box = el(wrap, 'div', 'vk-thread-options');
	box.setAttribute('role', multiple ? 'group' : 'radiogroup');
	box.setAttribute('aria-label', threadFields[key]);
	const controls = new Map<string, HTMLInputElement>();
	const add = (id: string, label = id, color = 'blue') => {
		if (controls.has(id)) return controls.get(id)!;
		const tag = el(box, 'label', 'vk-thread-choice');
		const input = el(tag, 'input');
		input.type = multiple ? 'checkbox' : 'radio';
		input.name = 'project-' + key;
		input.value = id;
		input.checked = multiple ? selected.includes(id) : id === selected;
		if (!multiple && id) icon(tag, threadOptionIcons.get(id) || 'circle', color);
		el(tag, 'span', '', label);
		controls.set(id, input);
		return input;
	};
	if (!multiple) {
		for (const choice of choices) add(choice.id, choice.label, choice.color);
		if (!selected) add('', '未设置');
		if (
			choices.length === threadOptionIcons.size &&
			choices.every((item) => threadOptionIcons.has(item.id) && item.id === item.label.toLowerCase())
		)
			el(
				wrap,
				'div',
				'vk-hint',
				'Active 持续推进 · Secondary 偶尔推进 · Waiting 等外部条件 · Paused 主动暂停 · Incubating 酝酿 · Archived 归档',
			);
		if (selected && !controls.has(selected)) add(selected);
		return () => [...controls.values()].find((input) => input.checked)?.value || '';
	}
	for (const item of [...selected, ...choices]) if (item) add(item);
	const line = el(wrap, 'div', 'vk-domain-add');
	const custom = el(line, 'input');
	custom.type = 'text';
	custom.placeholder = '新领域或 [[领域笔记]]';
	custom.setAttribute('aria-label', '新领域');
	const include = () => {
		const value = custom.value.trim();
		if (value) add(value).checked = true;
		custom.value = '';
	};
	button(line, '添加', include);
	custom.onkeydown = (event) => {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		include();
	};
	return () => {
		include();
		return [...controls.values()].filter((input) => input.checked).map((input) => input.value);
	};
}
function threadPanelProperties(root: HTMLElement, config: ThreadConfig, row?: ThreadRow, only?: ThreadField) {
	const fields = config.fields;
	const props = row?.props ?? {};
	const readings: { key: ThreadField; read: () => FieldValue; initial: FieldValue; old: unknown }[] = [];
	const blocked: string[] = [];
	const bind = (parent: HTMLElement, key: ThreadField) => {
		const property = fields[key];
		const old = hasOwnKey(props, property) ? props[property] : void 0;
		const array = Array.isArray(old);
		if (!threadCanEdit(fields, key, props)) {
			if (key !== 'title' || property !== 'file.name') blocked.push(threadFields[key]);
			return;
		}
		let read;
		if (key === 'status') {
			const choices = config.statuses;
			const initial = row ? row.status : (choices.find((s) => s.id === 'active')?.id ?? choices[0]!.id);
			read = threadPanelChoices(parent, key, choices, initial);
		} else if (key === 'stage') {
			read = threadStageInput(parent, config, typeof old === 'string' ? old : '');
		} else if (key === 'domains') {
			read = threadPanelChoices(parent, key, config.domainOptions || [], threadFieldValues(old));
		} else {
			const initial = array ? old.join('\n') : typeof old === 'string' ? old : '';
			const multiline = array || key === 'summary' || key === 'progress' || /[\r\n]/.test(initial);
			const input = threadInput(
				parent,
				threadFields[key] + (array ? '（每行一项）' : ''),
				initial,
				multiline,
			);
			input.name = 'project-' + key;
			input.title = property;
			if (key === 'resume')
				input.placeholder = '下一步做什么？例如，打开对照实验，补跑窗口为 32 的一组数据';
			if (key === 'title' && row?.readme) input.placeholder = row.folder.split('/').pop() ?? '';
			if ('rows' in input) input.rows = 2;
			else {
				if (key === 'icon' || key === 'color') attachPicker(input, key);
				if (['checkpoint', 'deadline'].includes(key) && (!initial || isDate(initial)))
					input.type = 'date';
			}
			read = () =>
				array
					? input.value
							.split(/\r?\n/)
							.map((v) => v.trim())
							.filter(Boolean)
					: input.value.trim();
		}
		readings.push({ key, read, initial: read(), old });
	};
	if (only) bind(root, only);
	else {
		if (row) bind(root, 'title');
		for (const key of ['summary', 'status', 'stage'] as const) bind(root, key);
		// 创建时可给出初始动作。后续统一从卡片铅笔追加历史，避免改了属性却被正文覆盖。
		if (!row) bind(root, 'resume');
		else
			el(
				root,
				'div',
				'vk-hint',
				'恢复点 · ' + (row.resume || '尚未填写') + '。点卡片上的铅笔记录下一步。',
			);
		bind(root, 'domains');
		const detail = group(root, '进展、日期与图标');
		bind(detail, 'progress');
		const dates = el(detail, 'div', 'vk-pair');
		for (const key of ['checkpoint', 'deadline'] as const) bind(dates, key);
		const icons = el(detail, 'div', 'vk-pair');
		for (const key of ['icon', 'color'] as const) bind(icons, key);
		const links = group(root, '工作区、仓库与文稿');
		for (const key of ['workspace', 'repository', 'notes', 'draft', 'slides'] as const) bind(links, key);
	}
	if (blocked.length)
		el(root, 'div', 'vk-hint', '只读、重复映射或类型不兼容的字段已略过 · ' + blocked.join('、'));
	return () => {
		const changes = new Map<ThreadField, FieldValue>();
		for (const { key, read, initial, old } of readings) {
			const value = read();
			if ((row || key !== 'status') && JSON.stringify(value) === JSON.stringify(initial)) continue;
			const single = key === 'domains' && typeof old === 'string' && value.length <= 1;
			changes.set(key, single ? (value[0] ?? '') : value);
		}
		return changes;
	};
}
export function threadProjectDialog(
	app: App,
	row: ThreadRow,
	options: ThreadOptions,
	onSaved: (data: Raw) => void,
	only?: 'status' | 'stage',
) {
	const t = options.thread;
	if (t.preview || t.source === 'query' || !row.logTarget) return;
	const { file, path } = row.logTarget;
	try {
		threadBodyFile(app, row);
	} catch (e) {
		new Notice(e instanceof Error ? e.message : '无法打开项目');
		return;
	}
	const snapshot = cloneViewData(row.props);
	const title = only ? threadFields[only] : '项目属性';
	return threadDialog<[Raw]>(
		app,
		title + ' · ' + row.title,
		'保存',
		(root) => {
			root.classList.add('vk-thread-panel');
			el(root, 'div', 'vk-hint', only ? path + ' · ' + t.fields[only] : path);
			const collect = threadPanelProperties(root, t, { ...row, props: snapshot }, only);
			return async () => {
				const changes = collect();
				threadBodyFile(app, row);
				if (!changes.size) return [snapshot];
				// 保存前只比较本次涉及的字段，其他窗口对无关属性的修改原样保留。
				let updated: Raw | undefined;
				await app.fileManager.processFrontMatter(file, (fm: Raw) => {
					threadBodyFile(app, row);
					for (const key of ['type', ...Array.from(changes.keys(), (key) => t.fields[key])]) {
						if (JSON.stringify(fm[key]) !== JSON.stringify(snapshot[key]))
							throw new Error('项目属性已变化，请保留输入并刷新后重试。');
					}
					for (const [key, value] of changes) fm[t.fields[key]] = value;
					updated = cloneViewData(fm);
				});
				if (!updated) throw new Error('未能写入项目属性');
				return [updated];
			};
		},
		onSaved,
	);
}
export function threadCreate(
	app: App,
	options: ThreadOptions,
	onCreated: (file: TFile, fm: Raw, body: string) => void,
	beside?: string,
) {
	const t = options.thread;
	if (t.preview || t.source === 'query') return;
	const { vault } = app;
	return threadDialog<[TFile, Raw, string]>(
		app,
		'新建项目',
		'创建',
		(root) => {
			root.classList.add('vk-thread-panel');
			const name = threadInput(root, '项目名称');
			const modes = [{ id: 'readme', label: '项目文件夹 + README.md' }];
			if (t.projectSource !== 'readme' || (beside !== undefined && inThreadInbox(t, beside)))
				modes.push({ id: 'note', label: '单篇 Markdown 笔记' });
			if (t.inboxFolder) modes.push({ id: 'inbox', label: '收件箱单篇 · ' + t.inboxFolder });
			const initial =
				beside !== undefined
					? beside === t.inboxFolder && !!t.inboxFolder
						? 'inbox'
						: 'note'
					: t.projectSource === 'readme'
						? 'readme'
						: t.createMode;
			const mode = threadChoice(root, '项目结构', modes, initial);
			mode.disabled = modes.length === 1;
			const dir = threadInput(root, '父目录（留空为库根目录）', beside ?? t.folder);
			threadPathPicker(app, dir, true);
			const pathHint = el(root, 'div', 'vk-hint');
			const target = () => {
				const title = name.value.trim().replace(/\.md$/i, '');
				const folder = (mode.value === 'inbox' ? t.inboxFolder : dir.value.trim()).replace(
					/\/+$/,
					'',
				);
				const base = (folder ? folder + '/' : '') + title;
				const readme = mode.value === 'readme';
				return {
					title,
					folder,
					dirPath: readme ? base : '',
					path: base + (readme ? '/README.md' : '.md'),
				};
			};
			const preview = () => {
				const parent = dir.closest<HTMLElement>('.vk-picker-field');
				if (parent) parent.hidden = mode.value === 'inbox';
				pathHint.textContent = name.value.trim()
					? target().path
					: mode.value === 'inbox'
						? t.inboxFolder + '/….md'
						: mode.value === 'note'
							? '选择已有项目目录，即可在其中并列新建一篇线程笔记。'
							: '填写项目名称后预览保存路径。';
			};
			name.oninput = dir.oninput = mode.onchange = preview;
			preview();
			const collect = threadPanelProperties(root, t);
			const tpl = threadInput(group(root, '笔记模板'), '已有 Markdown 模板路径（可选）', t.template);
			tpl.placeholder = threadHints.template;
			threadPathPicker(app, tpl, false);
			return async () => {
				const { title, folder, dirPath, path } = target();
				if (!dirPath && t.projectSource === 'readme' && !inThreadInbox(t, folder))
					throw new Error('仅 README 模式下，请选择收件箱目录保存单篇线程。');
				if (
					!threadVaultPath(title) ||
					/[/#[\]^]/.test(title) ||
					/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(title)
				)
					throw new Error('请输入有效的项目名，避免路径分隔符、文件保留字或双链特殊字符。');
				if (folder && (!threadVaultPath(folder) || !vault.getFolderByPath(folder)))
					throw new Error('请指定库内已有的父目录。');
				if (
					!dirPath &&
					t.projectSource === 'auto' &&
					!inThreadInbox(t, folder) &&
					folder.split('/').pop() === title
				) {
					const readme = vault
						.getFolderByPath(folder)
						?.children.find((child) => /^readme\.md$/i.test(child.name));
					if (readme && threadFromFile(app, options, vault.getFileByPath(readme.path)))
						throw new Error('此目录已有主笔记。请为分支取一个与目录不同的名称。');
				}
				const { props, body } = await threadTemplate(vault, tpl.value.trim(), title, t.logHeading);
				props.type = t.type;
				const changes = collect();
				if (threadCanEdit(t.fields, 'title', props)) changes.set('title', title);
				for (const [key, value] of changes) {
					if (!threadCanEdit(t.fields, key, props))
						throw new Error('请检查模板属性与字段映射 · ' + t.fields[key]);
					props[t.fields[key]] = value;
				}
				const content = '---\n' + stringifyYaml(props).trimEnd() + '\n---\n' + body;
				const occupied = (p: string) => vault.getAbstractFileByPath(p) !== null;
				if (dirPath && occupied(dirPath)) throw new Error('同名文件或文件夹已存在，请更换项目名。');
				if (occupied(path)) throw new Error('同名笔记已存在，请更换项目名。');
				if (dirPath) await vault.createFolder(dirPath);
				try {
					const file = await vault.create(path, content);
					return [file, props, body];
				} catch (error) {
					if (!dirPath) throw error;
					throw new Error('文件夹已创建，README 保存失败，请检查 ' + dirPath + ' 后重试。');
				}
			};
		},
		onCreated,
	);
}
