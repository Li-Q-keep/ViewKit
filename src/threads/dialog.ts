import { type App, Modal, Notice, SuggestModal } from 'obsidian';
import { button, dropdown, el } from '../ui';
import { threadBodyCommit, threadBodySnapshot, threadJournalAppend, threadSectionTarget } from './journal';
import type { ThreadRow, ThreadOptions } from './model';

export function threadInput(
	parent: HTMLElement,
	label: string,
	value?: string,
	multiline?: false,
): HTMLInputElement;
export function threadInput(
	parent: HTMLElement,
	label: string,
	value: string,
	multiline: true,
): HTMLTextAreaElement;
export function threadInput(
	parent: HTMLElement,
	label: string,
	value: string,
	multiline: boolean,
): HTMLInputElement | HTMLTextAreaElement;
export function threadInput(parent: HTMLElement, label: string, value = '', multiline = false) {
	const field = el(parent, 'label', 'vk-field');
	el(field, 'span', '', label);
	const input = multiline ? el(field, 'textarea', 'vk-query') : el(field, 'input');
	if ('rows' in input) input.rows = 5;
	else input.type = 'text';
	input.value = value;
	return input;
}
export function threadChoice(
	parent: HTMLElement,
	label: string,
	choices: { id: string; label: string }[],
	current: string,
) {
	const field = el(parent, 'label', 'vk-field');
	el(field, 'span', '', label);
	const values = new Map(choices.map(({ id, label: name }) => [id, name || id]));
	if (!values.has(current)) values.set(current, current || '未设置');
	return dropdown(field, label, Object.fromEntries(values), current, () => {});
}

// 写入失败时保留输入。保存后才触发刷新，刷新失败不会再次提交。
export function threadDialog<T extends unknown[]>(
	app: App,
	title: string,
	action: string,
	build: (root: HTMLElement) => () => Promise<T>,
	after: (...result: T) => void,
) {
	const modal = new Modal(app);
	modal.setTitle(title);
	modal.modalEl.classList.add('viewkit', 'vk-thread-editor');
	const root = modal.contentEl;
	const commit = build(root);
	const footer = el(root, 'div', 'vk-editor-footer');
	const error = el(footer, 'span', 'vk-error');
	error.setAttribute('role', 'alert');
	button(footer, '取消', () => modal.close());
	const submit = button(footer, action, () => void save());
	async function save() {
		if (submit.disabled) return;
		submit.disabled = root.inert = true;
		let result: T;
		try {
			result = await commit();
		} catch (e) {
			submit.disabled = root.inert = false;
			error.textContent = e instanceof Error ? e.message : String(e);
			if (!root.isConnected) new Notice(error.textContent);
			return;
		}
		modal.close();
		try {
			after(...result);
		} catch {
			new Notice('笔记已保存，请刷新研究视图。');
		}
	}
	submit.classList.add('vk-save');
	modal.open();
	return modal;
}
export function threadPathPicker(app: App, input: HTMLInputElement | HTMLTextAreaElement, folders: boolean) {
	const label = input.parentElement;
	if (!label?.parentElement) return;
	const group = el(label.parentElement, 'div', 'vk-picker-field');
	label.before(group);
	group.append(label);
	const title = folders ? '选择库内目录' : '选择 Markdown 模板';
	button(
		group,
		title,
		() => {
			// 只在打开路径选择器后枚举元数据，避免为每个项目建立文件索引。
			const paths = folders
				? app.vault.getAllFolders(true).map((f) => f.path || '/')
				: app.vault.getMarkdownFiles().map((f) => f.path);
			const picker = new (class extends SuggestModal<string> {
				getSuggestions(query: string) {
					const terms = query.toLocaleLowerCase().split(/\s+/);
					return paths
						.filter((path) => terms.every((term) => path.toLocaleLowerCase().includes(term)))
						.slice(0, 80);
				}
				renderSuggestion(path: string, node: HTMLElement) {
					node.textContent = path;
				}
				onChooseSuggestion(path: string) {
					input.value = path;
					input.dispatchEvent(new Event('input', { bubbles: true }));
				}
			})(app);
			picker.setPlaceholder(title);
			picker.open();
		},
		folders ? 'folder-open' : 'file-search',
	);
}
export async function threadJournalDialog(
	app: App,
	row: ThreadRow,
	options: ThreadOptions,
	mode: 'memo' | 'resume' | 'milestone',
	onSaved: (raw: string) => void,
) {
	const targetPath = row.logTarget?.path;
	if (!targetPath || options.thread.preview || options.thread.source === 'query') return;
	try {
		const original = await threadBodySnapshot(app, row);
		const milestone = mode === 'milestone',
			resumeOnly = mode === 'resume';
		const target = threadSectionTarget(original, options.thread, milestone ? 'milestone' : 'memo');
		const title = milestone ? '记录里程碑' : resumeOnly ? '记录恢复点' : '新增随记';
		return threadDialog<[string]>(
			app,
			title,
			'追加记录',
			(root) => {
				el(
					root,
					'div',
					'vk-hint',
					targetPath + (target.section ? ' · 追加到 ' : ' · 在文末新建 ') + '## ' + target.name,
				);
				const note = resumeOnly
					? undefined
					: threadInput(root, milestone ? '里程碑' : '随记', '', true);
				const resume = milestone
					? undefined
					: threadInput(
							root,
							resumeOnly ? '恢复点 · 下一步做什么' : '恢复点 · 下一步做什么（可选）',
							'',
							resumeOnly,
						);
				if (resume) {
					resume.placeholder = '例如，打开对照实验，补跑窗口为 32 的一组数据';
					el(
						root,
						'div',
						'vk-hint',
						'用一句话写下具体动作。' + (row.resume ? '当前恢复点 · ' + row.resume : ''),
					);
				}
				return async () => {
					const value = note?.value?.trim(),
						step = resume?.value?.trim();
					if (!value && !step) throw new Error('请填写记录。');
					const next = threadJournalAppend(
						original,
						options.thread,
						milestone ? { milestone: value } : { memo: value, resume: step },
					);
					return [await threadBodyCommit(app, row, original, next)];
				};
			},
			onSaved,
		);
	} catch (error) {
		new Notice(error instanceof Error ? error.message : '无法打开项目笔记。');
		return;
	}
}
