# 用科研线程接续上次的工作

[中文首页](../README.md) · [English guide](../README.en.md#research-threads) · [打开演示笔记](../demo/Research%20Threads.md)

**先试一个项目。** 在演示库里打开 [Research Threads.view](../demo/Research%20Threads.view)。选择「窗口更新规则」右下方的随记按钮。输入「已核对窗口为 2 的结果」，在下一步填「改用窗口 4」。点击追加后，卡片会显示刚写的内容。再点击标题打开 [README](../demo/1%20Projects/Demo/窗口更新规则/README.md)，核对「研究记录」下新增的列表项。

![科研卡片和筛选栏](screenshots/light-threads.png)

## 选择来源

| 使用方式 | 记录来自哪里 | 可以编辑什么 |
| --- | --- | --- |
| 新建组件 → 科研线程 → 项目目录 | 选中目录及子目录内的 Markdown 属性，默认从库根目录开始 | 新建、编辑项目和追加记录。独立文件与内联块共用这些功能 |
| [Bases 预设](../demo/Research%20Threads.base) | 先经过 Base 的筛选和排序，再识别项目主笔记 | 可编辑直接关联的项目笔记。项目目录用于新建路径，展示范围请在 Base 中筛选 |
| Dataview 查询 | TABLE 或简单 LIST，需启用 Dataview。按返回列映射 | 只读。编辑器预览也只读 |

**主笔记**有三种模式。`auto` 只取符合 `type` 的笔记。同一项目目录下有匹配的 README 和同目录名笔记时，优先显示 README。`readme` 只取 README，允许缺少 type，仍排除明确不匹配的类型。`typed` 显示所有匹配 type 的笔记。指定的项目模板不会作为目录型项目出现。

如果暂时没有任何项目，可选择 **＋ 新项目**。默认创建 `项目名/README.md`。在「项目文件管理」选择单篇笔记可直接创建 `项目名.md`。父目录必须存在。新建操作检查同名冲突。使用[模板](../demo/Templates/Research%20Project.md)时会保留模板正文、替换正文中的 `{{title}}`，再写入项目类型和选定的属性。不会执行模板脚本。

## 状态、阶段与恢复点

用三个问题决定填什么。状态便于批量筛选。阶段解释当前停在哪里。恢复点给下次打开笔记时的自己留一个可以直接执行的动作。

| status | 何时选 | stage 示例 | resume 示例 |
| --- | --- | --- | --- |
| `active` | 正持续投入 | 写初稿，缺实验图 | 把第 4 组曲线插入结果段 |
| `secondary` | 有空就做，仍可推进 | 验证中，还缺一组随机种子 | 用种子 42 再跑一次短窗口 |
| `waiting` | 依赖外部结果 | 等合作者确认观察区间 | 收到回复后重算表 2 |
| `paused` | 主动暂停 | 被返修打断，推导停在第 6 步 | 打开推导笔记，展开第 6 步 |
| `incubating` | 设想尚在酝酿 | 待实施，尚未找到最小反例 | 先构造一个二元信源 |
| `archived` | 已结束或决定不再推进 | 返修稿已接收 | 可留空 |

状态图标同时出现在标签、卡片和编辑面板。旧笔记的 `pause` 会按 `paused` 显示，显式配置的自定义状态优先。已有的 `statusTabs` 保持原顺序，想看到低频线程请把 `secondary` 加入标签。阶段支持任意单行文字，原有 `stages` 设置用作快捷填入和显示名。下拉框提供当前数据中出现过的阶段，也可以搜索阶段中的几个字。

![点击阶段后的输入框与快捷建议](screenshots/stage-editor.png)

## 一个目录里放几条线

1. 在「新建组件 → 科研线程」中填写项目目录和可选收件箱路径。演示库使用以下配置。请按自己的库修改路径，收件箱留空即可停用额外来源。
2. 选择「新项目 → 收件箱单篇」即可直接保存到收件箱。已有笔记只需设置 `type: project`。收件箱含子目录，始终要求类型匹配，即使主目录选择了仅 README。普通摘录不会进入列表。
3. 在项目卡片上点「… → 同目录新建线程」。例如主笔记是 `窗口更新规则/README.md`，分支是 `窗口更新规则/递推实现.md`。各自独立记录状态、恢复点、随记和里程碑。用「全部目录」切换到这个目录即可只看同级笔记。仅 README 模式下请先切换到 `auto` 或 `typed` 再创建普通分支。
4. 跨目录时，可用「关联其他文件」链接另一篇主笔记。需要把收件箱线程归入项目时，用 Obsidian 的移动文件命令移动原笔记，再刷新组件。插件不会批量改名、移动笔记或生成目录索引。

```viewkit
{"version":1,"type":"collection","preset":"research","folder":"1 Projects/Demo","inboxFolder":"Inbox","columns":2}
```

目录来源只遍历一次重叠的目录树。找不到可选收件箱时会提示路径问题，主目录仍可浏览。Bases 必须在[原生筛选条件](../demo/Research%20Threads.base)中同时包含两个目录，新增配置不会扩大 Bases 已返回的结果。DQL 自行决定查询范围，保持只读。

## 映射已有属性

在「科研字段与快捷入口」或原生视图的 **Research fields** 修改。比如旧项目用 status 记录一整句进展，用 threadStatus 保存阶段性状态，可先试下面的配置。

```viewkit
{
  "version": 1,
  "type": "collection",
  "preset": "research",
  "folder": "1 Projects/Demo",
  "fields": { "summary": "intro", "status": "threadStatus", "progress": "status", "domains": "group" },
  "statuses": "active=推进中:green,waiting=待反馈:orange",
  "stages": "modeling=建模,validating=验证",
  "statusTabs": "active,waiting",
  "initialStatus": "all",
  "columns": 2
}
```

字段缺失时卡片可能留空。切换映射只改变读写位置，不搬移已有数据。

| 默认属性 | 用途 |
| --- | --- |
| title、summary、progress | 标题、研究问题、进展。README 缺标题时用上级目录名 |
| status、stage、domains | 状态、阶段、领域。状态与阶段保留未识别值，领域支持列表 |
| resume | 新建时填写初始动作。旧属性名为 remind 时设置 `"fields":{"resume":"remind"}`。铅笔追加到正文 |
| workspace、repository、notes、draft、slides | 工作区、仓库、笔记、文稿与演示链接。额外入口可写 `PDF=pdf, Code=code` |
| checkpoint、deadline、icon、color | 复盘与截止日期、Lucide 图标、主题色或十六进制色值 |

**普通属性编辑会写回笔记。** 点状态、阶段或「… → 项目属性」后保存，只更新变更的映射字段。公式、文件属性、保留名称、重复映射和不兼容的复杂数据只读。若其他窗口已修改同一字段，请先复制草稿，刷新后再编辑。项目切换、移动或删除后请重新打开组件。

## 正文与文件关联

下面是可由用户直接维护的正文格式。设置 `logHeading` 可改随记的二级标题。未设置时也能识别 `Memos` 和 `Research Log`。卡片分别显示最新随记和最近一条明确的「继续」动作。没有「继续」时使用映射的恢复点属性。只记随记不会清除动作，铅笔也不会覆盖旧记录或改写属性。

```markdown
## 研究记录

- 2026-12-19 16:20 · 核对了第 5 步的更新结果。
  - 继续：打开 [[逐步推导]]，检查第 6 步。

## 里程碑

- [x] 2026-12-19 · 完成第一轮对照。

## 相关文件

- [[1 Projects/Demo/窗口长度与跟踪误差]]
```

- 追加会写入对应二级标题下。标题不存在时在文末新建。遇到重复目标标题、未闭合代码块或文件在编辑期间变化时会中止写入。
- README 或目录同名主笔记默认汇总目录及子目录中的文件。普通分支和收件箱笔记仅展示 notes 属性与正文中显式关联的文件。可在「项目文件管理」切换为仅同级或仅手动关联。
- 关联其他文件时才加载库内文件名供搜索，每页 40 项。取消勾选只移除唯一且独立的列表双链。含别名、注释、重复或附加说明的链接请直接在 Markdown 中维护。插件不会删除目标文件。
- 库内路径和 HTTP(S) 链接按需打开。为避免将笔记中的字符串直接传给操作系统，桌面端的库外工作区路径提供复制按钮，移动端隐藏。

## 只读查询示例

在查询框中输入以下 DQL，再点击 **运行查询预览**。保留 TABLE 自带的文件列便于点击项目标题。查询只显示返回的字段，正文随记不会额外加载。

```dataview
TABLE title, summary, status, stage, progress, resume, domains
FROM "1 Projects/Demo"
WHERE type = "project"
SORT file.name ASC
```

[手机布局](screenshots/light-phone-threads.png) · [暗色主题](screenshots/dark-threads.png) · [原生集合](Bases.md)
