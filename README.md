# ViewKit

**简体中文** · [English](README.en.md) · 1.4.0

**为 Obsidian 打造简洁、统一、可组合的知识视图。**

ViewKit 是一个轻量的视觉组件库，适合搭建个人主页（Homepage）、领域地图（MOC）和长期科研工作台。使用彩色 Lucide 图标、卡片、画廊、列表、导航和统计组件，让已有笔记更容易查找、浏览和继续使用，而不是建立另一套知识管理系统。

[快速开始](#开始使用) · [科研线程](#科研线程) · [图文流程与列表](#图文流程与列表) · [Bases 集合视图](#自选属性和顺序) · [创建组件](#在笔记里新建组件) · [动态查询](#配置查询) · [常见问题](#常见问题) · [安装与发布](docs/Release.md)

<p align="center">
  <img src="docs/screenshots/homepage.png" alt="Research Library：带分类、封面、文档入口和分页的 ViewKit 资料画廊" width="860">
</p>

*演示库包含 10 篇资料，点击 Papers 查看 3 篇论文，点击 All 恢复全部。同一批笔记可在 Gallery、Cards 和 List 之间切换。*

## 设计理念

- **简洁统一。** 用同一套图标、配色、字体层级和布局呈现不同类型的知识，不必为每种视图学习一套新的插件配置。
- **组件化，尊重 Markdown。** 通过可视化编辑器创建组件，可直接插入笔记、保存为独立 `.view` 文件，或使用原生 Bases 自定义视图。普通笔记仍然是原生 Markdown，知识数据仍保存在笔记及其属性中。
- **轻量、快速。** 作者日常使用环境中的插件启动时间通常约为 **100 ms**；实际耗时因设备、版本和仓库环境而异。按需查询和渲染，不建立独立全文索引，不在启动时逐篇读取全库笔记。
- **实用优先，美观为理解和操作服务。** 搜索、筛选、分页、知识导航和文档入口是核心。ViewKit 不追求仅用于装饰首页的时钟、音乐、番茄钟或通用日历组件。
- **服务长期管理，而非即时待办。** 关注持续学习、长期研究、项目阶段、关键进展以及下一次工作如何开始。对于提醒、预约、即时任务与截止日期，更推荐使用滴答清单（TickTick）等专门的移动端工具。

## 功能概览

| 组件与能力 | 典型用途 |
| --- | --- |
| **Research Threads（科研线程）** | 管理长期研究的状态、阶段、恢复点、里程碑与资料入口 |
| **Flow（图文流程与列表）** | 在笔记内编排步骤、并排对比方案、用左图右文介绍资料 |
| **Collection（资料集合）** | 原生 Bases 或 DQL 数据的 Gallery、Cards、List 展示，支持搜索、分类、属性选择与分页 |
| **Navigation / Links / Framework / Timeline** | 搭建领域地图、知识目录、关联文档和学习路线 |
| **Metrics / Heatmap** | 显示有实际意义的数量统计和日期分布 |
| **可视化编辑器** | 选择模板、配置数据及样式、实时预览，无需手写复杂代码 |
| **内联或独立组件** | 按需插入当前笔记，或在多个页面复用同一份配置 |

## 开始使用

**[下载发布版本](https://github.com/Li-Q-keep/ViewKit/releases)**　安装只需三个运行文件，不需要 Node.js。只有 DQL 动态查询需要 Dataview；科研线程的目录来源与静态组件可离线使用。若尚无 Release，可从源码构建。

### 安装到自己的库

从同一 Release 下载三个附件，或解压插件包。将 `viewkit` 文件夹放入目标库的 `.obsidian/plugins/`，确保目录结构如下：

```text
.obsidian/plugins/viewkit/
├── main.js
├── manifest.json
└── styles.css
```

重新加载 Obsidian，在「设置 → 社区插件」启用 ViewKit。使用 Bases 自定义视图时，还需在「核心插件」启用 Bases。

更新旧版时，在原插件目录替换这三个文件，再关闭并重新启用插件。Windows 上已有 `ViewKit` 目录可继续使用，请勿重复安装。

### 先打开演示库

1. 解压演示库，在 Obsidian 中打开包含 `.obsidian` 和 `Start Here.md` 的 **ViewKit Demo** 文件夹。如果 Release 未附演示包，可将仓库中的 [demo](demo/) 复制到空目录，并按上文安装插件。
2. 确认信任演示库中的插件，启用 ViewKit 和 Bases。
3. 打开 [Research Workspace](demo/Research%20Workspace.md)，体验组件式主页。数字和热力图为演示快照，项目卡片读取 `Library/` 中的真实笔记属性。
4. 比较 [Research Library](demo/Research%20Library.md) 与 [Focus List.base](demo/Focus%20List.base)，了解同一批资料如何切换排版。
5. 探索 [Information Theory](demo/Information%20Theory.md) 的知识分支，并从 [Citation Key](demo/Citation%20Key.md) 跳转到论文笔记。

这些页面均无需 Dataview。

### 支持多种保存方式

| 使用场景 | 选择 | 引入方式 |
| --- | --- | --- |
| 基于笔记属性的知识库、论文库或项目集合 | Bases 自定义视图 | `![[Focus List.base#Essentials]]` |
| 只在当前页面使用的导航、指标、框架等 | 内联代码块 | 新建组件 → 插入当前笔记 |
| 多个页面复用，集中修改一份配置 | 独立 `.view` 文件 | 使用「插入组件引用」命令 |

## 科研线程

**下次打开笔记时，先看为什么停下，再看下一步。** 例如，验证还缺一组对照时，这条线程可以这样写。

```yaml
---
type: project
status: secondary
stage: 验证中，还缺一组长窗口对照
resume: 用同一条序列补跑窗口长度为 32 的实验。
---
```

- **状态 `status`**　`active` 持续推进，`secondary` 有空就做，`waiting` 等外部条件，`paused` 主动暂停，`incubating` 酝酿，`archived` 归档。旧值 `pause` 默认显示为 Paused。状态标签和卡片共用图标。
- **阶段 `stage`**　[点阶段](docs/screenshots/stage-editor.png)写半句话，例如“写初稿，图 3 还没定”或“返修中，等合作者意见”。保留旧的阶段选项，也可以直接输入。
- **恢复点 `resume`**　新建时写一句可执行的动作。点铅笔会把新动作追加到 Markdown 正文。卡片优先显示最近一次明确的“继续”，没有时使用属性。旧笔记若使用 `remind`，可在「科研字段与快捷入口」把恢复点映射到该字段。

<p align="center">
  <img src="docs/screenshots/light-threads.png" alt="科研线程卡片：研究状态、阶段、恢复点、里程碑及文件入口" width="860">
</p>

试用[演示笔记](demo/Research%20Threads.md)中的「窗口更新规则」，点击标题，对照项目正文中的「研究记录」与卡片上的恢复点。

### 创建与管理

选择 **新建组件 → 科研线程**，或将以下代码块粘贴到笔记：

```viewkit
{"version":1,"type":"collection","preset":"research","columns":2}
```

默认查找库中 `type: project` 的笔记。较大的库建议指定项目目录。想同时看到零散想法和正式项目，可按[演示库](demo/Research%20Threads.md)设置两个已有目录。

```viewkit
{"version":1,"type":"collection","preset":"research","folder":"1 Projects/Demo","inboxFolder":"Inbox","columns":2}
```

**收件箱**只收录类型匹配的笔记，无需 README。点击「新项目 → 收件箱单篇」保存一条想法。**同目录分支**用「… → 同目录新建线程」创建，各自独立保存进度。用「全部目录」筛选同级线程。普通单篇只展示显式关联的文件，项目主笔记可以汇总子目录。跨目录的关系可用双链表达。

| 操作 | 行为与保存位置 |
| --- | --- |
| 建立研究线程 | 点击 **＋ 新项目**，核对路径；默认创建 `项目名/README.md`，也可使用单篇笔记与[模板](demo/Templates/Research%20Project.md) |
| 调整状态与阶段 | 点击状态或阶段，或通过 **… → 项目属性** 修改映射的笔记属性 |
| 工作记录与恢复点 | 随记图标记录结论和下一步，铅笔追加恢复点，旗帜追加里程碑。三类内容分别保留最新记录 |
| 关联文件 | 文件夹 → 关联其他文件，搜索并勾选；保存后在「相关文件」下写入双链。取消关联仅移除可确认的独立双链行，不删除文件 |

在 **Bases → ViewKit collection → Preset → Research Threads** 中，也能使用相同卡片。**Research fields** 控制科研字段来源。Base 的筛选条件需要同时包含项目目录和 Inbox，见[示例文件](demo/Research%20Threads.base)。普通集合可切回 **Default**，继续按自选属性显示。

编辑器预览与 Dataview 查询结果为只读。使用旧项目笔记前，请检查属性映射，尤其避免将原本用于进展描述的 `status` 直接作为状态字段编辑。

[字段映射、模板与写入规则](docs/Research.md) · [共享 .view](demo/Research%20Threads.view) · [Bases 示例](demo/Research%20Threads.base) · [深色主题](docs/screenshots/dark-threads.png) · [手机仿真](docs/screenshots/light-phone-threads.png)

## 图文流程与列表

在笔记中选择 **新建组件 → 图文流程 / 列表**。先填标题、正文和注释，点「添加一行」增加步骤。需要比较两个方案时，点「添加并排对比块」。用上移、下移调整顺序。切换样式会保留已填内容，最后可直接插入当前笔记，或复制代码块。

![三步流程、并排对照与两行图文资料](docs/screenshots/light-flow.png)

下例可直接粘贴。`variant` 设为 `flow` 时行间有向下箭头，设为 `list` 时使用细分割线。每行最多两个块，窄屏自动上下排列。每个块都可选图标、主题色、浅底卡片和标题链接。

```viewkit
{
  "version": 1, "type": "flow", "variant": "flow",
  "items": [
    {"title":"固定输入","description":"两组共用一条观测序列。","caption":"固定随机种子","icon":"sliders-horizontal","color":"blue","background":true},
    {"title":"短窗口","description":"检查响应速度。","compare":{"title":"长窗口","description":"检查稳定性。"}},
    {"title":"比较误差","caption":"分别计算切换前后两个区间"}
  ]
}
```

缩略图可点图片按钮按文件名搜索，或在对应块中写 `"image":"Covers/tree.svg"`。只加载库内图片，图在左，文字在右。图片丢失时显示占位图标。适合顺序步骤、两组对照和阅读列表，复杂分支和回路建议继续用 Mermaid。

[双样式示例](demo/Flow%20and%20List.md) · [编辑器](docs/screenshots/flow-editor.png) · [深色主题](docs/screenshots/dark-flow.png) · [手机仿真](docs/screenshots/light-phone-flow.png)

## 自选属性和顺序

ViewKit 为原生 Bases 增加统一的集合视图。同一批笔记可以变成带封面的 Gallery、信息丰富的 Cards 或紧凑 List，无需复制数据。

打开 [Selected Properties.base](demo/Selected%20Properties.base)，在 **属性（Properties）** 菜单选择文件名、`slides`、`status`、`title`、`year`，List 即按该顺序显示五列。其他属性也可直接勾选（如 `作者` 或 `topic`），不必提前在 Field mapping 中注册。

<p align="center">
  <img src="docs/screenshots/light-selected-properties.png" alt="按用户所选属性排列的五列 List：文件名、演示文稿、状态、标题和年份" width="860">
</p>

拖动属性可调整顺序，取消勾选不会删除笔记内容。缺值显示 `—`；宽度不足时在列表内横向滚动，长链接可悬停查看。[深色界面](docs/screenshots/dark-selected-properties.png)

### 同一份资料的两种排版

打开 [Library Details.base](demo/Library%20Details.base)，切换 Cards 与 List：

- **Cards / Gallery：** 标题、状态、简介及链接层级清晰，其他属性通过分隔点紧凑排列。空值不占行，`0` 和 `false` 仍然显示。
- **List：** 多个字段共享一行表头，方便对比与浏览。悬停或在触屏轻点普通属性值可查看字段名称，链接仍直接打开。

<p align="center">
  <img src="docs/screenshots/light-details-cards.png" alt="紧凑卡片，标题旁显示状态，简介下方横排其他属性值" width="820">
</p>

<p align="center">
  <img src="docs/screenshots/light-details-list.png" alt="相同数据的九列 List 布局" width="820">
</p>

<p align="center">
  <img src="docs/screenshots/light-phone-cards.png" alt="窄屏手机上的 Cards 仿真" width="240">
</p>

**Follow properties** 默认开启，此时显示列与顺序由 Bases 决定。关闭后使用固定的标题、状态和简介。两种模式共用字体、图标与间距。[跟随属性](docs/screenshots/light-matched-fields.png) · [固定字段](docs/screenshots/light-fixed-fields.png)

| 设置 | 作用 |
| --- | --- |
| Filter | 决定哪些笔记进入集合 |
| Properties | 决定显示哪些属性及顺序 |
| Field mapping | 映射标题、简介、封面等字段，例如 Description → `note.summary` |
| Sort | 决定进入视图时的记录顺序 |

### 示例：只显示图标、标题和简介

1. 在 Base 中创建或编辑视图，类型选 **ViewKit collection**，Layout 设为 **List**。
2. 保持 **Follow properties** 开启，核对 Icon、Title 和 Description 的字段映射。使用默认字段名可跳过此步。
3. 在 **属性** 中只勾选 `icon`、`title`、`description`，取消其他字段。
4. 勾选 `year` 即增加年份列，再取消即可恢复。

<p align="center">
  <img src="docs/screenshots/light-menu.png" alt="Bases 原生属性菜单选中 icon、title 与 description，显示彩色图标列表" width="790">
</p>

图标可继续读取 `color`，标题仍支持跳转，用于着色及跳转的属性不必单独显示。

如果简介叫 `summary`，将 Description 映射为 `note.summary`，再勾选相应属性。只选文件名时以文件名作标题；同时选中文件名和标题时，文件名作为额外字段显示。List 严格遵循属性顺序，Cards / Gallery 保留封面、标题、状态和链接区域，其他字段按原生勾选顺序显示，并使用 Bases 显示名。

[收起菜单后的列表](docs/screenshots/light-list-properties.png) · [年份与公式列](docs/screenshots/light-formula.png) · [属性映射细则](docs/Bases.md)

### 从零搭建同样的列表

在 `Library/` 下新建笔记，将属性放在文件开头。十六进制颜色应加引号。

```yaml
---
title: "通用信源编码"
description: "未知分布下的压缩与冗余"
icon: "book-open"
color: "#527eac"
status: "Reading"
year: 2026
---
```

通过上述 GUI 创建视图，或将以下配置保存为 `Focus List.base`：

```yaml
filters:
  and:
    - file.inFolder("Library")
    - file.ext == "md"
views:
  - type: viewkit-collection
    name: Essentials
    layout: list
    followProperties: true
    order:
      - note.icon
      - note.title
      - note.description
```

在主页单独一行写入 `![[Focus List.base#Essentials]]` 即可。若希望画廊和列表使用不同字段，请在同一 Base 中创建两个命名视图；工具栏临时切换布局共用当前属性选择。

### 调整集合的外观和搜索

| 选项 | 用法 |
| --- | --- |
| Category tabs | 默认按 `note.category` 分类；超过 20 个分类改用下拉菜单。多值字段如 tags 显示笔记数最多的五项，每篇笔记在同一分类只计一次。 |
| Title icons / Tint icons | 为首个标题或文件名加图标，已有 icon 列时不重复显示；Tint 控制浅色底，关闭后仍保留图标颜色。纯数据列不自动加图标。 |
| List headers | Automatic 按需显示表头，Hide 隐藏，Show 始终显示；与内容同步横向滚动。 |
| Search fields | 默认搜索可见文字列；可指定 `note.title, note.topic, file.name` 等隐藏字段。空格分隔的多个关键词须全部匹配。 |
| Add mapped properties to cards | 默认关闭；开启后 Cards / Gallery 可额外展示映射的标题、简介、状态和封面，List 仍按原生属性排列。 |
| Show covers | 在 Gallery / Cards 中勾选封面属性并开启；支持库内图片，如 `Covers/divergence.svg`。List 显示可点击路径。 |
| Link actions | 例如 `PDF=note.pdf, Slides=note.slides`，同时勾选相关属性，仅显示有效链接。 |
| Columns / Density | 1–6 列，窄窗自动减列；紧凑、标准、宽松三档。封面比例支持 4:1、3:1、16:9、4:3、1:1、1:1.3。 |
| Items per page | 每页 1–100 条，只渲染当前页；工具栏调整仅影响当前实例，默认值在 Base 视图设置中保存。 |

## 在笔记里新建组件

### 可视化编辑

1. 在编辑模式将光标放在空行，点击左侧功能区网格按钮，或运行 **ViewKit: 新建组件**。
2. 选择模板及「使用方式 → 内联代码块」，左侧配置，右侧实时预览及生成的 Markdown。
3. 点击 **插入当前笔记**，也可 **复制代码块** 后插入其他页面。没有可写笔记时仍可复制。
4. 将光标移出代码块，或切换到阅读视图。鼠标移至组件右上角，使用滑杆编辑、圆形箭头刷新。

<p align="center">
  <img src="docs/screenshots/light-inline-editor.png" alt="组件编辑器：配置指标来源，实时预览并生成 Markdown 代码块" width="860">
</p>

| 模板 | JSON 类型 | 示例场景 |
| --- | --- | --- |
| 导航网格 | `navigation` | [知识库入口](demo/Views/Library.view) |
| 链接面板 | `links` | [精选阅读](demo/Views/Curated.view) |
| 层级框架 | `framework` | [研究方向](demo/Views/Frontiers.view)，支持 children 嵌套 |
| 指标 | `metrics` | [阅读目标与统计](demo/Inline%20Components.md)，手填与查询混用 |
| 图文流程与列表 | `flow` | [步骤与对照](demo/Flow%20and%20List.md)，图文行按顺序排列 |
| 时间线 | `timeline` | [文献脉络](demo/Views/Papers.view)，按录入顺序显示 |
| 资料集合 | `collection` | [查询索引](demo/Views/Knowledge%20Index.view)，需 Dataview |
| 科研线程 | `collection` + `preset: research` | [继续研究](demo/Research%20Threads.md)，读取项目属性与正文进展 |
| 热力图 | `heatmap` | [活动分布](demo/Views/Activity.view)，手填或查询生成 |

### 直接复制一组导航

将以下代码块粘贴到演示库任意笔记。自己的库中请将 link 改为真实笔记路径。

```viewkit
{
  "version": 1,
  "type": "navigation",
  "heading": "快速入口",
  "columns": 2,
  "tint": true,
  "items": [
    { "title": "资料库", "icon": "library", "color": "blue", "link": "Research Library.md" },
    { "title": "信息论地图", "icon": "network", "color": "green", "link": "Information Theory.md" }
  ]
}
```

### 选择图标和颜色

点击图标输入框旁的小图标，搜索 `book`、`folder`、「阅读」或「项目」，按回车选中首项。图标来自当前 Obsidian 已注册列表，支持常用中文关键词。

<p align="center">
  <img src="docs/screenshots/light-icon-picker.png" alt="Lucide 彩色图标选择器，支持搜索和分页" width="680">
</p>

支持预设颜色 red、orange、yellow、green、cyan、blue、purple、pink 以及三位或六位十六进制色值。「图标底色」控制淡色背景。Bases 卡片的颜色与图标读取映射的笔记属性。

### 跨笔记共享

选择「独立 .view 文件」，例如创建 `Views/Library.view`。其他页面用 **ViewKit: 插入组件引用** 选取，或写入：

```viewkit
path: Views/Library.view
```

- 路径从库根目录开始，使用正斜杠、准确的大小写，不加引号。移动文件后更新引用。
- 复用同一个文件即可共享配置；如希望独立修改，选择「从文件复制」或「复制代码块」，并核对相对链接。
- 内联与独立文件共用版本 1 JSON。静态条目需有非空 title，最多 1000 条、12 层。文字按原文显示，链接由 link 或 actions 指定。

## 配置查询

**Dataview 为可选依赖，仅动态 DQL 查询需要。** ViewKit 支持 TABLE 和简单 LIST，不执行 DataviewJS、任意脚本或 HTML。

### 指标

选择「指标」，展开条目，将数值来源设为 Dataview 查询，输入 DQL、选择统计方式并点击「测试指标」。

| 指标 | 查询 | 聚合 |
| --- | --- | --- |
| 论文数 | `LIST FROM "Library" WHERE category = "Papers"` | 行数 |
| 今日新建 | `LIST WHERE file.cday = date(today)` | 行数 |
| 最近发表年份 | `TABLE WITHOUT ID year AS value FROM "Library" WHERE category = "Papers" AND year` | 最大值 |

另支持首行值、求和、平均值和最小值。行数以外的操作默认读取 value 列，可配置其他结果列。[八个 DQL 示例](docs/Metrics.md)

### 资料集合和热力图

在「资料集合」编辑器中输入查询正文，点击「运行查询预览」。

```dataview
TABLE WITHOUT ID file.link AS link, title, description, category, status, icon, color
FROM "Library"
SORT rank ASC
LIMIT 100
```

字段名称不一致时可设置映射。预设 library 为双列画廊、index 为紧凑列表、spotlight 为隐藏工具栏的三列卡片；多条筛选条件须同时满足。

热力图用于日期数据聚合，按周一开始的日历列展示 1–53 周（默认 26 周）。手动数据使用 date（YYYY-MM-DD）和非负 value，省略 value 计为 1，同日累加。查询模式可映射 date 与 value 列。

[动态配置](docs/Data.md) · [查询演示](demo/Dataview%20Examples.md)

## 数据访问与隐私

- **本地优先。** 普通集合复用 Bases 或 DQL 查询结果，搜索、排序和分页不再重新查询。科研线程通过元数据定位项目，默认仅读取当前页项目正文；涉及随记、恢复点、里程碑的搜索或筛选会读取更多候选项目。
- **不重复存储。** 不建立第二套索引，不在启动时逐篇读取 Markdown，也不监听整个库。Bases 以扁平集合显示，不包含原生分组标题和汇总。
- **网络封面默认关闭。** 在可信 Base 中开启 Load remote HTTPS covers 并显示封面后，浏览器按需请求图片服务器，服务器可见 IP 和请求网址。仅接受 HTTPS 图片路径，支持 PNG、JPEG、GIF、WebP、BMP、AVIF、SVG 及查询参数；备用封面遵循同样规则。使用库内图片可离线浏览。
- **外部文档按需打开。** HTTP(S) 文档仅在点击时打开，不下载或缓存 PDF；桌面端对库外工作目录只提供复制路径，移动端隐藏。
- **用户控制写入。** 只有确认插入、创建或保存时才修改配置或笔记。无遥测。

## 在手机和平板上使用

通过命令面板搜索 ViewKit 并创建组件。需要插入时先在编辑模式放置光标；触屏端编辑与刷新按钮始终可用。

推荐手机使用 Cards，List 支持横向滚动以对比多列，分类标签较多时也可横滑。窄屏下参数和预览上下排列，剪贴板权限不可用时可手动复制 Markdown 代码块。

<p align="center">
  <img src="docs/screenshots/light-phone-list.png" alt="手机端 List 仿真" width="235">
  <img src="docs/screenshots/light-phone-icons.png" alt="手机端图标选择器仿真" width="235">
</p>

<p align="center">
  <img src="docs/screenshots/light-tablet-gallery.png" alt="平板端 Gallery 仿真" width="540">
</p>

*以上为桌面端移动布局和触控仿真截图，并非移动真机实测。*

## 常见问题

| 现象 | 解决方式 |
| --- | --- |
| 更新后只剩文件名，或多出几列 | 检查 Properties 与 Field mapping；需要旧版显示时关闭 Follow properties。 |
| 看到 JSON 原文 | 切换阅读视图，或在实时预览中将光标移出代码块，确认围栏语言为 viewkit。 |
| 编辑时提示内容已变化 | 先复制草稿，重新打开笔记核对原文。列表、引用内的嵌套围栏或无法区分的重复块请手动替换。 |
| 没有封面 | 使用 Cards / Gallery，勾选封面属性并开启显示。支持库内图片，远程图片需单独启用；PDF 不作为封面。若映射 coverlink，主图缺失或失败时尝试 cover。 |
| 查询统计不更新 | 等待 Dataview 完成索引后点击刷新，检查目录、属性名、列名和 LIMIT。 |
| 大库查询偏慢 | 用 FROM、WHERE、LIMIT 缩小查询范围。分页仅降低渲染开销，查询仍需产生结果集。 |

## 版本与开发

最低目标版本为 Obsidian 1.10.0。开发使用 1.12.3 公开 API 类型，1.4.0 桌面验证覆盖 Windows 上的 Obsidian 1.14.4、1.15.1，Dataview 验证版本为 0.5.68。已完成桌面端移动布局及触控仿真；尚未在 iOS / Android 真机、最低版本或第三方主题上实测。

使用 Node.js 22.18，在源码目录运行 `npm ci` 与 `npm run check`。本机默认缓存不可写时，可在 PowerShell 执行 `npm.cmd ci --cache "$env:TEMP\viewkit-npm-cache"`。运行 `npm run package` 生成安装目录和独立演示库。

[安装、GitHub Release 与社区上架](docs/Release.md) · [Bases 指南](docs/Bases.md) · [组件配置](docs/Components.md) · [源码导览与排错](docs/Development.md) · [源码](src/) · [测试](tests/) · [许可](LICENSE)

---

## 支持 ViewKit ☕

ViewKit 免费开源。如果它让你的学习、科研或知识管理更轻松，欢迎通过反馈、分享或为项目点亮 Star 支持持续改进。

如果愿意，也可以扫下方支付宝二维码，请作者喝杯咖啡。

<p align="center">
  <img src="docs/screenshots/alipay.jpg" alt="支付宝打赏二维码（Buy me a coffee）" width="180">
</p>

<p align="center"><sub>感谢每一份支持！</sub></p>
