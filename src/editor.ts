import { threadControls } from './threads/editor';
import { cloneViewData } from './compat';
import { templateKey } from './view-config';
import { Modal, Notice, type App, type TFile } from 'obsidian';
import { renderStatic } from './components';
import { dataControls, ViewPicker } from './data-editor';
import { queryData, renderDynamic, type QueryData } from './dynamic';
import { templates } from './templates';
import { button, dropdown, el, icon } from './ui';
import { checkQuery, parseView, viewPath, type ViewSpec } from './view-config';
import { ItemEditor } from './item-editor';
import { attachPicker } from './pickers';
import { blockText, type InlineTarget } from './inline';

type Save = (path: string, spec: ViewSpec) => Promise<void>;

interface Request {
	query: string;
	path: string;
	result?: QueryData;
	error?: string;
}

export class ViewEditor extends Modal {
	private readonly threadQuery: { last?: string } = {};
	private creating: boolean;
	protected draft: ViewSpec;
	// 切换模板时独立保留各自的未保存输入，关闭弹窗后统一释放。
	private drafts = new Map<string, ViewSpec>();
	private form!: HTMLElement;
	private sample!: HTMLElement;
	private error!: HTMLElement;
	private submit!: HTMLButtonElement;
	private request?: Request;
	private disposePreview?: () => void;
	private alternateHeatmap?: ViewSpec;
	private importNumber = 0;
	private fileMode: boolean;
	private code!: HTMLTextAreaElement;
	private codePanel!: HTMLDetailsElement;
	private copyButton!: HTMLButtonElement;

	constructor(
		app: App,
		private path: string,
		spec: ViewSpec | null,
		private save: Save | undefined,
		private inline?: InlineTarget,
	) {
		super(app);
		this.creating = !spec;
		this.fileMode = !inline;
		this.draft = cloneViewData(spec ?? templates[0]!.spec);
		this.drafts.set(templateKey(this.draft), this.draft);
	}

	onOpen() {
		this.setTitle(this.creating ? '新建组件' : '编辑组件');
		this.modalEl.classList.add('viewkit', 'vk-editor');
		const root = this.contentEl;
		root.classList.add('vk-editor-content');
		if (this.creating) {
			const picker = el(root, 'div', 'vk-templates');
			for (const { label, spec } of templates) {
				const b = button(picker, label, () => {
					this.importNumber++;
					this.draft = this.drafts.get(templateKey(spec)) ?? cloneViewData(spec);
					this.drafts.set(templateKey(spec), this.draft);
					this.populate();
				});
				b.classList.add('vk-template');
				b.dataset.type = templateKey(spec);
				b.prepend(icon(b, spec.icon ?? 'square', 'blue'));
			}
			button(picker, '从文件复制', () => {
				new ViewPicker(this.app, (file) => {
					void this.reuse(file);
				}).open();
			}).classList.add('vk-reuse');
		}
		const split = el(root, 'div', 'vk-editor-split');
		this.form = el(split, 'div', 'vk-form');
		const aside = el(split, 'div', 'vk-editor-aside');
		el(aside, 'div', 'vk-section-name', '实时预览');
		this.sample = el(aside, 'div', 'viewkit vk-preview');
		this.sample.addEventListener(
			'click',
			(e) => {
				if ((e.target as Element).closest('a')) {
					e.preventDefault();
					e.stopPropagation();
				}
			},
			true,
		);
		this.codePanel = el(aside, 'details', 'vk-block-panel');
		this.codePanel.open = this.creating;
		el(this.codePanel, 'summary', '', 'Markdown 代码块');
		this.code = el(this.codePanel, 'textarea', 'vk-block-code');
		this.code.readOnly = true;
		this.code.spellcheck = false;
		this.code.setAttribute('aria-label', '组件代码块');
		this.code.onfocus = () => this.code.select();
		const footer = el(root, 'div', 'vk-editor-footer');
		this.error = el(footer, 'span', 'vk-error');
		this.error.setAttribute('role', 'alert');
		button(footer, '取消', () => this.close());
		this.copyButton = button(footer, '复制代码块', () => {
			void this.copy();
		});
		this.copyButton.classList.add('vk-copy-block');
		this.submit = button(footer, this.creating ? '创建' : '保存', () => {
			void this.commit();
		});
		this.submit.classList.add('vk-save');
		this.populate();
	}

	/** 用于相对链接和 DQL 的 originFile。纯复制模式可以没有正在编辑的笔记。 */
	private origin() {
		return this.fileMode ? this.path : (this.inline?.sourcePath ?? '');
	}

