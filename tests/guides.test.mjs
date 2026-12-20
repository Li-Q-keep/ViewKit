import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { obsidian } from './harness.mjs';

const project = resolve(import.meta.dirname, '..');
const guides = [
	'README.md',
	'README.en.md',
	...readdirSync(join(project, 'docs'))
		.filter((name) => name.endsWith('.md'))
		.map((name) => join('docs', name)),
];

test('local guide links, screenshots and versioned configuration examples stay in sync', () => {
	const manifest = JSON.parse(readFileSync(join(project, 'manifest.json'), 'utf8'));
	for (const name of guides) {
		const path = join(project, name);
		const text = readFileSync(path, 'utf8');
		for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
			const value = match[1];
			if (/^(?:https?:|#)/.test(value)) continue;
			const file = resolve(dirname(path), decodeURIComponent(value.split('#')[0]));
			assert.ok(existsSync(file), name + ' links to missing ' + file);
			if (file.endsWith('.png'))
				assert.ok(statSync(file).size > 1000, 'Missing screenshot data ' + file);
		}
		for (const match of text.matchAll(/^`{3}(viewkit|json)\r?\n([\s\S]+?)^`{3}/gm)) {
			const body = match[2].trim();
			if (body.startsWith('path:')) {
				const ref = obsidian.reference(body);
				assert.ok(existsSync(join(project, 'demo', ref)), name + ' references ' + ref);
			} else obsidian.parseView(body);
		}
		if (name.startsWith('README')) {
			assert.ok(text.includes(manifest.version));
			assert.ok(text.includes('Follow properties'));
			assert.ok(text.includes('Focus%20List.base'));
		}
	}
});
