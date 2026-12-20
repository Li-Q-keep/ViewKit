import { parse as load, stringify as dump } from 'yaml';
export const Platform = { isDesktopApp: true };
export class Menu {
	items = [];
	addItem(build) {
		const item = {
			setTitle(title) {
				this.title = title;
				return this;
			},
			setIcon() {
				return this;
			},
			onClick(fn) {
				this.run = fn;
				return this;
			},
		};
		build(item);
		this.items.push(item);
		return this;
	}
	showAtMouseEvent() {
		Menu.last = this;
	}
	hide() {
		Menu.last = undefined;
	}
	showAtPosition() {
		Menu.last = this;
	}
}
export class TFolder {
	constructor(path = '', children = []) {
		this.path = path;
		this.children = children;
	}
}
export const parseYaml = load;
export const stringifyYaml = dump;
export function getFrontMatterInfo(raw) {
	const m = /^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(raw);
	const exists = !!m && m.index === 0;
	return {
		exists,
		frontmatter: exists ? m[1] : '',
		from: exists ? raw.indexOf('\n') + 1 : 0,
		to: exists ? m[0].lastIndexOf('---') : 0,
		contentStart: exists ? m[0].length : 0,
	};
}
// Test double for the documented parts of Obsidian that the plugin uses.
export class Component {
	disposers = [];
	children = new Set();
	load() {
		if (this.loaded) return;
		this.loaded = true;
		const ready = this.onload?.();
		for (const child of this.children) child.load();
		return ready;
	}
	unload() {
		if (!this.loaded) return;
		this.loaded = false;
		this.onunload?.();
		for (const child of this.children) child.unload();
		this.children.clear();
		for (const dispose of this.disposers.splice(0).reverse()) dispose();
	}
	register(dispose) {
		this.disposers.push(dispose);
	}
	registerDomEvent(element, ...args) {
		element.addEventListener(...args);
		this.register(() => element.removeEventListener(...args));
	}
	addChild(child) {
		this.children.add(child);
		if (this.loaded) child.load();
		return child;
	}
	removeChild(child) {
		if (this.children.delete(child)) child.unload();
		return child;
	}
}

export class Notice {
	constructor(message) {
		this.message = message;
	}
}

export function getIconIds() {
	return ['lucide-folder', 'lucide-book-open', 'lucide-file-text', 'lucide-library'];
}

export class Plugin extends Component {
	constructor(app) {
		super();
		this.app = app;
	}
	track(registry, id, value) {
		if (registry.has(id)) throw new Error('Duplicate registration ' + id);
		registry.set(id, value);
		this.register(() => registry.delete(id));
		return value;
	}
	registerBasesView(id, registration) {
		if (!this.app.bases) return false;
		this.track(this.app.bases, id, registration);
		return true;
	}
	registerView(type, creator) {
		this.track(this.app.views, type, creator);
	}
	registerExtensions(extensions, type) {
		for (const ext of extensions) this.track(this.app.extensions, ext, type);
	}
	registerMarkdownCodeBlockProcessor(language, processor) {
		return this.track(this.app.processors, language, processor);
	}
	addCommand(command) {
		return this.track(this.app.commands, command.id, command);
	}
	addRibbonIcon(icon, title, callback) {
		const button = document.createElement('button');
		button.title = title;
		button.onclick = callback;
		setIcon(button, icon);
		document.body.append(button);
		this.register(() => button.remove());
		return button;
	}
}

export class MarkdownView {}

export class BasesView extends Component {
	constructor({ app, config }) {
		super();
		this.app = app;
		this.config = config;
	}
}

export class FileView extends Component {
	constructor(leaf) {
		super();
		this.app = leaf.app;
		this.leaf = leaf;
		this.containerEl = leaf.containerEl;
		this.contentEl = document.createElement('section');
		this.containerEl.append(this.contentEl);
	}
	async onLoadFile() {}
	async onRename() {}
	async onUnloadFile() {}
}

export class MarkdownRenderChild extends Component {
	constructor(containerEl) {
		super();
		this.containerEl = containerEl;
	}
}

export class Modal {
	constructor(app) {
		this.app = app;
		this.modalEl = document.createElement('section');
		this.titleEl = document.createElement('h2');
		this.contentEl = document.createElement('div');
		this.modalEl.append(this.titleEl, this.contentEl);
	}
	setTitle(title) {
		this.titleEl.textContent = title;
		return this;
	}
	open() {
		document.body.append(this.modalEl);
		this.onOpen?.();
	}
	close() {
		this.onClose?.();
		this.modalEl.remove();
	}
}

export class SuggestModal extends Modal {
	inputEl = document.createElement('input');
	setPlaceholder(value) {
		this.inputEl.placeholder = value;
	}
	onOpen() {
		this.inputEl.type = 'search';
		const results = document.createElement('div');
		results.className = 'mock-suggestions';
		this.contentEl.append(this.inputEl, results);
		this.inputEl.oninput = () => {
			results.replaceChildren();
			for (const file of this.getSuggestions(this.inputEl.value)) {
				const item = document.createElement('button');
				this.renderSuggestion(file, item);
				item.onclick = (event) => {
					this.close();
					this.onChooseSuggestion(file, event);
				};
				results.append(item);
			}
		};
		this.inputEl.oninput();
	}
}

export function normalizePath(path) {
	return path.replace(/[\\/]+/g, '/').replace(/^\/|\/$/g, '');
}

class Value {
	constructor(value) {
		this.value = value;
	}
	toString() {
		return String(this.value);
	}
	isTruthy() {
		return Boolean(this.value);
	}
}
export class NullValue extends Value {
	static value = new NullValue(null);
}
export class StringValue extends Value {}
export class NumberValue extends Value {}
export class ListValue extends Value {
	get(index) {
		return this.value[index] ?? NullValue.value;
	}
	length() {
		return this.value.length;
	}
}

export class TFile {
	constructor(path) {
		this.path = path;
		this.name = path.split('/').pop();
		this.basename = this.name.replace(/\.[^.]+$/, '');
		this.extension = this.name.split('.').pop();
	}
}

export function setIcon(element, icon) {
	const svg = element.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.dataset.icon = icon;
	element.replaceChildren(svg);
}

export function entry(name, fields = {}) {
	const file = new TFile('Library/' + name + '.md');
	const properties = { 'file.name': name, 'file.path': file.path, ...fields };
	const reads = [];
	return {
		file,
		reads,
		getValue(id) {
			reads.push(id);
			const raw = properties[id];
			if (raw instanceof Error) throw raw;
			if (raw == null || raw instanceof Value) return raw ?? null;
			if (typeof raw === 'number') return new NumberValue(raw);
			if (Array.isArray(raw)) return new ListValue(raw.map((v) => new StringValue(v)));
			return new StringValue(raw);
		},
	};
}
