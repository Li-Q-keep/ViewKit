---
title: "Entropy & Mutual Information"
kind: Insight
topic: 信息度量
date: 2026-11-20
---

在四张不同的等可能卡片里抽一张。猜中是哪一张需要 2 比特。若先告诉你它在上面两张里还是在下面两张里，就只需再问一次。

## 信息增益

用 $X$ 表示卡片，用 $Y$ 表示第一次回答。平均来看，知道 $Y$ 带来的不确定性下降是

$$
I(X;Y)=H(X)-H(X\mid Y).
$$

这里从 2 比特降到 1 比特，因此互信息为 1 比特。若第一次回答与卡片独立，互信息便为 0。

[[Entropy Slides|课堂练习]]　·　[[KL Divergence|信息散度]]

---

[[Information Theory|返回信息论地图]]
