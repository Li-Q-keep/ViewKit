import { MarkdownView, type App, type MarkdownPostProcessorContext } from 'obsidian';
import { parseView, type ViewSpec } from './view-config';

export interface InlineTarget {
	sourcePath: string;
	/** 没有可写的活动笔记时，只提供预览和复制。 */
	write?: (spec: ViewSpec) => void | Promise<void>;
}

export function blockText(spec: ViewSpec) {
	return ['```viewkit', JSON.stringify(spec, null, 2), '```'].join('\n');
}

/** 捕获打开弹窗时的笔记和光标位置，不在用户切换笔记后向新文件写入。 */
export function insertionTarget(app: App): InlineTarget {
	const view = app.workspace.getActiveViewOfType(MarkdownView);
	const sourcePath = view?.file?.path ?? '';
	if (!view || !sourcePath || view.getMode() !== 'source') return { sourcePath };
	const { editor } = view;
	const pos = editor.getCursor('to');
	const line = editor.getLine(pos.line);
	return {
		sourcePath,
		write(spec) {
			if (
				app.workspace.getActiveViewOfType(MarkdownView) !== view ||
				view.file?.path !== sourcePath ||
				view.getMode() !== 'source' ||
				editor.getLine(pos.line) !== line
			) {
				throw new Error('笔记或插入位置已变化，请复制代码块后手动粘贴。');
			}
			// 保留选区。单独起行，避免 Markdown 将围栏解析为段落中的普通字符。
			const before = pos.ch > 0 ? '\n\n' : '';
			const after = pos.ch < line.length ? '\n\n' : '\n';
			const inserted = before + blockText(spec) + after;
			const offset = editor.posToOffset(pos);
			editor.replaceRange(inserted, pos);
			editor.setCursor(editor.offsetToPos(offset + inserted.length));
		},
	};
}

export function parseInline(source: string) {
	try {
		return parseView(source);
	} catch (error) {
		const message = error instanceof Error ? error.message : '配置无效。';
		throw new Error(message.replace(/\.view 文件/g, '组件配置').replace(/\.view/g, '内联配置'));
	}
}

interface BlockRange {
	start: number;
	end: number;
}

/**
 * 只识别独占一行、没有列表或引用前缀的围栏。逐段跳过其他代码块，
 * 避免误改文档中嵌套展示的示例。内容相同且上下文不能消歧时拒绝写回。
 */
export function locateBlock(lines: string[], source: string, hint?: number): BlockRange {
	const matches: BlockRange[] = [];
	const expected = source.replace(/\r\n/g, '\n').trim();
	for (let i = 0; i < lines.length; i++) {
		const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(lines[i] ?? '');
		if (!open?.[1]) continue;
		const start = i;
		const fence = open[1];
		while (++i < lines.length) {
			const end = lines[i]?.trim() ?? '';
			if (end.startsWith(fence) && /^[`]+$|^~+$/.test(end)) break;
		}
		if (i >= lines.length || open[2]?.trim() !== 'viewkit') continue;
		if (
			lines
				.slice(start + 1, i)
				.join('\n')
				.trim() !== expected
		)
			continue;
		if (start === hint) return { start, end: i };
		matches.push({ start, end: i });
	}
	if (matches.length === 1 && matches[0] && hint === undefined) return matches[0];
	throw new Error('无法确认原代码块的位置或内容。请复制新代码，检查原文后替换。');
}

export function editingTarget(
	app: App,
	ctx: MarkdownPostProcessorContext,
	node: HTMLElement,
	source: string,
): InlineTarget {
	const sourcePath = ctx.sourcePath;
	const active = app.workspace.getActiveViewOfType(MarkdownView);
	if (!active || active.file?.path !== sourcePath) return { sourcePath };
	const hint = ctx.getSectionInfo(node)?.lineStart;
	return {
		sourcePath,
		async write(spec) {
			const view = app.workspace.getActiveViewOfType(MarkdownView);
			if (!view || view !== active || view.file?.path !== sourcePath)
				throw new Error('请回到原笔记再保存。');
			const body = JSON.stringify(spec, null, 2);
			if (view.getMode() === 'source') {
				const { editor } = view;
				const range = locateBlock(editor.getValue().split('\n'), source, hint);
				editor.replaceRange(
					body + '\n',
					{ line: range.start + 1, ch: 0 },
					{ line: range.end, ch: 0 },
				);
				return;
			}
			// 阅读视图通过 Vault.process 原子替换围栏内部，保留外部文字和换行格式。
			await app.vault.process(view.file, (current) => {
				const eol = current.includes('\r\n') ? '\r\n' : '\n';
				const lines = current.split(eol);
				const range = locateBlock(lines, source, hint);
				return [
					...lines.slice(0, range.start + 1),
					body.replace(/\n/g, eol),
					...lines.slice(range.end),
				].join(eol);
			});
		},
	};
}