	private async copy() {
		try {
			const spec = parseView(JSON.stringify(this.draft));
			const clipboard = this.contentEl.ownerDocument.defaultView?.navigator.clipboard;
			const text = blockText(spec);
			try {
				if (!clipboard) throw new Error();
				await clipboard.writeText(text);
			} catch {
				this.codePanel.open = true;
				this.code.focus();
				this.code.select();
				throw new Error('未能写入剪贴板，请手动复制已选中的代码。');
			}
			this.error.textContent = '';
			new Notice('已复制组件代码块，可直接粘贴到笔记中。');
		} catch (error) {
			this.error.textContent = error instanceof Error ? error.message : String(error);
		}
	}

	private async reuse(file: TFile) {
		const number = ++this.importNumber;
		try {
			const raw = await this.app.vault.read(file);
			if (this.importNumber !== number) return;
			this.draft = parseView(raw);
			if (this.draft.type === 'heatmap') this.alternateHeatmap = undefined;
			this.drafts.set(templateKey(this.draft), this.draft);
			if (this.path === file.path || this.path === 'Views/Untitled.view') {
				this.path = file.path.slice(0, -5) + '-copy.view';
			}
			this.populate();
		} catch (e) {
			if (this.importNumber === number)
				this.error.textContent = e instanceof Error ? e.message : String(e);
		}
	}

	protected input(
		parent: HTMLElement,
		name: string,
		label: string,
		value: string | number | undefined,
		update: (next: string) => void,
		hint = '',
	) {
		const wrap = el(parent, 'label', 'vk-field');
		el(wrap, 'span', '', label);
		const input = el(wrap, 'input');
		input.type = 'text';
		input.name = name;
		input.placeholder = hint;
		input.value = String(value ?? '');
		input.oninput = () => {
			update(input.value);
			this.preview();
		};
		if (name === 'icon' || name === 'color') attachPicker(input, name);
		return input;
	}

