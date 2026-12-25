import { Notice, setIcon, type App } from 'obsidian';
import type { Row } from './records';

export function el<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls = '', value = '') {
	const node = parent.ownerDocument.createElement(tag);
	node.className = cls;
	if (value) node.textContent = value;
	parent.append(node);
	return node;
}
export function button(parent: HTMLElement, label: string, onClick: (event: MouseEvent) => void, glyph = '') {
	const b = el(parent, 'button', 'vk-button', glyph ? '' : label);
	b.type = 'button';
	b.setAttribute('aria-label', label);
	b.title = label;
	if (glyph) setIcon(b, glyph);
	b.onclick = onClick;
	return b;
}
export function dropdown(
	parent: HTMLElement,
	label: string,
	values: Record<string, string>,
	current: string,
	change: (value: string) => void,
) {
	const select = el(parent, 'select', 'vk-select');
	select.setAttribute('aria-label', label);
	for (const [key, name] of Object.entries(values)) el(select, 'option', '', name).value = key;
	select.value = current;
	select.onchange = () => change(select.value);
	return select;
}

export function accent(input: string) {
	if (/^#([a-f\d]{3}|[a-f\d]{6})$/i.test(input)) return input;
	if (/^(red|orange|yellow|green|cyan|blue|purple|pink)$/.test(input)) return `var(--color-${input})`;
	return 'var(--interactive-accent)';
}
export function icon(parent: HTMLElement, name: string, color = '', tint = false) {
	const node = el(parent, 'span', tint ? 'vk-icon vk-tint' : 'vk-icon');
	node.setAttribute('aria-hidden', 'true');
	node.setCssProps({ '--vk-ink': accent(color) });
	if (/^[a-z0-9-]+$/.test(name)) setIcon(node, name);
	if (!node.firstChild) setIcon(node, 'file-text');
	return node;
}

/** 只接受库内路径和 HTTP(S)，其他协议或不安全目标降级为文本。 */
export function target(raw: string): { url: string; external: boolean } | null {
	const url = raw
		.trim()
		.replace(/^!?\[\[([^|\]]+)(?:\|[^\]]*)?\]\]$/, '$1')
		.trim();
	if (!url || /[\p{Cc}\\]/u.test(url) || url.startsWith('/')) return null;
	if (/^https?:\/\//i.test(url)) {
		try {
			const link = new URL(url);
			return link.username || link.password ? null : { url: link.href, external: true };
		} catch {
			return null;
		}
	}
	return /:|(?:^|\/)\.\.(?:\/|$)/.test(url.split('#')[0] ?? '') ? null : { url, external: false };
}
export function linkText(
	app: App,
	parent: HTMLElement,
	label: string,
	raw: string,
	sourcePath: string,
	cls = 'vk-link',
) {
	const dest = target(raw);
	if (!dest) return el(parent, 'span', cls, label);
	const a = el(parent, 'a', cls, label);
	if (dest.external) {
		a.href = dest.url;
		a.target = '_blank';
		a.rel = 'noopener noreferrer';
	} else {
		a.href = '#';
		a.dataset.href = dest.url;
		a.onclick = (event) => {
			event.preventDefault();
			event.stopPropagation();
			void app.workspace
				.openLinkText(dest.url, sourcePath, event.ctrlKey || event.metaKey)
				.catch(() => new Notice('Could not open this link.'));
		};
	}
	return a;
}
export const imageExtension = /^(png|jpe?g|gif|webp|bmp|avif|svg)$/i;

/** 网络封面仅供显式开启的 Bases 视图使用。先检查地址再交给浏览器按需加载。 */
function coverSource(app: App, raw: string | undefined, path: string, remote: boolean) {
	if (!raw) return;
	const markdown = raw.trim().match(/^!\[[^\]]*\]\((.+)\)$/);
	const dest = target(markdown?.[1] ?? raw);
	if (!dest) return;
	if (dest.external) {
		if (!remote || !dest.url.startsWith('https://')) return;
		const url = new URL(dest.url);
		// 不向已知文档地址发送图片请求，支持带查询参数的图片 CDN。
		if (!/\.(?:png|jpe?g|gif|webp|bmp|avif|svg)$/i.test(url.pathname)) return;
		return dest.url;
	}
	const file = app.metadataCache.getFirstLinkpathDest(dest.url, path);
	if (!file || !imageExtension.test(file.extension)) return;
	return app.vault.getResourcePath(file);
}
export function cover(
	app: App,
	parent: HTMLElement,
	row: Pick<Row, 'title' | 'cover' | 'fallbackCover' | 'sourcePath'>,
	remote = false,
	hideTitle = false,
) {
	const frame = el(parent, 'div', 'vk-cover-frame');
	const placeholder = () => {
		frame.replaceChildren();
		if (!hideTitle) el(frame, 'span', 'vk-cover-placeholder', row.title).title = row.title;
		else icon(frame, 'image');
	};
	const primary = coverSource(app, row.cover, row.sourcePath, remote);
	const fallback = () => coverSource(app, row.fallbackCover, row.sourcePath, remote);
	const src = primary || fallback();
	if (!src) {
		placeholder();
		return frame;
	}
	const img = el(frame, 'img', 'vk-cover');
	img.setAttribute('loading', 'lazy');
	img.referrerPolicy = 'no-referrer';
	img.decoding = 'async';
	img.alt = '';
	img.onerror = () => {
		const next = primary && fallback();
		if (!next || next === src) {
			placeholder();
			return;
		}
		img.onerror = placeholder;
		img.src = next;
	};
	img.src = src;
	return frame;
}
export function actions(app: App, parent: HTMLElement, row: Row) {
	const links = row.actions.filter((a) => target(a.link));
	if (!links.length) return;
	const bar = el(parent, 'div', 'vk-actions');
	for (const { label, link } of links) {
		const item = el(bar, 'span', 'vk-action');
		const id = /slide|beamer/i.test(label)
			? 'presentation'
			: /source|code/i.test(label)
				? 'code-xml'
				: 'file-text';
		icon(item, id, id === 'presentation' ? 'orange' : id === 'file-text' ? 'blue' : 'purple');
		linkText(app, item, label, link, row.sourcePath);
	}
}
export function applyLayout(root: HTMLElement, density: string, columns: number, ratio: string) {
	root.dataset.density = density;
	root.setCssProps({ '--vk-cols': String(columns), '--vk-ratio': ratio.replace(':', '/') });
}
export function heading(root: HTMLElement, title: string, glyph = 'library') {
	const bar = el(root, 'div', 'vk-header');
	if (title) {
		icon(bar, glyph, 'blue');
		el(bar, 'div', 'vk-heading', title);
	}
	return bar;
}
