import { previewMetric } from './metrics';
import { button, dropdown, el } from './ui';
import { aggregates, type MetricQuery, type ViewItem } from './view-config';

const examples: Record<string, { label: string; metric: MetricQuery }> = {
	library: { label: '资料库条目数', metric: { query: 'LIST FROM "Library"', aggregate: 'count' } },
	projects: {
		label: '科研项目数',
		metric: { query: 'LIST FROM "Library" WHERE category = "Projects"', aggregate: 'count' },
	},
	papers: {
		label: '论文数',
		metric: { query: 'LIST FROM "Library" WHERE category = "Papers"', aggregate: 'count' },
	},
	latest: {
		label: '最近发表年份',
		metric: {
			query: 'TABLE WITHOUT ID year AS value FROM "Library" WHERE category = "Papers" AND year',
			aggregate: 'max',
		},
	},
	today: {
		label: '今天创建的笔记',
		metric: { query: 'LIST WHERE file.cday = date(today)', aggregate: 'count' },
	},
};

const operations = {
	count: '行数',
	first: '首行值',
	sum: '求和',
	average: '平均值',
	min: '最小值',
	max: '最大值',
};

export function metricEditor(parent: HTMLElement, item: ViewItem, path: () => string, preview: () => void) {
	const wrapper = el(parent, 'div', 'vk-metric-editor');
	// 仅在当前弹窗中暂存切换前的输入，不把上一种数据来源的数值写入配置。
	let manual = item.value;
	let query = item.metric ?? { ...examples.library!.metric };

	function draw() {
		wrapper.replaceChildren();
		const source = el(wrapper, 'label', 'vk-field');
		el(source, 'span', '', '数值来源');
		dropdown(
			source,
			'数值来源',
			{ manual: '手动填写', query: 'Dataview 查询' },
			item.metric ? 'query' : 'manual',
			(mode) => {
				if (mode === 'manual') {
					delete item.metric;
					item.value = manual;
				} else {
					delete item.value;
					item.metric = query;
				}
				draw();
				preview();
			},
		).name = 'metricSource';

		if (!item.metric) {
			const wrap = el(wrapper, 'label', 'vk-field');
			el(wrap, 'span', '', '数值');
			const value = el(wrap, 'input');
			value.type = 'text';
			value.name = 'value';
			value.value = String(manual ?? '');
			value.oninput = () => {
				manual = value.value;
				item.value = manual;
				preview();
			};
			return;
		}

		el(wrapper, 'div', 'vk-hint', '需安装并启用 Dataview，仅支持 TABLE 或 LIST。');
		const options = Object.fromEntries(Object.entries(examples).map(([k, v]) => [k, v.label]));
		dropdown(wrapper, '选择查询示例', { '': '选择查询示例…', ...options }, '', (key) => {
			if (!key) return;
			query = { ...examples[key]!.metric };
			item.metric = query;
			draw();
			preview();
		}).name = 'metricExample';
		const text = el(wrapper, 'textarea', 'vk-query');
		text.name = 'metricQuery';
		text.setAttribute('aria-label', '指标查询');
		text.rows = 3;
		text.value = query.query;
		text.spellcheck = false;
		text.oninput = () => {
			query.query = text.value;
			result.textContent = '';
			preview();
		};
		const pair = el(wrapper, 'div', 'vk-pair');
		const agg = el(pair, 'label', 'vk-field');
		el(agg, 'span', '', '统计方式');
		dropdown(agg, '统计方式', operations, query.aggregate ?? 'count', (value) => {
			query.aggregate = aggregates.find((op) => op === value);
			draw();
			preview();
		}).name = 'metricAggregate';
		if (query.aggregate && query.aggregate !== 'count') {
			const wrap = el(pair, 'label', 'vk-field');
			el(wrap, 'span', '', '结果列名');
			const field = el(wrap, 'input');
			field.type = 'text';
			field.name = 'metricField';
			field.placeholder = '默认 value';
			field.value = query.field ?? '';
			field.oninput = () => {
				if (field.value.trim()) query.field = field.value.trim();
				else delete query.field;
				result.textContent = '';
				preview();
			};
		}
		const line = el(wrapper, 'div', 'vk-editor-row');
		const run = button(line, '测试指标', () => {
			void test();
		});
		run.classList.add('vk-test-metric');
		const result = el(line, 'output', 'vk-hint');
		result.setAttribute('aria-live', 'polite');
		async function test() {
			run.disabled = true;
			result.textContent = '正在查询…';
			const origin = path();
			const signature = JSON.stringify(item.metric);
			const answer = await previewMetric(item, origin);
			if (!run.isConnected) return;
			run.disabled = false;
			if (path() !== origin || JSON.stringify(item.metric) !== signature) {
				result.textContent = '';
				return;
			}
			result.textContent = answer.error || String(answer.value ?? '—');
			preview();
		}
	}
	draw();
}
