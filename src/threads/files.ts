import { type App, TFolder, TFile, Notice } from 'obsidian';
import { button, el, icon, target } from '../ui';
import { threadDialog } from './dialog';
import { threadBodyCommit, threadBodySnapshot, threadJournal, threadJournalLinks } from './journal';
import { inThreadInbox, type ThreadConfig, type ThreadOptions, type ThreadRow } from './model';
interface FileBinding {
	file: TFile;
	source: string;
	editable: string | null;
}
interface FileView {
	app: App;
	options: ThreadOptions;
	applyJournal: (row: ThreadRow, raw: string) => void;
}

// 目录内的文件按需读取，不在项目笔记中复制一份索引。非项目子目录不能代表整个库。
function threadLocalFiles(app: App, row: ThreadRow, t: ThreadConfig): TFile[] {
	if (!row.folder || row.folder === '/' || t.internalFiles === 'manual' || t.source === 'query') return [];
	// 只有主笔记代表整个项目目录。并列的单篇线程和收件箱笔记只展示显式关联。
	if (inThreadInbox(t, row.folder) || (!row.readme && row.file?.basename !== row.folder.split('/').pop()))
		return [];
	const root = app.vault.getFolderByPath(row.folder);
	if (!root || root === app.vault.getRoot()) return [];
	const files: TFile[] = [];
	const visit = (folder: TFolder) => {
		for (const child of folder.children) {
			if (child instanceof TFile) {
				if (child.path !== row.sourcePath) files.push(child);
			} else if (t.internalFiles === 'recursive' && child instanceof TFolder) visit(child);
		}
	};
	visit(root);
	return files;
}
export function threadResolve(app: App, row: ThreadRow, url: string) {
	const dest = target(url);
	if (!dest || dest.external) return;
	const path = dest.url.split('#')[0];
	if (!path) return;
	return (
		app.metadataCache.getFirstLinkpathDest(path, row.sourcePath) ||
		app.vault.getFileByPath(path) ||
		app.vault.getFileByPath(path + '.md')
	);
}
export function threadFileIndex(app: App, row: ThreadRow, t: ThreadConfig, journal = row.journal) {
	const all = new Map<string, FileBinding>();
	const add = (file: TFile | null | undefined, source: string, editable: string | null = null) => {
		if (!file || file.path === row.sourcePath) return;
		const existing = all.get(file.path);
		if (existing) {
			existing.editable = null;
			return;
		}
		all.set(file.path, { file, source, editable });
	};
	for (const file of threadLocalFiles(app, row, t)) add(file, '目录内');
	for (const item of row.links) {
		if (item.kind === 'notes') add(threadResolve(app, row, item.url), '笔记属性');
	}
	const simple = new Set(journal?.editableLinks);
	for (const link of journal?.links || [])
		add(threadResolve(app, row, link), '正文双链', simple.has(link) ? link : null);
	return all;
}
export function threadFileLabel(file: TFile) {
	if (/^readme$/i.test(file.basename)) return file.parent?.name || file.name;
	return file.extension === 'md' ? file.basename : file.name;
}
export async function threadFilesDialog(view: FileView, row: ThreadRow) {
	const { app, options } = view;
	const t = options.thread;
	if (!row.logTarget || t.preview || t.source === 'query') return;
	try {
		const original = await threadBodySnapshot(app, row);
		const journal = threadJournal(original, t);
		const linked = threadFileIndex(app, row, t, journal);
		const selected = new Set(linked.keys());
		const candidates = new Map<string, TFile>();
		// 打开项目文件列表不遍历全库，只在首次切换到关联页时获取文件名。
		let listed = false;
		const loadFiles = () => {
			if (listed) return;
			listed = true;
			for (const file of app.vault.getFiles()) {
				if (file.path === row.sourcePath || /[\p{Cc}#|[\]\\]/u.test(file.path)) continue;
				candidates.set(file.path, file);
			}
		};
		const editable = (path: string) => !linked.has(path) || !!linked.get(path)?.editable;
		const modal = threadDialog<[string]>(
			app,
			'项目文件 · ' + row.title,
			'保存关联',
			(root) => {
				const bar = el(root, 'div', 'vk-file-tabs');
				const search = el(root, 'input', 'vk-search');
				search.type = 'search';
				search.placeholder = '搜索文件名或路径…';
				search.setAttribute('aria-label', '搜索文件');
				const hint = el(root, 'div', 'vk-hint');
				const list = el(root, 'div', 'vk-file-list');
				const pages = el(root, 'div', 'vk-file-pages');
				let browsing = false,
					page = 0;
				const size = 40;
				const local = button(bar, '项目文件', () => switchTo(false));
				const outside = button(bar, '关联其他文件', () => switchTo(true));
				const counts = () => {
					local.textContent = '项目文件 ' + selected.size;
					hint.textContent = browsing
						? '勾选后保存为「相关文件」下的双链。取消勾选只移除独立双链。'
						: '属性引用和带说明的正文链接请在笔记中维护。';
				};
				function switchTo(other: boolean) {
					if (other) loadFiles();
					browsing = other;
					page = 0;
					search.value = '';
					draw();
				}
				function draw() {
					list.replaceChildren();
					pages.replaceChildren();
					local.setAttribute('aria-pressed', String(!browsing));
					outside.setAttribute('aria-pressed', String(browsing));
					counts();
					const terms = search.value.toLocaleLowerCase().split(/\s+/).filter(Boolean);
					const keys = browsing ? [...candidates.keys()].filter(editable) : [...selected];
					const shown = keys.filter((p) =>
						terms.every((term) => p.toLocaleLowerCase().includes(term)),
					);
					page = Math.min(page, Math.max(0, Math.ceil(shown.length / size) - 1));
					for (const path of shown.slice(page * size, (page + 1) * size)) {
						const item = linked.get(path);
						const file = item?.file || candidates.get(path);
						if (!file) continue;
						const checkable = editable(path);
						const line = el(list, checkable ? 'label' : 'div', 'vk-file-row');
						if (checkable) {
							const check = el(line, 'input');
							check.type = 'checkbox';
							check.checked = selected.has(path);
							check.setAttribute('aria-label', path);
							check.onchange = () => {
								if (check.checked) selected.add(path);
								else selected.delete(path);
								counts();
							};
						} else icon(line, item?.source === '目录内' ? 'folder' : 'link', 'blue');
						const name = el(line, 'div', 'vk-file-name');
						el(name, 'span', '', threadFileLabel(file));
						el(name, 'small', '', (item ? item.source + ' · ' : '') + path);
						line.title = path;
						button(
							line,
							'打开文件',
							(event) => {
								event.preventDefault();
								event.stopPropagation();
								if (app.vault.getFileByPath(path) !== file) {
									new Notice('文件已变动，请刷新。');
									return;
								}
								void app.workspace
									.getLeaf('tab')
									.openFile(file)
									.catch(() => new Notice('无法打开文件。'));
							},
							'arrow-up-right',
						);
					}
					if (!shown.length)
						el(
							list,
							'div',
							'vk-empty',
							browsing || terms.length
								? '未找到匹配文件'
								: '尚无文件，可切换到「关联其他文件」。',
						);
					if (shown.length > size) {
						button(
							pages,
							'上一页',
							() => {
								page--;
								draw();
							},
							'chevron-left',
						).disabled = !page;
						el(pages, 'span', '', page + 1 + ' / ' + Math.ceil(shown.length / size));
						button(
							pages,
							'下一页',
							() => {
								page++;
								draw();
							},
							'chevron-right',
						).disabled = (page + 1) * size >= shown.length;
					}
				}
				search.oninput = () => {
					page = 0;
					draw();
				};
				draw();
				return async () => {
					const add: string[] = [],
						remove: string[] = [];
					for (const path of selected) {
						if (linked.has(path)) continue;
						if (app.vault.getFileByPath(path) !== candidates.get(path))
							throw new Error('所选文件已变动，请重新选择。');
						const link = path.replace(/\.md$/i, '');
						if (threadResolve(app, row, link) !== candidates.get(path))
							throw new Error('双链目标有歧义，请核对文件名 · ' + path);
						add.push(link);
					}
					for (const [path, item] of linked) {
						if (selected.has(path) || !item.editable) continue;
						if (threadResolve(app, row, item.editable) !== item.file)
							throw new Error('关联目标已变动，请重新核对。');
						remove.push(item.editable);
					}
					if (!add.length && !remove.length) return [await threadBodySnapshot(app, row)];
					const next = threadJournalLinks(original, t, add, remove);
					return [await threadBodyCommit(app, row, original, next)];
				};
			},
			(raw) => view.applyJournal(row, raw),
		);
		modal.modalEl.classList.add('vk-files-dialog');
		return modal;
	} catch (error) {
		new Notice(error instanceof Error ? error.message : '无法读取项目文件。');
		return;
	}
}
