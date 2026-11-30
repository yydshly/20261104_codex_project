# rederive · 开源代码库设计决策研究

> rederive 是一个开源编码助手 Skill。它把陌生代码库里的架构决策变成逐步推导的练习，帮助你讲清楚方案解决了什么问题、为什么成立，以及能不能用到自己的项目。

[上游仓库](https://github.com/EricJujianZou/rederive) · [图片导览](#图片导览) · [一轮练习](#一轮练习) · [工作方式](#工作方式) · [返回研究索引](../../README.md#研究索引)

## 图片导览

![rederive 研究引导图，包含仓库分析、决策地图、Express 官方示例、AI 短片试用设想与设计案例沉淀](assets/rederive-research.png)

图中间的决策地图连接源码研究与对话练习。同一份地图可供后续练习使用，选出来的设计经验也可以继续做跨项目比较。

## 一轮练习

**Express 是上游给出的示例。** 先设想用一个函数接收所有请求，再考虑如何复用鉴权、怎样让不同路由组合各自需要的步骤。你会逐步推导出按路由组合的中间件链，最后回到代码查看对应实现。[上游对话示例](https://github.com/EricJujianZou/rederive/blob/f8f4629de73a04ba23f40fe4659b629364fa47e9/README.md#a-session)

**AI 短片是我们的试用设想。** 重做第二个镜头后，其余已审核画面应继续复用。如果第二个镜头变长，后续时间轴、字幕和最终合成需要更新。这个问题适合研究「上游产物变化时，哪些下游结果应重算」，然后比较不同工作流对依赖关系的处理。

## 工作方式

1. **读仓库。** 脚本列出代码入口、模块依赖和可能涉及设计变化的提交。编码助手结合项目文档、代码和关键差异提炼设计问题。
2. **写决策地图。** `.rederive/map.md` 通常收录 5–10 个决策，记录问题、按顺序加入的约束、方案取舍和可定位的源码证据。
3. **逐步推导。** 先由你提出方案，助手每回合加一条约束，指出这个条件会让当前方案在哪里遇到问题。做完后可查看对应的文件、符号和可用的提交线索。`.rederive/log.md` 保留进度和卡点。[Skill 规则](https://github.com/EricJujianZou/rederive/blob/f8f4629de73a04ba23f40fe4659b629364fa47e9/skills/rederive/SKILL.md#3-build-the-map) · [历史分析脚本](https://github.com/EricJujianZou/rederive/blob/f8f4629de73a04ba23f40fe4659b629364fa47e9/skills/rederive/scripts/history.sh) · [结构分析脚本](https://github.com/EricJujianZou/rederive/blob/f8f4629de73a04ba23f40fe4659b629364fa47e9/skills/rederive/scripts/structure.py)

## 怎样用到自己的研究

先筛选与你当前问题相关的库，再挑一两个值得深入的决策做推导。它也适合复盘自己用 AI 写过的项目，补齐对关键实现的理解。可以从 Express 示例或一个本地仓库开始，上游 README 提供面向编码助手的安装和调用方式。[上游使用说明](https://github.com/EricJujianZou/rederive/blob/f8f4629de73a04ba23f40fe4659b629364fa47e9/README.md#install)

推导完成后，把可迁移的做法按**设计问题**存入研究案例库。每条记录保留**问题、关键约束、方案与代价、适用场景、源码出处**。遇到类似问题时，可以对照不同项目的实现，判断哪一套条件和自己的项目相符。

## 研究范围

本次核对了公开 README、Skill 规则、两个辅助脚本和上游 Express 示例。源码可以核对实现，作者动机以文档或提交记录为证。AI 短片场景待实际试用。[核对版本 `f8f4629`](https://github.com/EricJujianZou/rederive/commit/f8f4629de73a04ba23f40fe4659b629364fa47e9) · [上游 MIT 许可证](https://github.com/EricJujianZou/rederive/blob/f8f4629de73a04ba23f40fe4659b629364fa47e9/LICENSE)