	private populate() {
		const { draft, form } = this;
		for (const b of this.contentEl.querySelectorAll<HTMLElement>('.vk-template')) {
			b.setAttribute('aria-pressed', String(b.dataset.type === templateKey(draft)));
		}
		form.replaceChildren();
		form.scrollTop = 0;
		if (this.creating) {
			const mode = el(form, 'label', 'vk-field');
			el(mode, 'span', '', '使用方式');
			dropdown(
				mode,
				'使用方式',
				{ inline: '内联代码块 · 保存在笔记中', file: '独立 .view 文件 · 多篇笔记共享' },
				this.fileMode ? 'file' : 'inline',
				(choice) => {
					this.fileMode = choice === 'file';
					this.populate();
				},
			).name = 'destination';
		}
		const submitLabel = this.fileMode
			? this.creating
				? '创建文件'
				: '保存'
			: this.inline?.write
				? this.creating
					? '插入当前笔记'
					: '更新代码块'
				: '';
		this.submit.hidden = !submitLabel;
		this.submit.textContent = submitLabel;
		this.submit.title = submitLabel;
		this.submit.setAttribute('aria-label', submitLabel);
		this.copyButton.classList.toggle('vk-primary-copy', !submitLabel);
		if (!this.fileMode && !this.inline?.write) {
			el(form, 'div', 'vk-inline-hint', '复制下方代码块后粘贴到笔记中。编辑模式下还可直接插入。');
		}
		if (this.fileMode)
			this.input(
				form,
				'path',
				'文件路径',
				this.path,
				(v) => {
					this.path = v;
				},
				'Views/Index.view',
			).readOnly = !this.creating;
		const top = el(form, 'div', 'vk-pair');
		this.input(top, 'heading', '组件标题', draft.heading, (v) => {
			draft.heading = v;
		});
		this.input(
			top,
			'icon',
			'标题图标',
			draft.icon,
			(v) => {
				draft.icon = v;
			},
			'library',
		);
		this.input(form, 'description', '说明', draft.description, (v) => {
			draft.description = v;
		});
		if (templateKey(draft) === 'research') {
			threadControls(form, draft, {
				app: this.app,
				input: this.input.bind(this),
				preview: () => this.preview(),
				run: () => {
					void this.runQuery();
				},
				populate: () => this.populate(),
				query: this.threadQuery,
			});
			this.preview();
			return;
		}
		if (draft.type === 'collection' || draft.type === 'heatmap') {
			dataControls(form, draft, {
				input: this.input.bind(this),
				preview: () => this.preview(),
				run: () => {
					void this.runQuery();
				},
				switchSource: (useQuery) => this.switchSource(useQuery),
			});
			if (draft.type === 'heatmap' && draft.query === undefined) this.dataFields(form);
			this.preview();
			return;
		}
		const settings = el(form, 'div', 'vk-editor-row');
		if (draft.type === 'flow') {
			dropdown(
				settings,
				'图文样式',
				{ flow: '流程式 · 箭头', list: '列表式 · 分割线' },
				draft.variant ?? 'flow',
				(v) => {
					draft.variant = v === 'list' ? 'list' : 'flow';
					this.preview();
				},
			);
		}
		if (['navigation', 'links', 'metrics'].includes(draft.type)) {
			dropdown(
				settings,
				'列数',
				Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, n + ' 列'])),
				String(draft.columns ?? (draft.type === 'metrics' ? 3 : draft.type === 'navigation' ? 2 : 1)),
				(v) => {
					draft.columns = Number(v);
					this.preview();
				},
			);
		}
		dropdown(
			settings,
			'间距',
			{ compact: '紧凑', default: '标准', comfortable: '宽松' },
			draft.density ?? 'default',
			(v) => {
				draft.density = v as ViewSpec['density'];
				this.preview();
			},
		);
		const label = el(settings, 'label', 'vk-toggle');
		const toggle = el(label, 'input');
		toggle.type = 'checkbox';
		toggle.checked = draft.tint ?? draft.type === 'navigation';
		toggle.onchange = () => {
			draft.tint = toggle.checked;
			this.preview();
		};
		el(label, 'span', '', '图标底色');
		this.dataFields(form);
		this.preview();
	}

	private switchSource(useQuery: boolean) {
		const { heading, description, icon, density, weeks } = this.draft;
		const next: ViewSpec = this.alternateHeatmap ?? { version: 1, type: 'heatmap', items: [] };
		if (useQuery)
			next.query ??=
				'TABLE WITHOUT ID file.mtime AS date, 1 AS value, file.link AS link\nFROM "Library"';
		this.alternateHeatmap = this.draft;
		this.draft = { ...next, heading, description, icon, density, weeks };
		this.drafts.set('heatmap', this.draft);
		this.populate();
	}

	private dataFields(form: HTMLElement) {
		new ItemEditor(
			this.app,
			this.draft,
			this.input.bind(this),
			() => this.preview(),
			() => this.origin(),
		).draw(form);
	}

	private async runQuery() {
		// 仅在用户点击预览时调用。等待期间切换了草稿，旧结果不得写回当前预览。
		const request: Request = { query: this.draft.query ?? '', path: this.origin() };
		this.request = request;
		this.preview();
		try {
			request.result = await queryData(
				request.query,
				this.fileMode ? viewPath(request.path) : request.path,
			);
		} catch (e) {
			request.error = (e instanceof Error ? e.message : String(e)) || '查询失败';
		}
		if (this.request === request) this.preview();
	}

	protected preview() {
		this.error.textContent = '';
		this.disposePreview?.();
		this.disposePreview = undefined;
		this.sample.replaceChildren();
		try {
			this.code.value = blockText(this.draft);
			this.drawPreview(this.sample, this.draft, this.origin());
		} catch (e) {
			this.error.textContent = e instanceof Error ? e.message : String(e);
		}
	}

	protected drawPreview(root: HTMLElement, spec: ViewSpec, path: string) {
		if (this.request?.query !== spec.query || this.request?.path !== path) this.request = undefined;
		if (spec.type !== 'heatmap' && spec.type !== 'collection')
			return renderStatic(this.app, root, spec, path);
		if (spec.query !== undefined || (spec.type === 'collection' && templateKey(spec) !== 'research')) {
			const run = this.form.querySelector<HTMLButtonElement>('.vk-run-query');
			if (run) run.disabled = !!this.request && !this.request.result && !this.request.error;
			if (!this.request?.result) {
				if (this.request?.error) el(root, 'div', 'vk-error', this.request.error);
				else
					el(
						root,
						'div',
						'vk-empty',
						this.request ? '正在查询…' : '点击「运行查询预览」查看数据。',
					);
				return;
			}
		}
		// 输入中的周数可能暂时超出范围，预览前也要校验，避免创建过多节点。
		const validated = parseView(JSON.stringify(spec));
		this.disposePreview = renderDynamic(this.app, root, validated, path, this.request?.result, true);
	}

	private async commit() {
		if (this.submit.disabled || this.submit.hidden) return;
		this.submit.disabled = true;
		this.contentEl.inert = true;
		try {
			if (this.draft.query !== undefined) checkQuery(this.draft.query);
			const spec = parseView(JSON.stringify(this.draft));
			if (this.fileMode && this.save) await this.save(this.path.trim(), spec);
			else if (this.inline?.write) await this.inline.write(spec);
			else return;
			this.close();
		} catch (e) {
			this.error.textContent = e instanceof Error ? e.message : String(e);
		} finally {
			this.contentEl.inert = false;
			this.submit.disabled = false;
		}
	}

	onClose() {
		this.importNumber++;
		this.request = undefined;
		this.disposePreview?.();
		this.disposePreview = undefined;
		this.contentEl.replaceChildren();
		this.drafts.clear();
	}
}
