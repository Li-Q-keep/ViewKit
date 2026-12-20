// 生成便携式插件目录和独立演示库。只复制交付清单中的文件，排除开发依赖和测试配置。
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const { id } = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
const output = join(root, 'dist');
const vault = join(output, 'ViewKit Demo');
const config = join(vault, '.obsidian');
const files = ['main.js', 'manifest.json', 'styles.css'];

async function stagePlugin(dir) {
	await mkdir(dir, { recursive: true });
	await Promise.all(files.map((file) => cp(join(root, file), join(dir, file))));
}

// 先创建共享父目录，避免首次打包时 cp 与 mkdir 同时创建演示库。
await mkdir(config, { recursive: true });
await Promise.all([
	stagePlugin(join(output, id)),
	stagePlugin(join(config, 'plugins', id)),
	cp(join(root, 'demo'), vault, { recursive: true, filter: (src) => !src.endsWith('.obsidian') }),
]);
await writeFile(join(config, 'community-plugins.json'), JSON.stringify([id], null, 2) + '\n');
console.log('插件和演示库已生成', output);
