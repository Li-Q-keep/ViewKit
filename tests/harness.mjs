import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate as settle } from 'node:timers/promises';
import { buildSync } from 'esbuild';
import { JSDOM, VirtualConsole } from 'jsdom';

// Compile once per test process, without touching the installed main.js.
function bundle() {
	const dir = mkdtempSync(join(tmpdir(), 'viewkit-test-'));
	const outfile = join(dir, 'plugin.cjs');
	try {
		buildSync({
			stdin: {
				contents: `
					export {default} from "../src/main";
					export * from "obsidian";
					export * from "../src/threads/model";
					export * from "../src/threads/journal";
					export * from "../src/threads/editing";
					export * from "../src/threads/collection";
					export {collectionOptions} from "../src/config";
					export {fromBase} from "../src/base-adapter";
					export {selectPage} from "../src/controls";
					export {parseView, reference} from "../src/view-config";
					export {templates} from "../src/templates";
				`,
				resolveDir: import.meta.dirname,
			},
			alias: { obsidian: join(import.meta.dirname, 'obsidian.mjs') },
			bundle: true,
			platform: 'node',
			format: 'cjs',
			outfile,
		});
		return createRequire(import.meta.url)(outfile);
	} finally {
		rmSync(outfile, { force: true });
		rmdirSync(dir);
	}
}

export const obsidian = bundle();
export const { entry, TFile, NullValue } = obsidian;

export async function setup(t, { bases = true, theme = 'light' } = {}) {
	const errors = [];
	const virtualConsole = new VirtualConsole();
	virtualConsole.on('jsdomError', (error) => errors.push(error));
	const { window } = new JSDOM('<!doctype html><main></main>', { virtualConsole });
	const { document, HTMLElement, Event, MouseEvent, AbortController } = window;
	HTMLElement.prototype.setCssProps = function (props) {
		for (const [key, value] of Object.entries(props)) this.style.setProperty(key, value);
	};
	document.body.className = 'theme-' + theme;
	const globals = { window, document, HTMLElement, Event, MouseEvent, AbortController };
	const previous = Object.getOwnPropertyDescriptors(globalThis);
	Object.assign(globalThis, globals);
	const opened = [],
		resources = [];
	const files = new Map();
	const folders = new Set();
	const app = {
		bases: bases ? new Map() : null,
		views: new Map(),
		extensions: new Map(),
		processors: new Map(),
		commands: new Map(),
		workspace: {
			getActiveViewOfType: () => null,
			openLinkText: async (...args) => {
				opened.push(args);
			},
			getLeaf: (type) => ({
				openFile: async (file) => {
					opened.push([file.path, type]);
				},
			}),
		},
		metadataCache: { getFileCache: () => null, getFirstLinkpathDest: (path) => new TFile(path) },
		vault: {
			getRoot: () => new obsidian.TFolder(),
			listings: 0,
			getFiles() {
				this.listings++;
				return Array.from(files.keys(), (path) => new TFile(path));
			},
			getFileByPath: (path) => (files.has(path) ? new TFile(path) : null),
			getFolderByPath: (path) => (folders.has(path) ? { path } : null),
			getAbstractFileByPath(path) {
				return this.getFileByPath(path) ?? this.getFolderByPath(path);
			},
			async createFolder(path) {
				folders.add(path);
			},
			async create(path, text) {
				if (this.getAbstractFileByPath(path)) throw new Error('File exists');
				files.set(path, text);
				return this.getFileByPath(path);
			},
			async process(file, transform) {
				const result = transform(await this.read(file));
				files.set(file.path, result);
				return result;
			},
			async read(file) {
				if (!files.has(file.path)) throw new Error('Missing fixture ' + file.path);
				return files.get(file.path);
			},
			getResourcePath(file) {
				resources.push(file.path);
				return 'app://vault/' + file.path;
			},
		},
	};
	const plugin = new obsidian.default(app);
	t.after(() => {
		plugin.unload();
		window.close();
		for (const key of Object.keys(globals)) {
			if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
			else delete globalThis[key];
		}
		assert.deepEqual(errors, [], 'Unexpected browser errors');
	});
	await plugin.load();
	return { app, plugin, files, opened, resources, window, host: document.querySelector('main') };
}

// Let the registered processor create and own its real MarkdownRenderChild.
export function embed({ app, host }, source, sourcePath = 'Home.md', lineStart) {
	const processor = app.processors.get('viewkit');
	assert.ok(processor);
	const owner = new obsidian.Component();
	owner.load();
	const rendered = processor(source, host, {
		sourcePath,
		getSectionInfo: () => (lineStart == null ? null : { lineStart }),
		addChild: (child) => owner.addChild(child),
	});
	return {
		owner,
		ready: Promise.resolve(rendered).then(() => settle()),
		close: () => owner.unload(),
	};
}

export function fileView({ app, host }) {
	const type = app.extensions.get('view');
	assert.equal(type, 'viewkit-file');
	const view = app.views.get(type)({ app, containerEl: host });
	assert.equal(view.getViewType(), type);
	view.load();
	return {
		view,
		async open(path) {
			if (view.file) await view.onUnloadFile(view.file);
			view.file = app.vault.getFileByPath(path);
			assert.ok(view.file);
			await view.onLoadFile(view.file);
			await settle();
		},
		async close() {
			if (view.file) await view.onUnloadFile(view.file);
			view.file = null;
			view.unload();
		},
	};
}

export function mount(host, app, rows, settings = {}) {
	const registration = app.bases.get('viewkit-collection');
	assert.ok(registration, 'Collection registered with Bases');
	const config = {
		name: 'Research',
		get: (key) => (key === 'order' ? undefined : settings[key]),
		getAsPropertyId: (key) => settings[key] ?? null,
		getOrder: () => settings.order ?? [],
		getDisplayName: (id) => settings.labels?.[id] ?? id.replace(/^note\./, ''),
	};
	const view = registration.factory({ app, config }, host);
	view.load();
	function update(entries) {
		view.data = { data: entries, groupedData: [{ entries, hasKey: () => false }] };
		view.onDataUpdated();
	}
	update(rows);
	return { view, config, update, options: registration.options(config) };
}

export function find(host, selector) {
	const element = host.querySelector(selector);
	assert.ok(element, 'Expected ' + selector + ' in rendered view');
	return element;
}

export function change(element, value, event = 'change') {
	element.value = value;
	assert.equal(element.value, value);
	element.dispatchEvent(new Event(event, { bubbles: true }));
}

export function items(host) {
	return [...host.querySelectorAll('.vk-item')];
}
