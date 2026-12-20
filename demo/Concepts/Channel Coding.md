---
title: "Channel Coding"
kind: Map
topic: 基础理论
date: 2026-12-01
---

重复发送三次同一个比特，收到后按多数表决。若每次传输都以概率 $p$ 独立翻转，那么至少有两次出错才会判错。

$$
P_e=3p^2(1-p)+p^3.
$$

取 $p=0.1$，多数表决的错误概率为 0.028。代价是每次使用信道只传递三分之一个信息比特。

[[Fano Inequality|错误概率能有多低]]　·　[[Source Coding|压缩与冗余]]

---

[[Information Theory|返回信息论地图]]
