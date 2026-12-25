// 同一个检查用于本机及 GitHub Actions。只读构建产物，不加载或执行插件。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const json = async (path) => JSON.parse(await read(path));
const [manifest, pkg, lock, versions, bundle, css] = await Promise.all([
	json('manifest.json'),
	json('package.json'),
	json('package-lock.json'),
	json('versions.json'),
	read('main.js'),
	read('styles.css'),
]);
const { id, version, minAppVersion } = manifest;
assert.equal(id, 'viewkit');
assert.match(version, /^\d+\.\d+\.\d+$/);
for (const value of [pkg.version, lock.version, lock.packages[''].version]) {
	assert.equal(value, version, 'package.json, lockfile and manifest versions must match');
}
assert.equal(versions[version], minAppVersion, 'Check versions.json');
if (process.env.GITHUB_REF_TYPE === 'tag') {
	assert.equal(process.env.GITHUB_REF_NAME, version, 'Tag must equal manifest.version without a v prefix');
}
new Script(bundle, { filename: 'main.js' });
assert.match(bundle, /viewkit-collection/);
assert.match(bundle, /vk-thread-grid/);
assert.deepEqual(
	[...new Set([...bundle.matchAll(/\brequire\(["']([^"']+)["']\)/g)].map((match) => match[1]))],
	['obsidian'],
	'Check for desktop-only or unbundled dependencies',
);
assert.match(css, /\.vk-thread-grid/);
assert.match(bundle, /vk-flow-block/);
assert.match(css, /\.vk-flow-block/);
assert.doesNotMatch(bundle, /sourceMappingURL=|vkDesktopProbe/);
assert.match(css, /\.viewkit\s*\{/);
console.log(id, version, 'Release files verified. Declared minimum Obsidian version', minAppVersion);
