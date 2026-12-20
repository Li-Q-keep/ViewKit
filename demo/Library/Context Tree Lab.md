---
title: "ContextTree-RL"
description: "上下文树与序列预测"
category: "Projects"
topic: "Sequential Prediction"
status: "Learning"
year: 2026
rank: 4
icon: "git-fork"
color: "#a07e45"
cover: "Covers/tree.svg"
pdf: "https://www.cs.cmu.edu/~aarti/Class/10704_Fall16/CTW.pdf"
source: "https://doi.org/10.1109/18.382012"
---

## 工作笔记

用 `010101001010` 做一个小实验。比较只看最后一位和查看最近三位两种预测方式，观察一次相位改变需要多久才能被识别。

| 记录项 | 目的 |
| --- | --- |
| 上下文长度 | 区分不同历史窗口 |
| 下一位预测概率 | 检查遇到罕见上下文时的表现 |
| 累计对数损失 | 与 [[Online Learning|在线预测]] 的基准对照 |

先阅读 [[Context Tree Weighting]]，再讨论如何将观测与动作分别编码。

---

[[Research Library|返回资料库]]　·　[[Research Workspace|回到工作台]]
