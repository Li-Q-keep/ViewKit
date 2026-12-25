# ViewKit 开发与维护

插件沿用 [Obsidian 官方样例](https://github.com/obsidianmd/obsidian-sample-plugin) 的 TypeScript 与 esbuild 结构。入口为 `src/main.ts`。根目录的 `main.js` 由构建生成，保留了函数名、中文文本和源模块标记。请在 `src` 中修改逻辑，避免下次构建覆盖手工修改。

## 本地开发

在插件目录使用 Node 22.18 和 npm。PowerShell 禁止执行 npm.ps1 时，可使用 npm.cmd。

| 命令 | 用途 |
| --- | --- |
| `npm ci` | 按锁文件安装开发依赖 |
| `npm run dev` | 监听源码变更并生成带内联 source map 的开发版 |
| `npm run format` | 统一 TypeScript、脚本、测试与 CSS 格式 |
| `npm run lint` | 在项目根运行官方 Obsidian 推荐规则，含 manifest、package、LICENSE，警告也视为失败 |
| `npm run check` | 发布前运行 ESLint、单元测试、类型检查、生产构建和发布文件检查，详见[发布指南](Release.md) |
| `npm test` | 运行 Node 测试，使用 jsdom 和公开 API 测试替身 |
| `npm run build` | 严格类型检查后构建可加载的 CommonJS 文件 |
| `npm run test:desktop` | 对当前已构建的文件做隔离桌面测试 |
| `npm run test:mobile` | 在同一隔离环境启用 Obsidian 移动仿真，检查手机、平板、触摸与窄屏布局 |
| `npm run package` | 生产构建并生成 dist/viewkit 和 dist/ViewKit Demo 两个目录 |

如果系统 npm 缓存无写入权限，可在 PowerShell 运行 `npm.cmd ci --cache "$env:TEMP\viewkit-npm-cache"`。结束开发监听后再做发布构建。打包命令复制演示源文件，重复运行会更新同名文件，发布前请使用干净的 dist 目录。实际使用时请将演示库复制到独立位置，勿在 dist 中长期记录笔记。

## 目录体积

本机优化前的目录逻辑大小为 180,358,314 字节，其中 node_modules 为 136,363,857 字节，项目内 .npm-cache 为 41,700,064 字节。两者约占 98.7%。前者是编译、格式化、静态检查和 jsdom 测试依赖，后者是下载缓存。它们均可重建。项目没有运行时 npm 依赖。

使用时只需 main.js、manifest.json、styles.css。当前目录保留源码、文档、测试与演示源文件，清理了开发依赖、临时缓存和重复打包目录。今后建议复制源码到 Vault 外开发，再将三个产物放回插件目录，避免开发工具进入同步范围。

## 如何定位代码

| 任务或故障 | 首先查看 | 检查要点 |
| --- | --- | --- |
| 插件未注册 | [main.ts](../src/main.ts)、[bases.ts](../src/bases.ts)、[hosts.ts](../src/hosts.ts) | 核心 Bases 是否已开启、清单版本、插件目录与扩展名 |
| 内联块插入或编辑失败 | [inline.ts](../src/inline.ts)、[内联测试](../tests/inline.test.mjs) | 检查活动笔记、围栏起始行和原始内容。重复块无法确定位置时应中止写入 |
| 动态指标数值错误 | [metrics.ts](../src/metrics.ts)、[metric-editor.ts](../src/metric-editor.ts) | 检查 DQL 返回列名、统计操作和路径。查询结果只在当前组件实例内复用 |
| 图标搜索或颜色不符 | [pickers.ts](../src/pickers.ts)、[ui.ts](../src/ui.ts) | 搜索目录按需读取，选中后派发输入事件更新草稿，颜色遵循主题变量 |
| 某列显示为空 | [fields.ts](../src/fields.ts)、[base-adapter.ts](../src/base-adapter.ts)、[records.ts](../src/records.ts) | 核对 note / file / formula 前缀，查看标准名与原始列的映射 |
| 属性菜单与实际显示不一致 | [properties.ts](../src/properties.ts)、[collection-item.ts](../src/collection-item.ts)、[回归测试](../tests/properties.test.mjs) | 从 getOrder() 检查所选 ID，核对字段映射、附加列显示名及空选项。List 的文字列和卡片的固定区分别渲染 |
| 原生视图选项不生效 | [config.ts](../src/config.ts) | 保留显式 false，选项键不能覆盖原生 filters、sort、order |
| 搜索和排序与显示不一致 | [controls.ts](../src/controls.ts)、[filters.ts](../src/filters.ts) | 标准字段优先，同名原始列可在 DQL 里用 AS 改名 |
| 翻页丢失焦点或重绘过多 | [collection.ts](../src/collection.ts) | mount 创建工具栏，draw 只重绘当前页。更新数据时使筛选缓存失效 |
| 编辑后旧数据覆盖新结果 | [hosts.ts](../src/hosts.ts) | 检查 Surface 的 generation 和每个异步返回点，以及 dispose |
| Dataview 类型或行数不对 | [dataview.ts](../src/dataview.ts)、[dynamic.ts](../src/dynamic.ts) | 分开检查原始返回、映射、筛选、分页。LIST 的 key/value 与 TABLE 的 headers/values 不同 |
| 封面或跳转失效 | [ui.ts](../src/ui.ts) | 检查 sourcePath、库内文件扩展名、URL 协议白名单 |
| 热力图错位 | [heatmap.ts](../src/heatmap.ts) | 检查 ISO 日期、周一列起点、UTC 日差和同日累计 |
| 图文行、并排比较或缩略图异常 | [flow.ts](../src/flow.ts)、[item-editor.ts](../src/item-editor.ts)、[回归测试](../tests/flow.test.mjs) | 一项一行，compare 只允许一个同级块。分隔符位于行间。由容器宽度切换双列，缩略图复用本地封面解析 |
| 静态条目或预览失效 | [components.ts](../src/components.ts)、[item-editor.ts](../src/item-editor.ts) | 框架使用原生 details / summary，嵌套表单按需生成 |
| 新增参数或模板 | [view-config.ts](../src/view-config.ts)、[templates.ts](../src/templates.ts)、[editor.ts](../src/editor.ts)、[data-editor.ts](../src/data-editor.ts) | 同步类型、校验白名单、默认值、可视化控件、示例与测试 |
| 主题或窄屏异常 | [styles.css](../styles.css) | 从 .viewkit 容器及主题变量检查，避免影响普通 Markdown |

### 关键约定

- 1.2 起，原生集合默认跟随 Properties。每次 onDataUpdated 都根据 [BasesViewConfig.getOrder()](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts) 读取有序字段。不能用 get('order') 判断是否为空。getAsPropertyId 用于映射，getDisplayName 读取别名。属性计划只附加到原生集合，内联 JSON 和 Dataview 共用的配置格式未变。

- Bases 由 Obsidian 提供已筛选的行。每批数据只生成一次所需属性清单。Dataview 只通过其公开暴露的 `window.DataviewAPI.query` 读取数据，不访问 Obsidian 内部插件管理器。
- 单个实例只持有本次结果。搜索、排序、分类变化会重算顺序，翻页和切换布局复用该顺序。重新打开、显式刷新和修改查询时才需要重新获取 DQL 数据。查询在关页后可能仍由 Dataview 完成，过期结果会被忽略。
- 可视化编辑器通过 `Vault.process` 比较当前文本和打开时的原文。发生冲突时先复制尚未保存的输入，再重新打开组件。外部更改需要手动刷新。
- 局部事件绑定到本实例创建的 DOM。Markdown 使用 MarkdownRenderChild，独立视图使用 FileView，Bases 使用 BasesView。添加订阅时应在对应实例卸载时释放。
- 若将来引入新配置版本，先在 parseView 边界迁移旧数据，再做校验。保留版本 1 示例作为回归测试。

## 桌面测试方法

[desktop.mjs](../tests/desktop.mjs) 为每个主题创建临时应用配置和测试库，使用 demo 的副本、构建产物及 [测试探针](../tests/desktop/probe.cjs)。它仅连接本次启动的测试实例，退出时移除临时目录。测试探针和窗口调试代码不会打包到插件。测试过程中会打开临时窗口。实际应用和 asar 路径可通过环境变量调整。

```powershell
$env:OBSIDIAN_EXE = 'D:\Program Files\Obsidian\Obsidian.exe'
$env:OBSIDIAN_ASAR = Join-Path $env:APPDATA 'obsidian\obsidian-1.14.4.asar'
npm.cmd run build
npm.cmd run test:desktop

# 若相邻目录有 Dataview 安装文件，可额外测试真实查询。
$env:VIEWKIT_DATAVIEW = (Resolve-Path ..\dataview).Path
npm.cmd run test:desktop
```

不设 VIEWKIT_DATAVIEW 时验证缺少依赖的提示。设置时只复制 Dataview 的程序、清单和样式。截图位于 `node_modules/.cache/viewkit-desktop`。

### 移动端验证

在上述桌面测试环境运行 `npm.cmd run test:mobile`。[移动测试](../tests/desktop/mobile.mjs) 使用 [Obsidian 官方移动仿真](https://docs.obsidian.md/plugins/mobile) 和 Chromium 触摸事件。它只在测试实例中启用，生产包不引用调试工具。

- 检查 320 × 640 和 390 × 844 手机、844 × 390 横屏和 820 × 1180 平板。核对九列表头与记录对齐，横向滑动只移动列表，点击分类、翻页、搜索和切换布局后数据正确。
- 在触屏上点按卡片年份检查提示，打开参数编辑器、选择图标和颜色并保存。增加 390 × 440 的短窗口测试，检查输入区可用空间变小时的布局。
- 验证阅读视图和实时预览下的内联编辑回写、工作台、层级索引和独立文件。截图保存在 `node_modules/.cache/viewkit-desktop`。
- 真机验收还应检查 iOS 和 Android 的输入法、系统剪贴板授权、横屏安全区、返回手势及第三方主题。仿真无法覆盖原生系统的这些差异。

## 科研线程维护入口

- [settings.ts](../src/threads/settings.ts) 管理默认值、字段映射、路径与选项校验。[model.ts](../src/threads/model.ts) 只为直接取得的项目文件提供编辑目标。DQL 和预览不会进入写入流程。
- [collection.ts](../src/threads/collection.ts) 复用集合的搜索、排序和分页。[reader.ts](../src/threads/reader.ts) 限制并发，常规浏览仅读当页，正文检索按需扩大范围。销毁视图时使旧任务失效。
- [editing.ts](../src/threads/editing.ts) 负责创建和属性更新。[journal.ts](../src/threads/journal.ts) 负责识别区段和正文冲突保护。[files.ts](../src/threads/files.ts) 仅维护可辨认的关联双链。[回归测试](../tests/threads.test.mjs) 和桌面测试覆盖写入、只读、分页与卸载。

## 本次验证记录

| 阶段 | 自动化检查 | 独立桌面检查 |
| --- | --- | --- |
| 原生集合 | 12 项，含 2500 行数据与 20 次挂载卸载 | 原生 Base、项目卡片、Markdown 嵌入、懒加载、搜索与分页 |
| 静态组件 | 累计 25 项，含版本、路径、文件切换、读写冲突 | 五种组件、层级展开、独立 .view 编辑与保存 |
| 数据组件及回归 | 累计 42 项，含查询次数、筛选、热力图、重名列、文件重命名 | 真实 TABLE 和 LIST、6 个热力图日期、缺少依赖、分类标签及 340 像素窄窗 |
| 1.1 交互与回归 | 累计 56 项，新增指标、选择器、代码复制、冲突保护和内联编辑 | 功能区创建、直接插入、双模式回写、图标检索和取色、混合指标及查询测试 |
| 1.2 属性联动 | 累计 70 项，覆盖三种布局、字段简写、别名、缺值、排序、隐藏列按需读取、旧模式与双语文档示例校验 | 原生菜单选中和取消状态、年份，拖动列顺序，清空后重新添加字段及公式 |
| 1.2.1 自选列 | 累计 73 项，加入原生五列、封面与操作列、中文属性、布尔值、数组、零值与多列换行 | 校验 6 条记录的表头、可见单元格及顺序，按幻灯片链接搜索并比对文件名、网址、状态、标题和年份 |
| 1.2.2 统一列表样式 | 累计 77 项，新增两种模式相同字段的 DOM 对比、装饰图标与搜索隔离、名称链接及图标优先级 | 在同一主题与密度下对照实际字体、字号、字重、行高、文字色、图标色、底色与列宽，检查五列视图和 340 像素窄窗 |
| 1.2.3 多列与触控 | 累计 80 项，新增九列排序与显隐、卡片附加值、空值和动作去重 | 九列表头、紧凑卡片、触摸滑动与参数编辑器，覆盖明暗两种主题 |
| 1.3.0 科研线程 | 新增项目来源、属性映射、正文保护、只读 DQL、移动端兼容、多值分类与备用封面回归 | 在临时库检查三种入口，实际创建 README、修改状态、写随记并核对关联文件双链 |
| 1.4.0 图文流程与科研分支 | 累计 99 项，收件箱隔离、同目录新建、自由阶段、恢复点与随记、图文配置校验、选择附件和文件往返 | 临时库创建 README、同级分支与 Inbox 笔记，检查两种图文样式、触摸交互和窄屏堆叠 |

每阶段都执行了类型检查和生产构建。1.4.0 在 Windows 桌面 Obsidian 1.14.4 上验证未安装 Dataview 时的降级行为，在 1.15.1 上验证 Dataview 0.5.68。移动端采用 1.15.1 的触控仿真。两种应用版本均覆盖默认浅色 / 深色主题、Reading View 和 Live Preview。未在 1.10.0、移动客户端或第三方主题逐一实测。桌面测试验证资源加载和跳转目标，不自动打开任何外部 PDF。

[内联编辑器](screenshots/light-inline-editor.png) · [工作台截图](screenshots/light-workspace-preview.png) · [资料库截图](screenshots/dark-library-preview.png) · [领域地图](screenshots/light-map-preview.png) · [引文层级](screenshots/dark-citation-source.png) · [编辑器](screenshots/dark-editor.png) · [DQL 示例](screenshots/light-dataview-preview.png) · [窄窗](screenshots/dark-narrow.png)
