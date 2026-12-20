import assert from 'node:assert/strict';
import test from 'node:test';
import { change, find, setup } from './harness.mjs';

async function openEditor(t) {
	const { app } = await setup(t);
	app.commands.get('create-view').callback();
	const editor = find(document, '.vk-editor');
	find(editor, '.vk-template[data-type="navigation"]').click();
	return editor;
}

test('the icon picker filters Chinese and English names and applies keyboard selections', async (t) => {
	const editor = await openEditor(t);
	const input = find(editor, 'input[name="icon"]');
	const trigger = find(editor, '.vk-pick-icon');
	assert.equal(editor.querySelector('.vk-icon-grid'), null);
	trigger.click();
	const search = find(editor, '.vk-icon-search');
	assert.equal(document.activeElement, search);
	assert.ok(editor.querySelectorAll('.vk-icon-choice').length <= 12);
	change(search, '书籍', 'input');
	assert.equal(find(editor, '.vk-icon-choice').dataset.icon, 'book-open');
	change(search, 'lucide-BOOK open', 'input');
	search.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	assert.equal(input.value, 'book-open');
	assert.equal(trigger.getAttribute('aria-expanded'), 'false');
	assert.equal(document.activeElement, trigger);
	find(editor, '.vk-preview .vk-header svg[data-icon="book-open"]');
	trigger.click();
	const reopened = find(editor, '.vk-icon-search');
	change(reopened, 'nothing-to-match', 'input');
	assert.equal(editor.querySelectorAll('.vk-icon-choice').length, 0);
	reopened.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
	assert.equal(input.value, 'book-open');
	assert.equal(editor.querySelector('.vk-picker-panel'), null);
});

test('color buttons, the system picker, reset and manual entry share the preview path', async (t) => {
	const editor = await openEditor(t);
	const item = find(editor, '.vk-entry-form');
	const input = find(item, 'input[name="color"]');
	const trigger = find(item, '.vk-pick-color');
	find(item, '.vk-pick-icon').click();
	trigger.click();
	assert.equal(editor.querySelectorAll('.vk-picker-panel').length, 1);
	assert.equal(item.querySelectorAll('.vk-swatch').length, 8);
	find(item, '.vk-swatch[data-color="purple"]').click();
	assert.equal(input.value, 'purple');
	const ink = () => find(editor, '.vk-preview .vk-entry .vk-icon').style.getPropertyValue('--vk-ink');
	assert.equal(ink(), 'var(--color-purple)');
	change(input, '#abc', 'input');
	assert.equal(ink(), '#abc');
	trigger.click();
	const custom = find(item, 'input.vk-custom-color');
	assert.equal(custom.value, '#aabbcc');
	change(custom, '#123456');
	assert.equal(input.value, '#123456');
	assert.equal(ink(), '#123456');
	trigger.click();
	find(item, '.vk-picker-reset').click();
	assert.equal(input.value, '');
	assert.equal(ink(), 'var(--interactive-accent)');
});
