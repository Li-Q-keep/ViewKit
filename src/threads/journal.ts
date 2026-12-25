import { type App, TFile } from 'obsidian';
import { today } from '../heatmap';
import type { ThreadRow, ThreadJournal } from './model';

type JournalConfig = { logHeading?: string };
type SectionKey = 'memo' | 'milestone' | 'links';
interface Line {
	start: number;
	end: number;
	line: string;
}
interface Section {
	name: string;
	start: number;
	end: number;
	lines: Line[];
}
type JournalEntry = Partial<Pick<ThreadJournal, 'memo' | 'resume' | 'milestone'>>;

// 保留原文偏移量，避免用正则全局替换相同标题、代码块或 YAML 中的内容。
function threadSections(raw: string, t: JournalConfig, writing = false) {
	const names = { memo: t?.logHeading?.trim() || '研究记录', milestone: '里程碑', links: '相关文件' };
	const parts: Record<SectionKey, Section[]> = { memo: [], milestone: [], links: [] };
	if (/[\p{Cc}]|^#|\s#+$/u.test(names.memo) || new Set(Object.values(names)).size !== 3)
		throw new Error('请为随记设置独立的二级标题，不含 ##，且不能与里程碑或相关文件重名。');
	let yaml = false,
		fence = '',
		comment = '',
		section: Section | undefined;
	for (const hit of raw.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
		if (!hit[0]) break;
		const start = hit.index,
			end = start + hit[0].length;
		const line = hit[0].replace(/[\r\n]+$/, '').replace(/^\uFEFF/, '');
		if (!start && /^---[ \t]*$/.test(line)) {
			yaml = true;
			continue;
		}
		if (yaml) {
			if (/^(?:---|\.\.\.)[ \t]*$/.test(line)) yaml = false;
			continue;
		}

		const marker = comment ? undefined : /^ {0,3}([\x60]{3,}|~{3,})/.exec(line)?.[1];
		if (fence) {
			if (marker?.startsWith(fence) && line.trim() === marker) fence = '';
			continue;
		}
		if (marker) {
			fence = marker;
			continue;
		}
		// 行尾开始的多行注释也要跳过，行内代码示例不打开注释。
		const plain = line.replace(/\x60+[^\x60]*\x60+/g, '');
		let hidden = !!comment;
		for (const token of plain.matchAll(/<!--|-->|%%/g)) {
			if (comment) {
				if (token[0] === comment) comment = '';
			} else if (token[0] !== '-->') {
				comment = token[0] === '<!--' ? '-->' : '%%';
				hidden = true;
			}
		}
		if (hidden) continue;
		const heading = /^ {0,3}(#{1,2})(?:[ \t]+(.*))?$/.exec(line);
		if (heading) {
			if (section) section.end = start;
			section = void 0;
			if (heading[1] === '##') {
				const name = (heading[2] || '').replace(/[ \t]+#+[ \t]*$/, '').trim();
				const key =
					(Object.keys(names) as SectionKey[]).find((k) => names[k] === name) ||
					(!t?.logHeading && /^(?:Memos|Research Log)$/i.test(name) ? 'memo' : '');
				if (key) {
					section = { name, start: end, end: raw.length, lines: [] };
					parts[key].push(section);
				}
			}
		} else if (section) section.lines.push({ line, start, end });
	}
	if (writing && (yaml || fence || comment))
		throw new Error('属性区、代码块或注释未闭合，请检查项目笔记。');
	return { names, parts };
}
// 允许移除的对象仅限没有注释、重复引用或嵌套内容的独立双链行。
function threadFileLinks(sections: Section[]) {
	const found = new Map<string, Line | null>();
	for (const section of sections)
		for (const [i, item] of section.lines.entries()) {
			if (/^(?: {4}|\t)/.test(item.line)) continue;
			const line = item.line.replace(/\x60+[^\x60]*\x60+/g, '');
			for (const m of line.matchAll(/\[\[([^[\]#|]+)(?:[#|][^\]]*)?\]\]/g)) {
				if (m.index > 0 && /[!\\]/.test(line[m.index - 1] ?? '')) continue;
				const path = m[1]?.trim().replace(/\.md$/i, '');
				if (!path) continue;
				let j = i + 1;
				while (j < section.lines.length && !section.lines[j]?.line.trim()) j++;
				const next = section.lines[j];
				const gap = next?.start ?? section.end;
				const standalone = gap === section.lines[j - 1]?.end && !/^\s/.test(next?.line || '');
				const simple = standalone && /^-[ \t]+\[\[[^[\]#|]+\]\][ \t]*$/.test(item.line);
				found.set(path, simple && !found.has(path) ? item : null);
			}
		}
	return found;
}
export function threadJournal(raw: string, t: JournalConfig): ThreadJournal {
	const { parts } = threadSections(raw, t);
	const links = threadFileLinks(parts.links);
	const result = {
		memo: '',
		resume: '',
		milestone: '',
		links: [...links.keys()],
		editableLinks: [...links].filter(([, item]) => item).map(([path]) => path),
	};
	for (const section of [...parts.memo, ...parts.milestone]) {
		const milestone = parts.milestone.includes(section);
		let field: keyof JournalEntry | undefined,
			last = -1,
			legacy = false;
		for (const { line, start, end } of section.lines) {
			if (line.startsWith('    ') && start === last && field) {
				result[field] += '\n' + line.slice(4);
				last = end;
				continue;
			}
			if (!line.trim()) continue;
			if (!milestone && /^###\s+\d{4}-\d\d-\d\d/.test(line)) {
				legacy = true;
				continue;
			}
			const item = /^[-*]\s+(?:\[[ xX]\]\s+)?(?:\d{4}-\d\d-\d\d(?: \d\d:\d\d)?\s*·\s*)?(.+)$/.exec(
				line,
			);
			const follow = !milestone && /^ {2}-\s+继续[：:]\s*(.+)$/.exec(line);
			if (follow) {
				field = 'resume';
				result.resume = follow[1]?.trim() ?? '';
			} else if (item || (legacy && !/^(?:\s|#)/.test(line))) {
				legacy = false;
				const value = (item?.[1] || line).trim();
				if (milestone) {
					field = 'milestone';
					result.milestone = value
						.replace(/\s+\^[\w-]+$/, '')
						.replace(/\s*\[end::[^\]]*\]$/, '')
						.trim();
				} else {
					// 随记和恢复点分别取最后一条，单独补记实验结果时保留下次的动作。
					field = /^继续[：:]/.test(value) ? 'resume' : 'memo';
					result[field] = value.replace(/^继续[：:]\s*/, '');
				}
			} else field = undefined;
			last = end;
		}
	}
	return result;
}
export function threadSectionTarget(raw: string, t: JournalConfig, key: SectionKey) {
	const { names, parts } = threadSections(raw, t, true);
	if (parts[key].length > 1) throw new Error('存在多个“' + names[key] + '”区段，请先合并或指定唯一标题。');
	return { section: parts[key][0], name: parts[key][0]?.name || names[key] };
}
function threadSectionAppend(raw: string, t: JournalConfig, key: SectionKey, entry: string) {
	const { section, name } = threadSectionTarget(raw, t, key);
	const at = section?.end ?? raw.length;
	const nl = raw.match(/\r\n?|\n/)?.[0] || '\n';
	const before = raw.slice(0, at).replace(/[\r\n]+$/, '');
	const gap = !before ? '' : section && before.length > section.start ? nl : nl + nl;
	const tail = raw.slice(before.length, at) || nl;
	const heading = section ? '' : '## ' + name + nl + nl;
	return before + gap + heading + entry.replace(/\r\n?|\n/g, nl) + tail + raw.slice(at);
}
export function threadJournalAppend(raw: string, t: JournalConfig, entry: JournalEntry) {
	const format = (s?: string) => (s || '').trim().replace(/\r\n?|\n/g, '\n    ');
	const memo = format(entry.memo),
		resume = format(entry.resume),
		milestone = format(entry.milestone);
	if (memo || resume) {
		const follow = resume ? (memo ? '\n  - ' : '') + '继续：' + resume : '';
		const time = new Date().toTimeString().slice(0, 5);
		raw = threadSectionAppend(raw, t, 'memo', '- ' + today() + ' ' + time + ' · ' + memo + follow);
	}
	if (milestone) raw = threadSectionAppend(raw, t, 'milestone', '- [x] ' + today() + ' · ' + milestone);
	return raw;
}
export function threadJournalLinks(raw: string, t: JournalConfig, add: string[], remove: string[]) {
	const { section } = threadSectionTarget(raw, t, 'links');
	const found = threadFileLinks(section ? [section] : []);
	const toRemove = new Set(remove);
	for (const path of toRemove) {
		if (!found.get(path)) throw new Error('找不到唯一、独立的双链行，请在笔记中核对 · ' + path);
	}
	const additions = [];
	for (const path of new Set(add)) {
		if (
			typeof path !== 'string' ||
			/[\p{Cc}[\]#|\\]|(?:^|\/)\.\.?(?:\/|$)/u.test(path) ||
			!path ||
			path.trim() !== path
		)
			throw new Error('路径无法安全写成双链 · ' + path);
		if (found.has(path)) toRemove.delete(path);
		else additions.push('- [[' + path + ']]');
	}
	let cursor = 0,
		body = '';
	for (const [path, item] of found)
		if (item && toRemove.has(path)) {
			body += raw.slice(cursor, item.start);
			cursor = item.end;
		}
	body += raw.slice(cursor);
	return additions.length ? threadSectionAppend(body, t, 'links', additions.join('\n')) : body;
}

// 文件名一致也可能已删除并重建。读取前后和提交回调内都核对文件对象。
export function threadBodyFile(app: App, row: ThreadRow) {
	const file = row.logTarget?.file,
		path = row.logTarget?.path;
	if (
		!(file instanceof TFile) ||
		file.extension !== 'md' ||
		file.path !== path ||
		app.vault.getFileByPath(path) !== file
	)
		throw new Error('无法确认项目笔记，文件可能已移动、删除或替换，请刷新后重试。');
	return file;
}
export async function threadBodySnapshot(app: App, row: ThreadRow) {
	const raw = await app.vault.read(threadBodyFile(app, row));
	threadBodyFile(app, row);
	return raw;
}
export async function threadBodyCommit(app: App, row: ThreadRow, original: string, next: string) {
	const file = threadBodyFile(app, row);
	if (original === next) return original;
	return app.vault.process(file, (current) => {
		threadBodyFile(app, row);
		if (current !== original) throw new Error('项目笔记已变动，请保留输入并刷新后再试。');
		return next;
	});
}
