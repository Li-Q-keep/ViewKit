---
title: "Rate-Distortion Theory"
kind: Thought
topic: 研究专题
date: 2026-12-06
---

对独立同分布的公平比特流做有损压缩，用输出与原序列不同的位置占比衡量失真。若接收端总是输出 0，即便不传任何内容，平均失真也只有 1/2。

## 两个端点

- 要求无失真时，平均每个源符号需要 1 比特。
- 容许 1/2 的平均失真时，所需码率可以降到 0。

中间情形更有意思。若只允许 1/10 的错误，按固定位置抽样发送，和按整段序列选择最接近的重构，谁更节省比特？

[[Source Coding|回到无损编码]]　·　[[Entropy and Mutual Information|信息度量]]

---

[[Information Theory|返回信息论地图]]
