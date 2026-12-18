# 备选题目 3：AI API 账单日志解析与缓存省钱计算器

## 核心场景
读取你平时调用大模型保存下来的 JSONL 日志文件（每行包含 `model`、`input_tokens`、`cached_tokens`、`output_tokens`），按单价表汇总总费用、缓存命中率，并对比“假如完全没命中缓存会多花多少钱”。

## 建议最小 v0
- 纯 Node CLI，输入本地 `.jsonl` 样例，输出 Markdown 表格或 JSON 报告；
- 重点测试对跨厂商字段（`cached_tokens` vs `prompt_cache_hit_tokens`）的兼容归一化。
