import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const targetVersion = process.env.npm_package_version;
assert.match(targetVersion, /^\d+\.\d+\.\d+$/, 'Use npm version with a stable x.y.z version');

// npm version 已先更新 package.json。先核对两个文档首部，再同步写入版本号。
const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const versions = JSON.parse(readFileSync('versions.json', 'utf8'));
const docs = ['README.md', 'README.en.md'].map((path) => {
	const text = readFileSync(path, 'utf8');
	const header = text.split(/\r?\n/)[2];
	assert.ok(header?.endsWith(' ' + manifest.version), 'Check the version line in ' + path);
	return [path, text.replace(header, header.replace(manifest.version, targetVersion))];
});
manifest.version = targetVersion;
versions[targetVersion] = manifest.minAppVersion;
for (const [path, text] of docs) writeFileSync(path, text);
writeFileSync('manifest.json', JSON.stringify(manifest, null, '\t') + '\n');
writeFileSync('versions.json', JSON.stringify(versions, null, '\t') + '\n');
