import type { ViewSpec } from './view-config';

export const templates: { label: string; spec: ViewSpec }[] = [
	{
		label: '导航网格',
		spec: {
			version: 1,
			type: 'navigation',
			heading: '常用入口',
			icon: 'layout-grid',
			columns: 2,
			items: [
				{ title: '研究资料库', icon: 'library', color: 'blue', link: 'Research Library' },
				{ title: '信息论', icon: 'network', color: 'green', link: 'Information Theory' },
			],
		},
	},
	{
		label: '链接面板',
		spec: {
			version: 1,
			type: 'links',
			heading: '延伸阅读',
			icon: 'link',
			columns: 1,
			items: [
				{ title: '工作笔记', icon: 'notebook', link: 'Research Workspace' },
				{ title: 'Obsidian 帮助', icon: 'external-link', link: 'https://help.obsidian.md/' },
			],
		},
	},
	{
		label: '层级框架',
		spec: {
			version: 1,
			type: 'framework',
			heading: '研究框架',
			icon: 'git-fork',
			items: [
				{ title: '基础概念', children: [{ title: '熵' }, { title: '互信息' }] },
				{ title: '研究方向', children: [{ title: '通用信源编码' }] },
			],
		},
	},
	{
		label: '指标',
		spec: {
			version: 1,
			type: 'metrics',
			heading: '研究概览',
			icon: 'chart-column',
			columns: 3,
			items: [
				{ title: '笔记', value: 24, icon: 'files', color: 'blue' },
				{ title: '项目', value: 3, icon: 'folder', color: 'orange' },
				{ title: '文献', value: 16, icon: 'book-open', color: 'purple' },
			],
		},
	},
	{
		label: '时间线',
		spec: {
			version: 1,
			type: 'timeline',
			heading: '阅读记录',
			icon: 'calendar-days',
			items: [
				{ title: '整理文献', date: '2026-01-08', icon: 'library' },
				{ title: '讨论提纲', date: '2026-01-15', icon: 'message-circle' },
			],
		},
	},
	{
		label: '资料集合',
		spec: {
			version: 1,
			type: 'collection',
			heading: '研究资料库',
			icon: 'library',
			preset: 'library',
			query:
				'TABLE WITHOUT ID file.link AS link, title, description, category, status, cover, icon, color, pdf, slides\n' +
				'FROM "Library"\nSORT rank ASC\nLIMIT 250',
			actions: 'PDF=pdf, Slides=slides',
			items: [],
		},
	},
	{
		label: '科研线程',
		spec: {
			version: 1,
			type: 'collection',
			preset: 'research',
			heading: 'Research Threads',
			icon: 'git-branch',
			folder: '/',
			projectType: 'project',
			layout: 'cards',
			columns: 1,
			pageSize: 6,
			items: [],
		},
	},
	{
		label: '热力图',
		spec: {
			version: 1,
			type: 'heatmap',
			heading: '阅读频次',
			icon: 'calendar-days',
			weeks: 12,
			end: '2026-03-29',
			items: [
				{ title: '文献检索', date: '2026-03-02', value: 2 },
				{ title: '集中阅读', date: '2026-03-08', value: 5 },
				{ title: '研讨会', date: '2026-03-18', value: 1 },
				{ title: '论文精读', date: '2026-03-25', value: 3 },
			],
		},
	},
];
