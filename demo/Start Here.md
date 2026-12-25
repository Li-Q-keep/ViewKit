从 [[Research Workspace|研究工作台]] 进入演示库。若看见原始代码块，切换到阅读视图，或在实时预览中把光标移到代码块外。

主示例只需要启用核心插件 **Bases** 和社区插件 **ViewKit**。已安装 Dataview 的读者还可以打开 [[Dataview Examples|可选查询示例]]，试用 TABLE、LIST 和按日期汇总的热力图。

## 试用路线

打开 [[Flow and List|图文流程与列表]]，试着修改步骤、添加并排对比块，再从库内选一张缩略图。

打开 [[Research Threads|科研线程]]，对照 [[Research Threads.base|Bases 预设]] 和 [[Research Threads.view|独立组件]]。在演示库内试写随记、调整阶段、关联文件。保存后打开对应的 Markdown 项目笔记核对变化。

在 [[Library Details.base|九列资料库]] 中切换 List、Cards 和 Gallery。List 的属性名只在表头出现一次。卡片里悬停或在触屏上轻点年份等普通值可查看属性名。窄窗可以左右滑动列表，表头会与数据同步移动。

打开 [[Selected Properties.base|自选属性列表]]，对照「属性」菜单与列表中的文件名、slides、status、title、year。勾选 topic 或 cover 会添加对应列。空值显示为短横线。切换布局时使用同一组属性。

观察文件名前的彩色图标。即使没有勾选 icon 或 color，**Title icons** 也会读取图标和配色。想让列表更简洁，可以将 **List headers** 设为 **Hide**。想复现固定列表，在「属性」中依次选 title、status、description 即可。

想先做一个精简列表，可以直接打开 [[Focus List.base#Essentials|三字段列表]]。点右上角「属性」，勾选 `status` 观察状态列出现，再取消勾选。拖动 `description` 调整简介位置。切到 **Details** 则可查看带显示名的属性和公式结果。两个视图都使用同一个 Library 文件夹。

1. 打开 [[Research Library|研究资料库]]，输入 `预测`。清空关键词，切换 Gallery、Cards 和 List，对比同一批笔记的不同呈现。
2. 在 [[Information Theory|信息论地图]] 中展开 **Universal Source Coding**，从一个问题进入相关论文。
3. 在 [[Citation Key|引文索引]] 中展开 **Willems1995CTW**，查看一条引文如何连接论文、实验和外部原文。

## 修改一张卡片

打开 [[Mean Field Age|MF+index 的工作笔记]]，把属性 `status` 从 `Draft` 改为 `Review`，再回到工作台查看项目卡片。项目区和资料库共享 `Library` 文件夹里的笔记。

## 复用一个组件

在 `Views` 文件夹里打开 `Library.view`，用参数编辑器修改卡片。将下面三行复制到另一篇笔记，即可复用同一组导航。

~~~~text
```viewkit
path: Views/Library.view
```
~~~~

工作台的三个数字保存在 `Overview.view`，是演示库创建时的快照。下方热力图采用 `Activity.view` 中模拟的 36 周笔记更新次数。PDF、Slides 和 Source 等外部链接只在点击时打开。

## 直接保存在笔记中

打开 [[Inline Components|内联组件示例]]，体验无需单独文件的导航网格和查询指标。点击左侧网格按钮新建组件。单篇使用可直接插入或复制，多篇共享同一份配置时再选择独立文件。图标选择器可搜索中英文关键词，颜色可点选色板。
