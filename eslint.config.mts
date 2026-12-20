import obsidianmd from 'eslint-plugin-obsidianmd';
import { globalIgnores, defineConfig } from 'eslint/config';

export default defineConfig(
	// 只排除生成的文件。官方预设对 manifest、包信息和许可证各有独立规则。
	globalIgnores(['node_modules', 'dist', 'main.js']),
	...obsidianmd.configs.recommended,
	{
		files: ['**/*.{ts,mts,cts,tsx}'],
		languageOptions: {
			parserOptions: {
				projectService: { allowDefaultProject: ['eslint.config.mts'] },
				tsconfigRootDir: import.meta.dirname,
			},
		},
	},
);
