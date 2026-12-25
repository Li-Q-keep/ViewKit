import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

// 仅在独立测试库使用 Obsidian 官方移动仿真。触控事件从 Chromium 输入层进入，
// 因而能检测被原生浮动工具栏遮住、触摸无反应等仅检查 DOM 无法发现的问题。
export async function testMobile({ send, evaluate, invoke, capture }) {
	const read = (selector, expression) =>
		evaluate(`(() => {
		const node = document.querySelector(${JSON.stringify(selector)});
		if (!node) throw new Error('Missing ' + ${JSON.stringify(selector)});
		return ${expression};
	})()`);
	async function size(width, height) {
		await send('Emulation.setDeviceMetricsOverride', {
			mobile: true,
			width,
			height,
			deviceScaleFactor: 1,
			screenWidth: width,
			screenHeight: height,
		});
		await delay(350);
		assert.equal(await evaluate('innerWidth'), width);
	}
	async function tap(selector) {
		await read(selector, 'node.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
		await delay(180);
		const point = await read(
			selector,
			`(() => {
			const rect = node.getBoundingClientRect();
			const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
			const hit = document.elementFromPoint(x, y);
			if (!node.contains(hit)) throw new Error('Blocked: ' + node.className + ' by ' + hit?.className + ' @' + x + ',' + y);
			return { x, y };
		})()`,
		);
		await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
		await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await delay(400);
	}
	async function swipe(selector) {
		const box = await read(selector, 'node.getBoundingClientRect().toJSON()');
		const y = box.y + 27;
		for (let i = 0; i <= 10; i++) {
			const x = box.left + box.width * (0.86 - 0.07 * i);
			await send('Input.dispatchTouchEvent', {
				type: i ? 'touchMove' : 'touchStart',
				touchPoints: [{ x, y }],
			});
			await delay(36);
		}
		await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await delay(550);
		assert.ok((await read(selector, 'node.scrollLeft')) > 40, 'No horizontal touch scrolling');
		await invoke('alignedMobileList');
	}

	async function checkBottom() {
		await read('.vk-bases', 'node.scrollTo({top:node.scrollHeight,behavior:"instant"})');
		await delay(200);
		for (const selector of ['.vk-pages [aria-label="Next page"]', '.vk-range']) {
			const result = await read(
				selector,
				`(() => {
				const rect = node.getBoundingClientRect();
				const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
				return node.contains(hit) ? 'visible' : [hit?.className, rect.y, innerHeight];
			})()`,
			);
			assert.equal(result, 'visible', 'Floating navigation covered ' + selector + ' ' + result);
		}
		await read('.vk-bases', 'node.scrollTo({top:0,behavior:"instant"})');
	}

	await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
	await size(390, 844);
	await evaluate('window.vkDesktopProbe.app.emulateMobile(true)');
	await delay(1000);
	assert.ok(await evaluate('window.vkDesktopProbe.app.isMobile && matchMedia("(pointer:coarse)").matches'));
	await invoke('open', 'Flow and List.md', 'preview', '.vk-flow');
	await invoke('checkFlow', true);
	await size(390, 1350);
	await read('.markdown-preview-view', 'node.scrollTo({top:0,behavior:"instant"})');
	await delay(250);
	await capture('phone-flow');
	await size(390, 844);
	await invoke('openFlowEditor');
	await size(320, 640);
	assert.ok(
		await read('.vk-editor .vk-form', 'node.scrollWidth <= node.clientWidth+1'),
		'Flow form overflow',
	);
	await tap('.vk-editor .vk-compare');
	await tap('.vk-editor [aria-label="取消"]');
	await size(390, 844);
	await invoke('closeLeaf');
	await invoke('open', 'Research Threads.view', null, '.vk-thread');
	await invoke('checkThreads');
	assert.ok(
		await read('.vk-thread-grid', 'node.scrollWidth <= node.clientWidth+2'),
		'Research cards overflow',
	);
	await size(390, 1000);
	await capture('phone-threads');
	await size(390, 844);
	await tap('.vk-thread-stage');
	await tap('.vk-thread-editor input[name="project-stage"]');
	await send('Input.insertText', { text: '，缺一个对照' });
	assert.ok(
		await read('.vk-thread-editor input[name="project-stage"]', 'node.value.includes("缺一个对照")'),
	);
	await tap('.vk-thread-editor [aria-label="取消"]');
	await tap('.vk-thread-new');
	await tap('.vk-thread-editor [aria-label="取消"]');
	await invoke('closeLeaf');
	await invoke('open', 'Library Details.base', null, '.vk-columns');
	console.log('Phone', await invoke('detailsLayout', 'List'));
	await capture('phone-list');
	await checkBottom();
	await swipe('.vk-list');
	await capture('phone-swipe');
	await tap('.vk-pages [aria-label="Next page"]');
	assert.equal(await read('.vk-pages [aria-current]', 'node.textContent'), '2');
	await tap('.vk-tabs [data-category="Papers"]');
	assert.equal(await read('.vk-count', 'node.textContent'), '3 items');
	await tap('.vk-tabs [data-category=""]');
	await tap('.vk-search');
	await send('Input.insertText', { text: '通用信源编码' });
	assert.equal(await read('.vk-count', 'node.textContent'), '1 item');
	await read('.vk-search', 'node.select()');
	await send('Input.insertText', { text: '' });
	await tap('.vk-group [aria-label="Cards"]');
	assert.equal(await read('.vk-cards', 'node.querySelectorAll(".vk-item").length'), 4);
	await capture('phone-cards');
	await tap('.vk-meta [data-property="note.year"] .vk-property-value');
	assert.ok(
		await evaluate('document.body.innerText.includes("year · 2016")'),
		'Missing metadata hint on tap',
	);
	for (const [w, h] of [
		[320, 640],
		[844, 390],
		[820, 1180],
	]) {
		await size(w, h);
		for (const layout of ['List', 'Cards', 'Gallery'])
			console.log(w, await invoke('detailsLayout', layout));
		if (w === 320) await checkBottom();
		if (w === 820) await capture('tablet-gallery');
	}
	await invoke('closeLeaf');
	await size(390, 844);
	await invoke('open', 'Views/Citation Key.view', null, '.vk-file .vk-framework');
	await tap('.vk-file .vk-util [aria-label="编辑组件"]');
	await delay(350);
	await capture('phone-editor');
	await tap('.vk-editor .vk-pick-icon');
	await capture('phone-icons');
	await tap('.vk-icon-choice');
	await tap('.vk-editor .vk-pick-color');
	await tap('.vk-swatch[data-color=green]');
	for (const [w, h] of [
		[320, 640],
		[844, 390],
		[390, 440],
		[390, 844],
	]) {
		await size(w, h);
		const overflow = await evaluate(
			`[...document.querySelectorAll('.vk-editor, .vk-editor-content, .vk-editor-split, .vk-form, .vk-editor-aside, .vk-editor-footer')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.scrollWidth,el.clientWidth])`,
		);
		assert.deepEqual(overflow, [], 'Editor overflow at ' + w + 'x' + h + ' ' + JSON.stringify(overflow));
	}
	await size(390, 440);
	await tap('.vk-editor .vk-save');
	// 部分移动主题在关闭动画结束后才卸载模态框。等待实际移除，并验证写入内容。
	for (let i = 0; i < 20 && (await evaluate('!!document.querySelector(".vk-editor")')); i++)
		await delay(100);
	assert.equal(await evaluate('!!document.querySelector(".vk-editor")'), false);
	assert.ok(
		await read(
			'.vk-file .vk-framework .vk-icon',
			'node.style.getPropertyValue("--vk-ink").includes("green")',
		),
		'Saved icon color not applied',
	);
	await size(390, 844);
	await invoke('closeLeaf');
	for (const mode of ['preview', 'source']) {
		await invoke('open', 'Inline Components.md', mode, '.vk-embed .vk-navigation');
		console.log('Phone', mode, await invoke('inline', !!process.env.VIEWKIT_DATAVIEW, mode));
		await invoke('closeLeaf');
	}
	await invoke('open', 'Research Workspace.md', 'preview', '.vk-heatmap');
	await invoke('checkComponents', ['metrics', 'navigation', 'timeline', 'heatmap']);
	await capture('phone-workspace');
	await invoke('closeLeaf');
	await invoke('open', 'Information Theory.md', 'preview', '.vk-framework');
	await invoke('checkComponents', ['links', 'framework', 'tabs']);
	await invoke('closeLeaf');
}
