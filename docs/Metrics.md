# 指标与 Dataview 查询

一个指标组件可以同时包含固定数值和查询结果。例如用手动值记录本月阅读目标，用查询显示已读篇数。

**手动填写**可以直接使用。**Dataview 查询**需要先在当前库的「设置 → 社区插件 → 浏览」中安装并启用 Dataview。ViewKit 只使用其 [DQL 查询接口](https://github.com/blacksmithgu/obsidian-dataview/blob/master/src/api/plugin-api.ts)，无需开启 JavaScript 查询，也不执行 DataviewJS。

## 用编辑器配置

1. 新建「指标」，在一个条目中将「数值来源」改为「Dataview 查询」。
2. 在「选择查询示例」里选取「论文数」，或直接输入一条 TABLE / LIST 查询。这里仅填写查询文本，不加 Markdown 围栏。
3. 选择统计方式，点击「测试指标」。如果结果为空，检查文件夹、属性名和 Dataview 的索引是否就绪。
4. 将组件插入笔记、复制代码块或保存为独立文件。笔记有变更时点组件右上角的刷新按钮更新数值。

## 常用查询

查询中的 `Library`、`category` 和 `year` 对应演示库。请按实际库的文件夹和属性名调整。

| 想查看的指标 | 查询文本 | 统计方式 |
| --- | --- | --- |
| 文件夹中的笔记数 | `LIST FROM "Library"` | 行数 |
| 科研项目数 | `LIST FROM "Library" WHERE category = "Projects"` | 行数 |
| 论文数 | `LIST FROM "Library" WHERE category = "Papers"` | 行数 |
| 今天创建的笔记数 | `LIST WHERE file.cday = date(today)` | 行数 |
| 最新的论文发表年份 | `TABLE WITHOUT ID year AS value FROM "Library" WHERE category = "Papers" AND year` | 最大值 |
| 论文总页数 | `TABLE WITHOUT ID pages AS value FROM "Library" WHERE pages != null` | 求和 |
| 阅读评分均值 | `TABLE WITHOUT ID rating AS value FROM "Library" WHERE rating != null` | 平均值 |
| 最近修改的笔记名称 | `TABLE WITHOUT ID file.name AS value FROM "Library" SORT file.mtime DESC LIMIT 1` | 首行值 |

最后三个示例中，页数与评分需要笔记中有相应数值属性。大库建议用 FROM、WHERE 缩小范围。行数按最终查询结果计数，GROUP BY 和 LIMIT 都会影响统计结果。

## 内联示例

```viewkit
{
  "version": 1,
  "type": "metrics",
  "columns": 3,
  "items": [
    { "title": "阅读目标", "value": 12 },
    {
      "title": "论文数",
      "icon": "book-open",
      "color": "blue",
      "metric": { "query": "LIST FROM \"Library\" WHERE category = \"Papers\"", "aggregate": "count" }
    },
    {
      "title": "最新年份",
      "metric": {
        "query": "TABLE WITHOUT ID year AS value FROM \"Library\" WHERE category = \"Papers\" AND year",
        "aggregate": "max",
        "field": "value"
      }
    }
  ]
}
```

相同的 JSON 也可直接用作 `.view` 文件内容。演示库中，上述示例显示 12、3 和 2018。

## 统计细节与排错

- 每个条目使用 `value` 手填或 `metric` 查询。存在查询时以查询为准。只保存配置，不把测试结果写入笔记。
- `aggregate` 支持 `count`（默认行数）、`first`（首行值）、`sum`、`average`、`min`、`max`。除行数外，结果列名 `field` 默认是 `value`，须与 TABLE 别名大小写一致。LIST 的表达式值也可以通过 `value` 读取。
- 空结果的行数和总和为 0，其余统计显示「—」。数值运算忽略空值，遇到非数值时提示检查该列。平均值最多显示两位小数。
- 打开参数编辑器不会自动执行查询。显示组件时，同一组件内相同的 DQL 只执行一次，统计后只保留结果数值。刷新、重新打开或修改查询后重新计算。
- 如果 Dataview 未启用、查询执行失败或列名不匹配，提示仅出现在受影响的指标下方。安装后待索引完成再刷新即可。
