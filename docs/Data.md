# 数据视图

只用 Bases 和手动条目即可运行四个主演示。若要查询已有的 Dataview 索引，请安装并启用 Dataview。已验证版本为 0.5.68，无需启用 JavaScript 查询。单个数值的查询请参考 [指标与 Dataview 查询](Metrics.md)。

## 新建与复用

执行 **ViewKit: 新建组件**，选择「资料集合」或「热力图」。填写 DQL，在编辑器中点击「运行查询预览」。支持按列名映射、设置筛选和预设。只在明确运行时查询，改外观和筛选会复用预览结果。

「从文件复制」会把已有 `.view` 复制到新草稿，另存后独立修改。多处引用同一个文件则会共享配置。不同组件的分页和当前搜索词相互独立。

| 预设 | 默认布局 | 分页与控件 |
| --- | --- | --- |
| library | 双列画廊，4:1 封面 | 每页 4 条，显示分类和工具栏 |
| index | 紧凑列表，隐藏封面 | 每页 12 条，显示分类和工具栏 |
| spotlight | 三列卡片，隐藏封面 | 每页 3 条，隐藏工具栏，仍可翻页 |

显式设置优先于预设。编辑器中主动切换预设时，原来的布局选项会重置为所选预设值。Bases 的 **Preset** 也提供这三个预设，已有的显式配置需单独调整。另有 [Research Threads](Research.md) 专用于科研笔记，支持目录、原生 Base 与只读 DQL。

## TABLE 示例

将以下内容保存在 `Views/Index.view`，在笔记中引用此文件。

```json
{
  "version": 1,
  "type": "collection",
  "heading": "Knowledge Index",
  "preset": "index",
  "query": "TABLE WITHOUT ID file.link AS target, title AS label, kind, topic, date AS recorded FROM \"Concepts\" SORT date DESC",
  "fields": {
    "link": "target",
    "title": "label",
    "status": "kind",
    "category": "kind",
    "description": "topic"
  },
  "filters": [{ "field": "recorded", "op": "gte", "value": "2026-11-25" }],
  "searchFields": "label,kind,topic",
  "pageSize": 4,
  "tabs": true
}
```

- **列名**　支持 title、description、status、category、icon、color、cover、link。留空采用同名列，列名大小写须与查询返回一致。建议用 `AS` 指定简单、唯一的名称。默认 TABLE 首列文件链接可作为跳转和标题后备。使用 WITHOUT ID 时，显式提供 link 列最稳妥。
- **排序**　DQL 的 SORT 或 Bases 的排序决定默认顺序。工具栏可以按标题、状态或分类重排。搜索范围可包含显示字段或查询中的额外列。
- **筛选**　`filters` 数组采用全部满足规则。支持 eq、neq、contains、gt、gte、lt、lte、empty 和 notEmpty。比较值使用字符串，双方能解析为数字时按数值比较大小。日期使用 YYYY-MM-DD。empty 和 notEmpty 可省略 value。
- **Bases**　优先使用原生筛选界面。额外筛选可把 JSON 数组字符串填入 Additional filters，对应 `.base` 的 `extraFilters`，例如 `[{"field":"note.year","op":"gte","value":"2020"}]`。原生 filters 键由 Bases 处理。
- **分类和链接**　分类来自 category 字段，超过 20 个不同值时改用下拉菜单。多个值按合并后的文本分组。操作链接写成 `"actions": "PDF=pdf, Slides=slides"`，对应列必须包含可用目标。

## LIST 示例

```json
{
  "version": 1,
  "type": "collection",
  "preset": "spotlight",
  "query": "LIST topic FROM \"Library\" WHERE category = \"Papers\" SORT year DESC"
}
```

裸 LIST 使用文件链接。带表达式的 LIST 使用文件标题和表达式结果，简单标量作为标题。不会展开复杂对象、任务、分组或日历查询。查询相对路径以内联块所在笔记或独立 `.view` 文件为基准。详情见 [Dataview 查询接口](https://github.com/blacksmithgu/obsidian-dataview/blob/master/src/api/plugin-api.ts) 和 [公开 API 入口](https://github.com/blacksmithgu/obsidian-dataview/blob/master/src/index.ts)。

## 热力图

```json
{
  "version": 1,
  "type": "heatmap",
  "heading": "阅读频次",
  "weeks": 12,
  "end": "2026-12-13",
  "items": [
    { "title": "阅读笔记", "date": "2026-12-08", "value": 3, "link": "Research Workspace.md" }
  ]
}
```

每列从周一开始。默认显示 26 周，允许 1–53 周。end 留空时以设备本地今天为准。手动条目需要 title 和 date，value 为非负数，缺失按 1 计。同日数值相加，名称与跳转取最后一条。悬停查看日期和计数。

查询模式使用 TABLE 投影 date、value 和可选的 title、link，可用 fields 映射。缺失日期或无效计数的行跳过。见 [动态热力图](../demo/Views/Activity%20Query.view)。

## 刷新和隐私

ViewKit 只调用外部 API 的 `query()`，不会执行 DataviewJS，也不会把数据送到远程服务。结果保留在当前视图内，手动刷新、查询变更或重新打开才执行新查询。首次打开时若 Dataview 尚未索引完毕，待索引完成后点刷新。大库请尽量用 FROM、WHERE、LIMIT 收窄查询，分页只减少渲染量，查询本身仍会生成整个结果集。
