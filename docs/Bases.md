# ViewKit Collection

ViewKit 使用 [Bases 公开 API](https://docs.obsidian.md/plugins/guides/bases-view)。最低目标版本为 1.10.0，开发使用 obsidian 1.12.3 的类型声明。Windows 桌面端在独立的 1.13.7 和 1.14.4 测试库验证。移动布局经过 Obsidian 桌面仿真检查，尚未使用 iOS 或 Android 真机。

启用核心插件「数据库 / Bases」和社区插件 ViewKit。在任一 Base 的视图设置里选择 **ViewKit collection**。先在 Bases 里限定文件范围与排序，再用 **Field mapping** 选择属性。标题缺失时显示文件名，默认打开对应笔记。

## 显示所勾选的任意属性

打开 [Selected Properties.base](../demo/Selected%20Properties.base)，选择「属性」并对照下面的示例。文件名和标题是不同的字段。勾选一个普通笔记属性、文件属性或公式，即可显示其值。只有需要更改标题等字段的特殊样式时才需要配置字段映射。

![文件名、幻灯片链接、状态、标题与年份](screenshots/light-selected-properties.png)

## 九列资料库

打开 [Library Details.base](../demo/Library%20Details.base)。按标题、领域等字段查找资料时可以用 Cards。需要逐行比较年份和排序值时切换到 List。布局切换保留同一组属性和筛选结果。

![同一行表头下的九列资料](screenshots/light-details-list.png)

![紧凑卡片按顺序并列显示附加字段的值](screenshots/light-details-cards.png)

手机上可以横向滑动列表，表头与单元格同步移动。分类标签较多时也可横滑。普通卡片属性支持点按查看字段名及完整值。文件名和外部链接保持原来的打开方式。

## 保留最初的彩色列表样式

将 **Follow properties**、**Title icons** 和 **Tint icons** 保持开启。在「属性」中依次选择 `title`、`status`、`description`。这样既能拖动列排序，又能得到固定字段的图标与文字样式。[跟随属性](screenshots/light-matched-fields.png) 与 [固定字段](screenshots/light-fixed-fields.png) 使用同一组演示数据。

1. List 默认把一个图标放在首个标题或文件名前。文件名和标题都选中时，两列分别保留，只有靠前的一列带图标。Gallery 和 Cards 在标题区显示图标。
2. 要把图标放在单独的位置，在「属性」里勾选映射的图标列，然后拖动即可。明确选中的图标列始终保留。若想完全隐藏图标，取消勾选该列并关闭 **Title icons**。只想去掉底色时关闭 **Tint icons**。
3. 笔记的 `icon` 可以设为 `book-open`，`color` 可以设为 `"#527eac"`。属性名不同时在 **Field mapping** 中映射。缺少图标时使用文件图标，缺少颜色时使用主题强调色。用于装饰的字段不自动加入搜索和排序。
4. **List headers** 设为 **Automatic** 时，列表包含额外属性才显示表头。想让五列列表也保持简洁可选 **Hide**。想给固定字段加表头可选 **Show**。三种设置都不会在每个值前重复字段名。

## 示例：只显示图标、标题、简介

1. 打开 [Focus List.base](../demo/Focus%20List.base)，选择 Essentials 视图。也可在自己的 Base 中选择 **ViewKit collection → List**。
2. 保持 **Follow properties** 开启。右上角点「属性」，只勾选 `icon`、`title`、`description`，取消勾选文件名和状态。此操作不删除笔记里的字段。
3. 尝试勾选 `status`。现在应多出状态列，笔记数量不变。拖动 `description` 到标题上方，简介就会移到标题左边。
4. 若要在主页显示这个列表，可写 `![[Focus List.base#Essentials]]`。要看属性别名和公式列，可写 `![[Focus List.base#Details]]`。

![在原生属性菜单中只选择 icon、title 和 description](screenshots/light-menu.png)

下面是同一份列表改为显示标题、年份和公式后的结果。演示公式 `2026 - year` 计算与 2026 年相差的年数，结果为 0 时也会显示。

![标题、年份和带有自定义名称的公式列](screenshots/light-formula.png)

## 显示规则

**筛选**决定哪些笔记进入集合，**属性**决定显示哪些列，**Field mapping** 决定哪一列承担标题、简介等角色。映射字段后，还要在「属性」中勾选对应属性。如果简介来自 `summary`，将 Description 映射到 `note.summary`，再勾选 `summary`。

- List 按菜单顺序给每个选中属性保留一列，图标、链接和封面路径也能拖动排序。表头采用 Bases 显示名，区域过窄时可横向滚动。
- Gallery、Cards 共享显隐规则。简介下方并列显示额外字段的非空值，用点分隔，自动换行。空字段跳过，零值仍显示。桌面悬停可查看字段名。
- 只选文件名时会使用文件名作为标题。同时勾选标题和文件名时，两列分别显示。空的列表单元格用短横线表示。
- 只给图标着色时无须勾选 `color`。同理，标题跳转不要求显示 `file.path`。显式勾选这些属性时也可能看到原始值。分类标签可使用未显示的属性。
- 在工具栏临时切换布局不会改变勾选项。若多种布局需要不同的字段组合，请在同一 Base 创建独立视图。
- **升级旧视图**时，过去已勾选的字段现在会实际显示。清空全部属性时会出现选列提示。旧画廊缺少封面或外链时，请补选对应的属性。关闭 **Follow properties** 可恢复固定字段，原有笔记和映射配置无需改动。

## 常用参数

- **Layout** 可选 Gallery、Cards、List。**Columns** 设定 1–6 列上限，窄窗口会减少列数。**Density** 决定留白。
- **Cover** 指向库内图片，可写 `Covers/example.svg` 或 `[[Covers/example.png]]`。图片按页懒加载。List 只显示路径，点击才打开。
- **Icon** 使用 Lucide 名称，例如 `book-open`。**Color** 支持三位及六位十六进制或 red、orange、yellow、green、cyan、blue、purple、pink。开启 **Tint icons** 叠加浅色底。
- **Search fields** 接受逗号分隔的字段，如 `note.title, note.topic, formula.Score, file.name`。留空时跟随可见文字列，手填时可包含隐藏属性。关闭 Follow properties 后，默认使用标题、简介、状态、分类。多个关键词以空格分隔，全部命中才保留该项。
- **Link actions** 例如 `PDF=note.pdf, Slides=note.slides, 笔记=file.path`。需在属性中勾选对应的 `pdf`、`slides`、`file.path`。只显示有目标的链接。支持库内路径、双链和 HTTP(S)，不读取外部 PDF。
- **Items per page** 支持 1–100。工具栏调整只改变当前实例显示，持久化请用 Bases 选项。关闭工具栏仍可翻页。
- 保留 Bases 原排序和筛选，按扁平记录展示，不渲染原生分组标题和汇总。翻页和切换展示方式使用现有记录，不发起新查询。

在普通笔记插入 `![[Research Library.base#Library]]` 即可嵌入示例。在源码模式显示原文。插件不处理普通 Markdown 段落。

## 卡片与列表使用不同字段

默认情况下，勾选项决定三种布局的字段。开启 **Add mapped properties to cards** 后，Gallery 与 Cards 可补入 **Field mapping** 中明确指定的 Title、Description、Status 和 Cover。List 仍按原生属性顺序显示。仅选文件名、另给卡片映射标题时，List 显示文件名，卡片用映射标题。Search fields 留空时搜索两种布局所需的字段。若要显示完全不同的结果，请新建命名视图。

- **书籍封面**可选 1:1.3。将 Cover 指向 `coverlink`，主图缺失或加载失败时尝试 `cover`。支持库内路径、双链、嵌入图片和 Markdown 图片。两张图片均不可用时保留比例和占位。隐藏标题的视图不会在占位中显示标题。
- **Load remote HTTPS covers** 默认关闭。开启且显示封面时，浏览器会访问配置的 HTTPS 图片服务器。支持有图片扩展名的 URL。优先使用库内图片。只在可信的 Base 中开启。
- **Category tabs** 可映射到列表属性或 tags。同一记录中重复值只计一次，按出现笔记数取前五项。同频按首次出现顺序排列。其他记录仍可通过 All、搜索或原生筛选找到。
- **Research Threads** 有独立的项目字段和状态筛选。需要按 Properties 排列任意列时切回 Default。参见[科研线程](Research.md)。
