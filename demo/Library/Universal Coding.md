---
title: "通用信源编码"
description: "未知分布下的压缩与冗余"
category: "Knowledge"
topic: "Information Theory"
status: "Map"
year: 2016
rank: 1
icon: "book-open"
color: "#527eac"
cover: "Covers/divergence.svg"
pdf: "https://ocw.mit.edu/courses/6-441-information-theory-spring-2016/5d8f16adc3385c9ff2975b121bd620e4_MIT6_441S16_course_notes.pdf"
source: "https://ocw.mit.edu/courses/6-441-information-theory-spring-2016/resources/mit6_441s16_chapter_9/"
---

已知硬币正面概率时，可以按真实分布给每个序列分配码长。若先不知道偏置，编码器和解码器就要约定一个能同时照顾多种偏置的分布。

## 从一枚硬币开始

用 `001001` 做例子。逐位读取时，记录到目前为止零和一出现的次数。给两种符号各加半个计数，再归一化，便得到下一位的 Krichevsky–Trofimov 预测。

## 延伸

- [[Minimax Renyi Redundancy|冗余的度量]] 讨论如何衡量长码字的代价。
- [[Context Tree Weighting|上下文树加权]] 把同样的预测规则用到不同的历史片段里。

[MIT 6.441 · Universal compression](https://ocw.mit.edu/courses/6-441-information-theory-spring-2016/resources/mit6_441s16_chapter_9/)

---

[[Research Library|返回资料库]]　·　[[Research Workspace|回到工作台]]
