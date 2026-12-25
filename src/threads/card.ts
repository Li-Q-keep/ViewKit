import { Menu, Notice, Platform, type App } from 'obsidian';
import { accent, button, el, icon, linkText, target } from '../ui';
import type { ThreadCollection } from './collection';
import {
	threadCanEdit,
	threadFileIndex,
	threadFileLabel,
	threadFilesDialog,
	threadJournalDialog,
	threadProjectDialog,
	threadResolve,
} from './editing';
import { threadFields, threadOptionIcons, inThreadInbox, type ThreadLink, type ThreadRow } from './model';

/** 兼容旧配置的绝对路径。只在桌面端提供手动复制，避免把笔记中的内容交给系统执行。 */
function workspacePath(raw: string) {
	let path = raw;
	if (/^file:\/\/\/[^/]/i.test(raw)) {
		try {
			path = decodeURIComponent(raw.slice('file://'.length)).replace(/^\/([a-z]:\/)/i, '$1');
		} catch {
			return;
		}
	}
	if (!/^(?:[a-z]:[\\/]|\/[^/\\])/i.test(path)) return;
	if (/[\p{Cc}?#]|(?:^|[\\/])\.\.(?:[\\/]|$)/u.test(path)) return;
	return path;
}

function threadLink(app: App, parent: HTMLElement, row: ThreadRow, item: Omit<ThreadLink, 'kind'>) {
	const { url, label, glyph } = item;
	const dest = target(url);
	if (!dest) {
		const path = glyph === 'folder-open' && Platform.isDesktopApp && workspacePath(url);
		if (!path) return;
		const copy = button(
			parent,
			'复制工作区路径',
			() => {
				const clipboard = parent.ownerDocument.defaultView?.navigator.clipboard;
				if (!clipboard) {
					new Notice('剪贴板不可用。');
					return;
				}
				void clipboard.writeText(path).then(
					() => new Notice('已复制工作区路径。'),
					() => new Notice('无法复制工作区路径。'),
				);
			},
			'copy',
		);
		copy.classList.add('vk-thread-link');
		copy.title += ' · ' + path;
		return copy;
	}
	if (!dest.external && !threadResolve(app, row, url)) return;
	const anchor = linkText(app, parent, '', url, row.sourcePath, 'vk-thread-link');
	icon(anchor, glyph, glyph === 'folder-open' ? 'green' : glyph === 'github' ? '' : 'blue');
	anchor.setAttribute('aria-label', label);
	anchor.title = label + ' · ' + url;
	return anchor;
}

function caption(parent: HTMLElement, cls: string, value: string, tag: 'div' | 'span' = 'div') {
	const node = el(parent, tag, cls, value);
	node.title = value;
	// 触摸设备没有悬停提示。只切换被截断的纯文本，保留链接的打开行为。
	node.onpointerup = (event) => {
		if (event.pointerType !== 'touch' || event.target !== node) return;
		if (
			node.classList.contains('vk-expanded') ||
			node.scrollHeight > node.clientHeight ||
			node.scrollWidth > node.clientWidth
		)
			node.classList.toggle('vk-expanded');
	};
	return node;
}

function cardActions(view: ThreadCollection, row: ThreadRow) {
	const { app, options } = view;
	const details = (key?: 'stage' | 'status') =>
		view.showModal(threadProjectDialog(app, row, options, (fm) => view.applyProps(row, fm), key));
	const note = (mode: 'memo' | 'resume' | 'milestone') =>
		view.showModal(threadJournalDialog(app, row, options, mode, (raw) => view.applyJournal(row, raw)));
	const files = () => view.showModal(threadFilesDialog(view, row));
	const menu = (trigger: HTMLElement) => {
		const actions = new Menu();
		const items: [string, string, () => void][] = [
			['项目属性', 'sliders-horizontal', () => details()],
			['新增随记', 'notebook-pen', () => note('memo')],
			['记录恢复点', 'bookmark', () => note('resume')],
			['记录里程碑', 'flag', () => note('milestone')],
			['项目文件', 'folder-open', files],
		];
		if (options.thread.projectSource !== 'readme' || inThreadInbox(options.thread, row.folder))
			items.push(['同目录新建线程', 'git-branch-plus', () => view.createThread(row.folder)]);
		for (const [name, glyph, run] of items)
			actions.addItem((i) => i.setTitle(name).setIcon(glyph).onClick(run));
		view.showMenu(actions, trigger);
	};
	return { details, note, files, menu };
}

type Actions = ReturnType<typeof cardActions>;

function renderHeader(view: ThreadCollection, card: HTMLElement, row: ThreadRow, actions: Actions) {
	const { app, options } = view;
	const t = options.thread;
	const head = el(card, 'div', 'vk-thread-head');
	const color = row.color || (row.stage === 'learning' ? 'green' : 'blue');
	if (options.titleIcons) icon(head, row.icon || 'network', color, options.tint);
	const copy = el(head, 'div', 'vk-thread-copy');
	linkText(app, copy, row.title, row.link, row.sourcePath, 'vk-thread-title').title = row.title;

	if (
		row.folder &&
		t.source !== 'query' &&
		row.title !== row.folder.split('/').pop() &&
		(row.folder !== t.folder || inThreadInbox(t, row.folder))
	) {
		const location = el(copy, 'div', 'vk-thread-location', row.folder.split('/').pop());
		location.title = row.folder;
	}
	const line = el(head, 'div', 'vk-thread-state');
	for (const key of ['status', 'stage'] as const) {
		const choices = key === 'status' ? t.statuses : t.stages;
		const selected = choices.find((item) => item.id === row[key]);
		const label = selected?.label || row[key];
		const editable = row.logTarget && threadCanEdit(t.fields, key, row.props);
		if (!label && !editable) continue;
		const chip = el(key === 'stage' ? card : line, editable ? 'button' : 'span', 'vk-thread-' + key);
		const fallback = key === 'stage' ? '填写阶段 · 为什么停在这里' : '设置状态';
		icon(
			chip,
			key === 'stage' ? 'waypoints' : threadOptionIcons.get(row.status) || 'circle',
			key === 'stage' ? color : selected?.color,
		);
		el(chip, 'span', '', label || fallback);
		if (!label) chip.classList.add('vk-unset');
		if (key === 'status') chip.setCssProps({ '--vk-status-color': accent(selected?.color ?? '') });
		chip.title = threadFields[key] + ' · ' + (label || fallback);
		if (editable) {
			chip.setAttribute('type', 'button');
			chip.setAttribute('aria-label', '更改' + chip.title);
			chip.onclick = () => actions.details(key);
		}
	}
	if (row.logTarget) {
		const more = button(line, '项目操作', () => actions.menu(more), 'ellipsis');
		more.classList.add('vk-thread-menu');
		more.setAttribute('aria-haspopup', 'menu');
	}
}

function renderProgress(view: ThreadCollection, card: HTMLElement, row: ThreadRow, actions: Actions) {
	const { app, options } = view;
	const compact = options.density === 'compact';
	if (!compact && row.description) caption(card, 'vk-thread-summary', row.description);
	if (!compact && row.progress) caption(card, 'vk-thread-progress', row.progress);
	if (row.resume || row.journal?.memo || row.logTarget || row.journalError) {
		const box = el(card, 'div', 'vk-resume');
		const bar = el(box, 'div', 'vk-resume-head');
		icon(bar, 'bookmark', 'green');
		el(bar, 'span', '', '恢复点 · 下一步');
		if (row.logTarget) button(bar, '记录恢复点', () => actions.note('resume'), 'pencil');
		if (row.journal?.memo && !compact) caption(box, 'vk-resume-memo', '随记 · ' + row.journal.memo);
		if (row.journalError) caption(box, 'vk-resume-memo', '正文未能读取，请刷新组件。');
		const content = caption(
			box,
			'vk-resume-text',
			row.resume || (row.logTarget ? '点铅笔写下一个具体动作…' : '尚未填写'),
		);
		const dest = /^(?:https?:\/\/\S+|\[\[[^\]\n]+\]\])$/i.test(row.resume) && target(row.resume);
		if (dest && (dest.external || threadResolve(app, row, row.resume))) {
			content.replaceChildren();
			linkText(app, content, row.resume, row.resume, row.sourcePath);
		}
	}
	if (row.journal?.milestone && options.thread.milestoneLines) {
		const marker = el(card, 'div', 'vk-thread-milestone');
		icon(marker, 'flag', 'orange');
		caption(marker, '', row.journal.milestone, 'span');
	}
	if (!compact && (row.checkpoint || row.deadline)) {
		const meta = el(card, 'div', 'vk-thread-meta');
		if (row.checkpoint) el(meta, 'span', '', 'Checkpoint · ' + row.checkpoint);
		if (row.deadline) el(meta, 'span', '', 'Deadline · ' + row.deadline);
	}
}

function renderFooter(view: ThreadCollection, card: HTMLElement, row: ThreadRow, actions: Actions) {
	const { app, options } = view;
	const t = options.thread;
	const links = el(card, 'footer', 'vk-thread-links');
	if (row.sourcePath)
		threadLink(app, links, row, { label: '项目笔记', glyph: 'notebook-pen', url: row.sourcePath });
	const counts = new Map<string, number>();
	for (const item of row.links) {
		const n = counts.get(item.kind) ?? 0;
		if (n < t.linkCount && threadLink(app, links, row, item)) counts.set(item.kind, n + 1);
	}
	if (row.logTarget) {
		const grouped = [...threadFileIndex(app, row, t).values()];
		const open = button(links, '项目文件与关联', actions.files, 'folder-open');
		open.classList.add('vk-thread-link', 'vk-thread-files');
		const names = grouped.slice(0, t.fileCount).map(({ file }) => threadFileLabel(file));
		el(open, 'span', '', [grouped.length, ...names].join(' · '));
		open.title = '项目文件 ' + grouped.length + (names.length ? '\n' + names.join('\n') : '');
	}
	if (row.domains.length && t.domainCount) {
		const domains = el(links, 'div', 'vk-thread-domains');
		domains.title = row.domains.join(' · ');
		for (const value of row.domains.slice(0, t.domainCount)) {
			const label =
				value
					.replace(/^\[\[([^\]]+)\]\]$/, '$1')
					.split('|')
					.pop() ?? value;
			if (
				/^(?:\[\[|https?:\/\/)/i.test(value) &&
				(target(value)?.external || threadResolve(app, row, value))
			)
				linkText(app, domains, label, value, row.sourcePath, 'vk-thread-domain');
			else el(domains, 'span', 'vk-thread-domain', label);
		}
	}
	if (row.logTarget) {
		button(links, '新增随记', () => actions.note('memo'), 'message-square-plus').classList.add(
			'vk-thread-add',
		);
		button(links, '记录里程碑', () => actions.note('milestone'), 'flag').classList.add('vk-thread-add');
	}
}

export function threadCard(view: ThreadCollection, grid: HTMLElement, row: ThreadRow) {
	const t = view.options.thread;
	const card = el(grid, 'article', 'vk-item vk-thread');
	card.setCssProps({
		'--vk-title-lines': String(t.titleLines),
		'--vk-summary-lines': String(t.summaryLines),
		'--vk-progress-lines': String(t.progressLines),
		'--vk-resume-lines': String(t.resumeLines),
		'--vk-milestone-lines': String(t.milestoneLines || 1),
	});
	const actions = cardActions(view, row);
	renderHeader(view, card, row, actions);
	renderProgress(view, card, row, actions);
	renderFooter(view, card, row, actions);
}
