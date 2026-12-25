// Node 22+ desktop integration test. Run "node tests/desktop.mjs" after building.
// The Electron test runner sees a fresh --user-data-dir and a copy of demo/ only.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { get } from 'node:http';
import { json } from 'node:stream/consumers';
import { access, copyFile, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { testMobile } from './desktop/mobile.mjs';

const project = resolve(import.meta.dirname, '..');
const dv = process.env.VIEWKIT_DATAVIEW;
const exe = process.env.OBSIDIAN_EXE || 'D:\\Program Files\\Obsidian\\Obsidian.exe';
const asar = process.env.OBSIDIAN_ASAR || join(process.env.APPDATA, 'obsidian', 'obsidian-1.14.4.asar');
const version = /^obsidian-(\d+\.\d+\.\d+)\.asar$/.exec(basename(asar))?.[1];
assert(version, 'Point OBSIDIAN_ASAR at a local obsidian-x.y.z.asar');
const [manifest] = await Promise.all([
	readFile(join(project, 'manifest.json'), 'utf8'),
	access(exe),
	access(asar),
]);
const { id } = JSON.parse(manifest);
assert.match(id, /^[\w-]+$/);
const output = join(project, 'node_modules', '.cache', 'viewkit-desktop');
await mkdir(output, { recursive: true });
console.log('Screenshots:', output);

async function setup(temp, theme) {
	const profile = join(temp, 'profile');
	const vaultId = randomBytes(8).toString('hex');
	const vault = join(temp, 'ViewKitTest-' + vaultId);
	const config = join(vault, '.obsidian');
	const plugins = join(config, 'plugins');
	const probe = 'viewkit-desktop-probe';
	const json = (path, value) => writeFile(path, JSON.stringify(value));
	await Promise.all([
		mkdir(profile),
		cp(join(project, 'demo'), vault, { recursive: true, filter: (src) => basename(src) !== '.obsidian' }),
	]);
	// 在临时库中用同一组数据和密度比较两种设置。刻意不选 icon 和 color。
	const selected = await readFile(join(vault, 'Selected Properties.base'), 'utf8');
	const base = selected.slice(0, selected.indexOf('    order:'));
	await Promise.all([
		writeFile(join(vault, 'Fixed fields.base'), base + '    followProperties: false\n'),
		writeFile(
			join(vault, 'Matched fields.base'),
			base + '    followProperties: true\n    order: [title, status, description]\n',
		),
	]);
	await Promise.all([id, probe].map((name) => mkdir(join(plugins, name), { recursive: true })));
	if (dv) {
		await mkdir(join(plugins, 'dataview'));
		await Promise.all(
			['main.js', 'manifest.json', 'styles.css'].map((file) =>
				copyFile(join(dv, file), join(plugins, 'dataview', file)),
			),
		);
	}
	await Promise.all([
		copyFile(asar, join(profile, basename(asar))),
		json(join(profile, 'obsidian.json'), {
			updateDisabled: true,
			vaults: { [vaultId]: { path: vault, ts: Date.now(), open: true } },
		}),
		json(join(config, 'appearance.json'), { theme: theme === 'dark' ? 'obsidian' : 'moonstone' }),
		json(join(config, 'app.json'), { livePreview: true, showInlineTitle: true }),
		json(join(config, 'community-plugins.json'), dv ? ['dataview', id, probe] : [id, probe]),
		...['main.js', 'manifest.json', 'styles.css'].map((file) =>
			copyFile(join(project, file), join(plugins, id, file)),
		),
		json(join(plugins, probe, 'manifest.json'), {
			id: probe,
			name: 'ViewKit test fixture',
			version: '1.0.0',
			minAppVersion: '1.10.0',
			author: 'ViewKit',
			description: 'Disposable test fixture',
			isDesktopOnly: true,
		}),
		copyFile(join(import.meta.dirname, 'desktop', 'probe.cjs'), join(plugins, probe, 'main.js')),
	]);
	return { profile, vaultId };
}

async function waitFor(test, reason, log = '') {
	for (let i = 0; i < 150; i++) {
		const result = await test();
		if (result) return result;
		await delay(100);
	}
	throw new Error(reason + ' ' + log);
}

// The test runner is a Node process. It only queries this temporary app's loopback port.
function localPages(port) {
	return new Promise((resolve, reject) => {
		const req = get({ host: '127.0.0.1', port, path: '/json/list' }, (res) => resolve(json(res)));
		req.setTimeout(2000, () => req.destroy(new Error('Temporary profile did not respond')));
		req.on('error', reject);
	});
}

// Only talk to the renderer of the child just spawned. Never attach to an
// existing browser or use a default debugging port.
async function connect(child, profile) {
	let stderr = '';
	child.stderr.on('data', (data) => {
		stderr = (stderr + data).slice(-4000);
	});
	const target = await waitFor(async () => {
		if (child.exitCode !== null) throw new Error('Test instance exited. ' + stderr);
		const file = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
		const port = Number(
			file.split('\n')[0] || /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(stderr)?.[1],
		);
		if (!port) return;
		const list = await localPages(port).catch(() => []);
		return list.find((t) => t.type === 'page' && t.url.startsWith('app://obsidian.md/'));
	}, 'No isolated Obsidian renderer');
	const socket = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((resolve, reject) => {
		socket.onopen = resolve;
		socket.onerror = reject;
	});
	const pending = new Map();
	const errors = [];
	let serial = 0;
	socket.onmessage = (event) => {
		const { id, result, error, method, params } = JSON.parse(event.data);
		if (method === 'Runtime.exceptionThrown') {
			const detail = params.exceptionDetails;
			errors.push(detail.exception?.description || detail.text);
		}
		if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
			const text = params.args.map((x) => x.description || x.value).join(' ');
			console.error('[renderer]', text);
			if (/viewkit/i.test(text + JSON.stringify(params.stackTrace))) errors.push(text);
		}
		pending.get(id)?.(result, error);
	};
	function send(method, params = {}) {
		const id = ++serial;
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error('Timeout: ' + method)), 16000);
			pending.set(id, (result, error) => {
				pending.delete(id);
				clearTimeout(timer);
				if (error) reject(new Error(error.message));
				else resolve(result);
			});
			socket.send(JSON.stringify({ id, method, params }));
		});
	}
	async function evaluate(expression) {
		const { result, exceptionDetails } = await send('Runtime.evaluate', {
			expression,
			awaitPromise: true,
			returnByValue: true,
		});
		if (exceptionDetails)
			throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
		return result.value;
	}
	return { send, evaluate, errors, socket };
}

