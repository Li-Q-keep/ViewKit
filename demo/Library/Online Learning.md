---
title: "信息论与在线学习"
description: "从序列码长到累计预测损失"
category: "Knowledge"
topic: "Online Learning"
status: "Insight"
year: 2012
rank: 2
icon: "network"
color: "#39856d"
cover: "Covers/trajectory.svg"
slides: "https://simons.berkeley.edu/sites/default/files/docs/5318/slides.pdf"
source: "https://proceedings.mlr.press/v22/orabona12.html"
pdf: "https://cesa-bianchi.di.unimi.it/Pubblicazioni/274_paper.pdf"
---

每次观察新符号前先报出概率。若给实际出现的符号分配的概率是 1/4，这次的对数损失就是 2 比特。把每一步相加，得到该序列在预测模型下的理想码长。

## 一个比较方法

在同一条序列上分别运行两个预测器。每一步记录二者的损失差，再画出累计差。折线向上，说明这一段第一个预测器付出了更多代价。

- 试验记录见 [[Context Tree Lab]]。
- 进一步阅读 [Beyond Logarithmic Bounds in Online Learning](https://proceedings.mlr.press/v22/orabona12.html)。

---

[[Research Library|返回资料库]]　·　[[Research Workspace|回到工作台]]
