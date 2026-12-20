import type { App } from 'obsidian';
import { el, heading, linkText } from './ui';
import { isDate, type ViewItem, type ViewSpec } from './view-config';

const day = 86400000;
export function today() {
	const date = new Date();
	return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function heatmap(app: App, root: HTMLElement, spec: ViewSpec, items: ViewItem[], sourcePath: string) {
	const end = Date.parse((spec.end ?? today()) + 'T00:00:00Z');
	const weeks = spec.weeks ?? 26;
	// 先确定本地日历上的截止日期，再用 UTC 计算日差，避免夏令时让列错位。
	// 每列从周一开始。最后一列中截止日期之后的格子隐藏，保留行对齐。
	const weekday = (new Date(end).getUTCDay() + 6) % 7;
	const start = end - (7 * (weeks - 1) + weekday) * day;
	const activity = new Map<string, { count: number; item: ViewItem }>();
	let max = 0;
	for (const item of items) {
		if (!isDate(item.date)) continue;
		const timestamp = Date.parse(item.date + 'T00:00:00Z');
		const amount = Number(item.value ?? 1);
		if (timestamp < start || timestamp > end || !Number.isFinite(amount) || amount < 0) continue;
		const count = (activity.get(item.date)?.count ?? 0) + amount;
		activity.set(item.date, { count, item });
		max = Math.max(count, max);
	}

	if (spec.heading) heading(root, spec.heading, spec.icon || 'calendar-days');
	if (spec.description) el(root, 'div', 'vk-subtitle', spec.description);
	const scroll = el(root, 'div', 'vk-heat-scroll');
	const grid = el(scroll, 'div', 'vk-heatmap');
	grid.setCssProps({ '--vk-weeks': String(weeks) });
	grid.setAttribute('role', 'group');
	grid.setAttribute('aria-label', spec.heading || '每日活动');
	for (let index = 0; index < weeks * 7; index++) {
		const timestamp = start + index * day;
		const date = new Date(timestamp).toISOString().slice(0, 10);
		const entry = activity.get(date);
		const count = entry?.count ?? 0;
		const cell = entry?.item.link
			? linkText(app, grid, '', entry.item.link, sourcePath, 'vk-day')
			: el(grid, 'span', 'vk-day');
		cell.dataset.date = date;
		cell.dataset.level = String(count > 0 ? Math.ceil((count / max) * 4) : 0);
		cell.title = [date, String(count), entry?.item.title].filter(Boolean).join(' · ');
		cell.setAttribute('aria-label', cell.title);
		if (timestamp > end) cell.classList.add('vk-future');
	}
}
