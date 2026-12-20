[[Research Workspace|研究工作台]] · [[Start Here|使用指南]]

# 笔记里的组件

这篇笔记直接保存了两个组件。把鼠标放在组件上，点击右上角的滑杆即可调整参数。也可以切换到源码模式，看一看完整的 `viewkit` 代码块。

```viewkit
{
  "version": 1,
  "type": "navigation",
  "heading": "快速入口",
  "columns": 2,
  "items": [
    { "title": "研究资料库", "icon": "library", "color": "blue", "link": "Research Library.md" },
    { "title": "信息论地图", "icon": "network", "color": "green", "link": "Information Theory.md" }
  ]
}
```

## 本周阅读

第一格为手动目标，其余两格需要安装并启用 **Dataview**。本例按演示库的笔记属性统计论文数和最近发表年份，无需启用 DataviewJS。

```viewkit
{
  "version": 1,
  "type": "metrics",
  "heading": "文献概览",
  "columns": 3,
  "items": [
    { "title": "阅读目标", "icon": "target", "color": "orange", "value": 5 },
    { "title": "论文总数", "icon": "files", "color": "blue", "metric": { "query": "LIST FROM \"Library\" WHERE category = \"Papers\"", "aggregate": "count" } },
    { "title": "最近发表", "icon": "calendar", "color": "purple", "metric": { "query": "TABLE WITHOUT ID year AS value FROM \"Library\" WHERE category = \"Papers\" AND year", "aggregate": "max" } }
  ]
}
```

## 再添加一个组件

在编辑模式将光标放到本段下方的空行，点击左侧功能区的网格图标。选择模板并调整参数，点击「插入当前笔记」。也可以用「复制代码块」将配置带到其他笔记。
