点击组件右上角的设置图标编辑图文行，在流程式和列表式之间切换。点标题打开相关笔记。

```viewkit
{"version":1,"type":"flow","heading":"窗口长度如何影响跟踪误差？","icon":"workflow","items":[{"title":"固定观测序列","description":"第 5 步起，信号的均值从 0 变成 1。","caption":"两组实验共用同一条序列","icon":"sliders-horizontal","color":"blue","background":true,"link":"窗口长度与跟踪误差"},{"title":"短窗口","description":"记录均值突变后的响应速度。","caption":"窗口长度 2","icon":"activity","color":"green","background":true,"compare":{"title":"长窗口","description":"记录稳定区间内的估计波动。","caption":"窗口长度 4","icon":"waves","color":"purple","background":true}},{"title":"核对误差","description":"分别比较切换前后两个区间，检查递推与直接求和的结果是否一致。","caption":"下一步 · 补一组带噪声的对照","icon":"list-checks","color":"orange","link":"切换点对照实验"}]}
```

```viewkit
{"version":1,"type":"flow","variant":"list","heading":"延伸阅读","icon":"book-open","items":[{"title":"在线学习与累积损失","description":"每次预测后，如何衡量相对于最优固定策略的损失？","caption":"技术笔记 · 序列预测","image":"Covers/trajectory.svg","link":"Library/Online Learning"},{"title":"上下文树加权","description":"把多个上下文长度的预测组合成一个概率估计。","caption":"论文 · Willems, Shtarkov & Tjalkens, 1995","image":"Covers/tree.svg","link":"Library/Context Tree Weighting"}]}
```