async function run(theme, temp) {
	const { profile, vaultId } = await setup(temp, theme);
	const child = spawn(
		exe,
		[
			'--user-data-dir=' + profile,
			'--remote-debugging-port=0',
			'--remote-debugging-address=127.0.0.1',
			'--disable-backgrounding-occluded-windows',
			'--disable-renderer-backgrounding',
		],
		{ cwd: temp, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
	);
	let client;
	try {
		client = await connect(child, profile);
		const { send, evaluate, errors } = client;
		await send('Runtime.enable');
		await send('Emulation.setDeviceMetricsOverride', {
			mobile: false,
			width: 1500,
			height: 1750,
			deviceScaleFactor: 1,
		});
		await waitFor(
			() =>
				evaluate(
					'location.protocol === "app:" && document.readyState === "complete" && !!localStorage',
				).catch(() => false),
			'Obsidian startup failed',
		);
		await delay(600);
		// Seed only this temporary vault's test profile, following obsidian-launcher's setupConfigDir.
		await evaluate(
			'localStorage.setItem("enable-plugin-' +
				vaultId +
				'", "true");' +
				'localStorage.setItem("most-recently-installed-version", "' +
				version +
				'")',
		);
		await send('Page.reload');
		await delay(600);
		await waitFor(
			() => evaluate('!!window.vkDesktopProbe').catch(() => false),
			'Test plugin did not load',
			errors,
		);
		const invoke = (method, ...args) =>
			evaluate('window.vkDesktopProbe.' + method + '(...' + JSON.stringify(args) + ')');
		async function capture(name, selector) {
			const clip = selector ? await invoke('clip', selector) : undefined;
			const png = await send('Page.captureScreenshot', { clip, format: 'png' });
			await writeFile(join(output, theme + '-' + name + '.png'), Buffer.from(png.data, 'base64'));
		}
		if (process.argv.includes('--mobile')) {
			await testMobile({ send, evaluate, invoke, capture, theme });
			assert.deepEqual(errors, []);
			return;
		}
		for (const mode of ['preview', 'source']) {
			await invoke('open', 'Flow and List.md', mode, '.vk-flow');
			await invoke('checkFlow');
			await capture('flow-' + mode, mode === 'preview' ? '.markdown-preview-sizer' : '.cm-content');
			if (mode === 'preview') {
				await invoke('openFlowEditor');
				await capture('flow-editor', '.vk-editor');
				await evaluate('document.querySelector(\'.vk-editor [aria-label="取消"]\').click()');
			}
			await invoke('closeLeaf');
		}
		console.log('Flow and list: Reading View and Live Preview passed.');
		for (const [file, mode] of [
			['Research Threads.base', null],
			['Research Threads.md', 'source'],
			['Research Threads.md', 'preview'],
			['Research Threads.view', null],
		]) {
			await invoke('open', file, mode, '.vk-thread');
			await invoke('checkThreads');
			if (file.endsWith('.base')) await capture('threads', '.vk-bases');
			if (file.endsWith('.view')) {
				await evaluate('document.querySelector(".vk-thread-stage").click()');
				await capture('stage-editor', '.vk-thread-editor');
				await evaluate('document.querySelector(\'.vk-thread-editor [aria-label="取消"]\').click()');
				await delay(350);
				await invoke('writeThread');
				await invoke('addBranches');
			}
			await invoke('closeLeaf');
		}
		console.log('Research Threads: Bases, Live Preview, Reading View, .view and Markdown writes passed.');
		await invoke('open', 'Library Details.base', null, '.vk-columns');
		for (const layout of ['List', 'Cards', 'Gallery']) {
			console.log(await invoke('detailsLayout', layout));
			await capture('details-' + layout.toLowerCase(), '.vk-bases');
		}
		await invoke('closeLeaf');
		await invoke('open', 'Selected Properties.base', null, '.vk-ordered .vk-item');
		console.log('Selected columns', await invoke('selectedProperties'));
		await capture('selected-properties', '.vk-bases');
		const five = await invoke('listStyle');
		await invoke('narrowList');
		await invoke('closeLeaf');
		const styles = [];
		for (const variant of ['Fixed', 'Matched']) {
			await invoke('open', variant + ' fields.base', null, '.vk-ordered .vk-item');
			styles.push(await invoke('listStyle'));
			await capture(variant.toLowerCase() + '-fields', '.vk-bases');
			await invoke('closeLeaf');
		}
		const [fixed, matched] = styles;
		assert.deepEqual(fixed, matched, 'Selecting the same fields must preserve the original style');
		assert.deepEqual(five.firstName, fixed.firstName, 'File name typography must match the title');
		assert.deepEqual(five.title, fixed.title);
		assert.deepEqual(five.icon, fixed.icon);
		assert.deepEqual(five.status, fixed.status);
		assert.equal(five.height, fixed.height);
		console.log('Matched typography, tint, row height', fixed.title, fixed.icon, fixed.height);
		await invoke('open', 'Focus List.base', null, '.vk-ordered .vk-item');
		console.log(await invoke('properties'));
		await capture('list-properties', '.vk-bases');
		await invoke('narrowList');
		const point = await invoke('propertyMenu');
		async function click(point) {
			for (const type of ['mousePressed', 'mouseReleased'])
				await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
			await delay(400);
		}
		await click(point);
		await capture('menu', '.vk-bases');
		await click(await invoke('propertyPoint', 'status'));
		console.log(
			'Status enabled',
			await invoke('verifyColumns', 'note.icon,note.title,note.description,note.status'),
		);
		await click(await invoke('propertyPoint', 'status'));
		await invoke('verifyColumns', 'note.icon,note.title,note.description');
		await click(await invoke('propertyPoint', '年份'));
		console.log(
			'Year enabled',
			await invoke('verifyColumns', 'note.icon,note.title,note.description,note.year'),
		);
		await click(await invoke('propertyPoint', '年份'));
		await invoke('verifyColumns', 'note.icon,note.title,note.description');
		const from = await invoke('propertyPoint', 'description', false);
		const to = await invoke('propertyPoint', 'title', false);
		await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...from });
		await delay(300);
		await send('Input.dispatchMouseEvent', {
			type: 'mousePressed',
			...from,
			button: 'left',
			buttons: 1,
			clickCount: 1,
		});
		await delay(150);
		for (let i = 1; i <= 10; i++) {
			await send('Input.dispatchMouseEvent', {
				type: 'mouseMoved',
				button: 'left',
				buttons: 1,
				x: from.x,
				y: from.y + ((to.y - 7 - from.y) * i) / 10,
			});
			await delay(35);
		}
		await send('Input.dispatchMouseEvent', {
			type: 'mouseReleased',
			button: 'left',
			x: from.x,
			y: to.y - 7,
			clickCount: 1,
		});
		await delay(350);
		console.log('After drag', await invoke('nativeNames'));
		if (
			(await invoke('nativeNames')).indexOf('description') >
			(await invoke('nativeNames')).indexOf('title')
		) {
			await click(await invoke('propertyPoint', 'title'));
			await click(await invoke('propertyPoint', 'title'));
		}
		console.log('After reorder', await invoke('verifyColumns', 'note.icon,note.description,note.title'));
		for (const key of ['description', 'title', 'icon']) await click(await invoke('propertyPoint', key));
		const empty = await invoke('checkEmpty');
		console.log('After clearing properties', empty);
		assert.ok(empty.message && !empty.items);
		await click(await invoke('propertyPoint', 'title'));
		await invoke('verifyColumns', 'note.title');
		await click(await invoke('propertyPoint', '年份'));
		await click(await invoke('propertyPoint', '发表至 2026 年'));
		await invoke('verifyColumns', 'note.title,note.year,formula.age');
		await click(point);
		await capture('formula', '.vk-bases');
		await invoke('closeLeaf');
		if (process.env.VIEWKIT_PROPERTIES_ONLY) return;
		for (const mode of ['preview', 'source']) {
			const state = await invoke('open', 'Research Library.md', mode, '.viewkit .vk-item');
			console.log(state);
			assert.equal(state.apiVersion, version);
			assert.equal(state.theme, theme);
			await capture('library-' + mode, '.viewkit');
			console.log(await invoke('library'));
			await invoke('closeLeaf');
			await invoke('open', 'Research Workspace.md', mode, '.viewkit .vk-item');
			await invoke('checkComponents', ['metrics', 'navigation', 'timeline', 'heatmap']);
			await capture(
				'workspace-' + mode,
				mode === 'preview' ? '.markdown-preview-sizer' : '.cm-content',
			);
			await invoke('closeLeaf');
			await invoke('open', 'Information Theory.md', mode, '.viewkit .vk-links');
			await invoke('checkComponents', ['links', 'framework', 'tabs']);
			await capture('map-' + mode, mode === 'preview' ? '.markdown-preview-sizer' : '.cm-content');
			await invoke('closeLeaf');
			await invoke('open', 'Citation Key.md', mode, '.viewkit .vk-framework');
			await invoke('checkComponents', ['framework']);
			await capture('citation-' + mode, '.viewkit.vk-embed');
			await invoke('closeLeaf');
			await invoke('open', 'Inline Components.md', mode, '.vk-embed .vk-navigation');
			console.log(await invoke('inline', !!dv, mode));
			if (mode === 'source') {
				await send('Emulation.setDeviceMetricsOverride', {
					mobile: false,
					width: 1366,
					height: 800,
					deviceScaleFactor: 1,
				});
				await invoke('openPicker');
				await capture('icon-picker', '.vk-editor');
				await invoke('openRibbon', !!dv);
				await capture('inline-editor', '.vk-editor');
				await invoke('insertBlock');
				await send('Emulation.setDeviceMetricsOverride', {
					mobile: false,
					width: 1500,
					height: 1750,
					deviceScaleFactor: 1,
				});
			}
			await invoke('closeLeaf');
			await invoke(
				'open',
				'Dataview Examples.md',
				mode,
				dv ? '.viewkit .vk-list' : '.viewkit .vk-error',
			);
			console.log(await invoke('dataview', !!dv));
			await capture(
				(dv ? 'dataview-' : 'disabled-') + mode,
				mode === 'preview' ? '.markdown-preview-sizer' : '.cm-content',
			);
			await invoke('closeLeaf');
		}
		await invoke('open', 'Views/Citation Key.view', null, '.vk-file .vk-framework');
		await invoke('editComponent');
		await capture('editor', '.vk-editor');
		await invoke('saveComponent');
		await invoke('closeLeaf');
		await invoke('open', 'Research Library.base', null, '.viewkit .vk-item');
		await invoke('narrow');
		await capture('narrow', '.viewkit.vk-bases');
		console.log('Standalone Base:', await invoke('library'));
		await invoke('closeLeaf');
		assert.deepEqual(errors, []);
	} catch (error) {
		if (client) {
			const shot = await client.send('Page.captureScreenshot').catch(() => null);
			if (shot) await writeFile(join(output, theme + '-failure.png'), Buffer.from(shot.data, 'base64'));
			console.error(client.errors);
		}
		throw error;
	} finally {
		client?.socket.close();
		if (child.exitCode === null && child.signalCode === null) {
			const stopped = new Promise((resolve) => child.once('exit', resolve));
			child.kill();
			await Promise.race([stopped, delay(3000, null, { ref: false })]);
		}
	}
}

const base = await realpath(tmpdir());
for (const theme of ['light', 'dark']) {
	const temp = await mkdtemp(join(base, 'viewkit-test-'));
	try {
		await run(theme, temp);
	} finally {
		const path = await realpath(temp);
		assert.equal(dirname(path), base);
		assert.match(basename(path), /^viewkit-test-[a-z0-9]+$/i);
		await rm(path, { recursive: true, maxRetries: 8, retryDelay: 200 });
	}
}
