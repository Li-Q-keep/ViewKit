import type { App, TFile } from 'obsidian';
import { threadJournal } from './journal';
import type { ThreadConfig, ThreadJournal, ThreadRow } from './model';

/** 正文的最新记录优先于旧版 resume 属性。只修改组件内的数据，不修改元数据缓存。 */
export function setJournal(row: ThreadRow, journal: ThreadJournal) {
	row.journal = journal;
	row.journalError = false;
	row.resume = journal.resume || journal.memo || row.propertyResume;
	Object.assign(row.values, { resume: row.resume, memo: journal.memo, milestone: journal.milestone });
}

/** 默认只读取当前页。仅在搜索或过滤涉及正文时扩展到其余候选项目。 */
export class JournalReader {
	private generation = 0;
	private queue: ThreadRow[] = [];
	private checked = new WeakSet<ThreadRow>();
	private running = 0;
	private dirty = false;
	private config?: ThreadConfig;

	constructor(
		private app: App,
		private redraw: () => void,
	) {}

	reset(config?: ThreadConfig) {
		this.generation++;
		this.config = config;
		this.queue = [];
		this.checked = new WeakSet();
		this.dirty = false;
	}

	request(rows: ThreadRow[]) {
		const config = this.config;
		if (!config || config.source === 'query') return;
		// 搜索、换页时丢弃尚未开始的旧任务。倒序入栈使页面前部先读取。
		this.queue = rows
			.filter((row) => {
				if (!row.file || row.journal || this.checked.has(row)) return false;
				const headings = this.app.metadataCache.getFileCache(row.file)?.headings;
				return (
					!headings ||
					headings.some(
						({ level, heading }) =>
							level === 2 &&
							(heading === config.logHeading ||
								/^(研究记录|Memos|Research Log|里程碑|相关文件)$/i.test(heading)),
					)
				);
			})
			.reverse();
		const slots = Math.min(4 - this.running, this.queue.length);
		for (let i = 0; i < slots; i++) void this.readNext();
	}

	private async readNext() {
		this.running++;
		for (let row = this.queue.pop(); row; row = this.queue.pop()) {
			if (!row.file || !this.config || row.journal) continue;
			this.checked.add(row);
			await this.read(row, row.file, this.config, this.generation);
		}
		if (--this.running === 0 && this.dirty) {
			this.dirty = false;
			this.redraw();
		}
	}

	private async read(row: ThreadRow, file: TFile, config: ThreadConfig, generation: number) {
		// 禁止已关闭的视图、旧的查询或手动编辑之前发起的读取覆盖新值。
		const stale = () => this.generation !== generation || row.journal || file.path !== row.sourcePath;
		try {
			const raw = await this.app.vault.cachedRead(file);
			if (stale()) return;
			setJournal(row, threadJournal(raw, config));
		} catch {
			if (stale()) return;
			row.journalError = true;
		}
		this.dirty = true;
	}
}
