---
title: "KL Divergence"
kind: Insight
topic: 信息度量
date: 2026-11-25
---

模型 $Q$ 预测下一枚硬币出现正面的概率是 1/4，但实际硬币是公平的。用这个模型给结果分配理想码长，平均会比知道真实分布多用多少比特？

$$
D(P\parallel Q)=\sum_x P(x)\log_2\frac{P(x)}{Q(x)}.
$$

代入 $P=(1/2,1/2)$ 和 $Q=(1/4,3/4)$，得到 $\tfrac12\log_2(4/3)$，约为 0.208 比特。交换两个分布后，平均时使用的权重也随之改变。

[[Universal Coding|模型未知时如何编码]]　·　[[Hypothesis Testing|比较两种模型]]

---

[[Information Theory|返回信息论地图]]
