---
title: "Context-Tree Weighting"
description: "Willems, Shtarkov & Tjalkens · 1995"
category: "Papers"
topic: "Prediction"
status: "Read"
year: 1995
rank: 9
icon: "file-text"
color: "#77679d"
cover: "Covers/branches.svg"
pdf: "https://www.cs.cmu.edu/~aarti/Class/10704_Fall16/CTW.pdf"
source: "https://doi.org/10.1109/18.382012"
---

## The context-tree weighting method · Basic properties

一段短历史拥有更多样本，一段长历史可能保留更有用的线索。上下文树加权在每个节点比较停留于当前模型和继续细分历史这两种解释。

## 复现提示

先画一棵深度为 2 的二叉树。每次读取一个比特，标记从根节点到对应上下文的路径，再自底向上更新权重。见 [[Context Tree Lab|实验记录]]。

[期刊原文](https://doi.org/10.1109/18.382012) · [课程存档](https://www.cs.cmu.edu/~aarti/Class/10704_Fall16/CTW.pdf)

---

[[Research Library|返回资料库]]　·　[[Research Workspace|回到工作台]]
