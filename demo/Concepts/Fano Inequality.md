---
title: "Fano Inequality"
kind: Insight
topic: 统计推断
date: 2026-12-09
---

有 $M$ 个候选消息，观察到 $Y$ 后猜出一个消息。若再告诉你猜测是否正确，猜对时原消息已知，猜错时最多还剩 $M-1$ 种可能。

由此得到 Fano 不等式。令 $P_e$ 表示判错概率，$h_2$ 表示二元熵函数，对于 $M\ge 2$ 有

$$
H(X\mid Y)\le h_2(P_e)+P_e\log_2(M-1).
$$

当 $M=2$ 时，猜错就能确定另一个候选消息，右侧的第二项为零。

[[Channel Coding|重复码例子]]　·　[[Hypothesis Testing|二元检验]]

---

[[Information Theory|返回信息论地图]]
