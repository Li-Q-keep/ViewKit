# 内联组件与共享文件

## 如何选择

| 场景 | 建议 | 修改时的影响范围 |
| --- | --- | --- |
| 单篇笔记的导航、时间线、少量指标 | 内联代码块，默认选项 | 随 Markdown 保存，复制后各自独立 |
| 多个页面共享相同入口或大型层级 | 独立 .view 文件 | 编辑一次，同一文件的各处引用共同更新 |
| 已由 Bases 管理的数据 | 原生 .base 嵌入 | 保留 Bases 的查询和筛选配置 |

点击左侧网格图标或选择 **ViewKit: 新建组件**。新建窗口右侧会同时显示实时预览和可选择的代码。调整参数后可插入正在编辑的笔记，或者复制整个代码块再粘贴。没有活动编辑器时只提供复制。已有独立组件可通过编辑器的「复制代码块」导出独立副本。请确认转换后的相对路径是否仍能解析。

点击标题或条目图标旁的按钮，输入 `book`、`阅读`、`项目` 等关键词，每页显示最多 12 个图标。回车选择第一项。点击颜色按钮选用八种主题色或系统取色器，也可直接输入十六进制色值。中文关键词只覆盖常用图标。Bases 卡片的图标和颜色仍来自所映射的笔记属性。

## 内联代码块

```viewkit
{
  "version": 1,
  "type": "links",
  "heading": "常用入口",
  "items": [
    { "title": "资料库", "icon": "library", "color": "blue", "link": "Research Library.md" }
  ]
}
```

直接写入时使用标准 JSON。所有模板都可内联。请使用位于独立行上的代码围栏。对于列表、引用中的嵌套块或无法区分的重复内容，编辑器可能拒绝自动写回，可手动复制后替换。内联 DQL 以包含它的笔记作为查询上下文。

## 共享文件

在「使用方式」选择「独立 .view 文件」，填写相对于库根目录的路径并调整参数。保存后，文件以 UTF-8 JSON 存在库内，后缀为 `.view`。

打开组件或把鼠标移到笔记中的组件右上角，点击滑杆图标即可编辑。编辑器保存时检查原文是否变化，避免覆盖来自其他程序的修改。用其他编辑器更改文件后，点刷新按钮或重新打开笔记。组件不会监听全库变化。

在笔记中用 **ViewKit: 插入组件引用** 选取文件。也可手动写入以下三行。

```viewkit
path: Views/Library.view
```

引用路径使用斜杠，区分文件名大小写，不加引号。移动文件后请同步更新引用。文件引用只接受一行路径。在实时预览中编辑引用时，光标离开代码块才显示组件。

## 静态组件

| type | 内容 | 示例 |
| --- | --- | --- |
| navigation | 带彩色图标的导航网格 | [知识库](../demo/Views/Library.view) |
| links | 单列或多列链接 | [基础概念](../demo/Views/Foundations.view) |
| framework | 原生可展开的多层条目 | [引文键](../demo/Views/Citation%20Key.view) |
| metrics | 手动数值或 Dataview DQL | [指标配置与示例](Metrics.md) |
| timeline | 按录入顺序显示的时间线 | [论文](../demo/Views/Papers.view) |

```json
{
  "version": 1,
  "type": "navigation",
  "heading": "Knowledge Library",
  "columns": 2,
  "density": "default",
  "tint": true,
  "items": [
    {
      "title": "通用信源编码",
      "description": "Information Theory",
      "link": "Library/Universal Coding.md",
      "icon": "book-open",
      "color": "blue",
      "actions": [{ "label": "资料库", "link": "Research Library.md" }]
    }
  ]
}
```

**格式约束**　使用数字版本 1。组件可带 heading、description、icon、columns（1–6）、density（compact / default / comfortable）与 tint。静态组件的 items 为数组，每条必须有非空 title。可选 description、icon、color、link、actions。metrics 读取 value，timeline 读取 date，framework 递归显示 children。静态条目总数上限为 1000，层级最多 12 层。大集合建议使用 [Bases](Bases.md)。

路径必须位于库内，不能包含隐藏目录或父目录。组件中的普通文本直接显示，不会解析 Markdown 或 HTML。支持库内链接与 HTTP(S) 地址。无效链接降级为普通文本。
