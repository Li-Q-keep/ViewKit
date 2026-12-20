---
title: "Source Coding"
kind: Map
topic: 基础理论
date: 2026-11-28
---

假设一个字母表中 A、B、C 的概率分别为 1/2、1/4、1/4。可以给最常见的符号更短的码字。

| 符号 | 码字 | 长度 |
| --- | --- | --- |
| A | 0 | 1 |
| B | 10 | 2 |
| C | 11 | 2 |

各码字都不是其他码字的前缀。因此从左向右读 `01011`，可以依次解出 ABC。平均码长是 1.5 比特，恰好等于这组概率对应的熵。

[[Universal Coding|未知分布]]　·　[[Rate Distortion|允许失真]]　·　[[Channel Coding|信道传输]]

---

[[Information Theory|返回信息论地图]]
