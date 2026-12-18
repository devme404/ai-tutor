import { execFileSync } from 'node:child_process';
import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

interface PresetSample {
  id: string;
  label: string;
  language: string;
  text: string;
}

const SAMPLES: PresetSample[] = [
  {
    id: 'en-doc',
    label: '纯英文技术文档',
    language: 'en',
    text: 'Prompt caching stores KV tensors of identical request prefixes across turns, cutting prefill latency and input token cost when static instructions stay ahead of dynamic user queries.',
  },
  {
    id: 'zh-spec',
    label: '纯中文工程需求',
    language: 'zh',
    text: '我们需要在前端静态网页里实现一个离线回放轨迹查看器，支持逐轮展开工具调用参数与累计费用，并在第四轮检测到代码越修越乱时弹出上下文止损提示。',
  },
  {
    id: 'ts-code',
    label: '带缩进的 TypeScript 代码',
    language: 'typescript',
    text: `export async function retryWithBackoff<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, 200 * 2 ** attempt));
    }
  }
  throw new Error('unreachable');
}`,
  },
  {
    id: 'mixed-logs',
    label: '混合报错日志与数字 ID',
    language: 'logs',
    text: '[2026-12-17T08:55:12.408Z] ERROR req_98421034812: ECONNRESET 192.168.104.22:5432 user_id=774019283 retry_count=4 latency=3842ms',
  },
];

function tokenizeWithTiktoken(samples: PresetSample[]) {
  const pyCode = `
import json, sys, tiktoken
samples = json.loads(sys.stdin.read())
encs = {
  "o200k_base": tiktoken.get_encoding("o200k_base"),
  "cl100k_base": tiktoken.get_encoding("cl100k_base"),
}
out = {}
for s in samples:
  out[s["id"]] = {}
  for name, enc in encs.items():
    ids = enc.encode(s["text"])
    pieces = [enc.decode_single_token_bytes(i).decode("utf-8", errors="replace") for i in ids]
    out[s["id"]][name] = {
      "token_count": len(ids),
      "token_ids": ids,
      "pieces": pieces,
    }
print(json.dumps(out, ensure_ascii=False))
`;
  const stdout = execFileSync(
    'uv',
    ['run', '--with', 'tiktoken', 'python3', '-c', pyCode],
    {
      input: JSON.stringify(samples),
      encoding: 'utf8',
    },
  );
  // uv may emit status lines on stderr; stdout is pure JSON
  return JSON.parse(stdout.trim()) as Record<
    string,
    Record<string, { token_count: number; token_ids: number[]; pieces: string[] }>
  >;
}

async function measureDeepSeekTokens(text: string): Promise<number> {
  const res = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 4,
    messages: [{ role: 'user', content: text }],
  });
  return res.normalized_usage.input_tokens;
}

async function main() {
  console.log('Running Exp 01: Tokenizer & MoE/KV Cache calibration...');
  const tiktokenResults = tokenizeWithTiktoken(SAMPLES);
  const baselineTokens = await measureDeepSeekTokens('');

  const samplesOut = [];
  for (const s of SAMPLES) {
    const withTextTokens = await measureDeepSeekTokens(s.text);
    const dsApproxTextTokens = Math.max(1, withTextTokens - baselineTokens);
    const o200k = tiktokenResults[s.id].o200k_base;
    const cl100k = tiktokenResults[s.id].cl100k_base;

    samplesOut.push({
      id: s.id,
      label: s.label,
      language: s.language,
      text: s.text,
      char_count: s.text.length,
      tokenizers: {
        o200k_base: {
          label: 'GPT-4o / o200k_base (多语言高效词表)',
          ...o200k,
        },
        cl100k_base: {
          label: '旧代 GPT-4 / cl100k_base (中文切分较碎)',
          ...cl100k,
        },
        deepseek_flash_measured: {
          label: 'DeepSeek-V4.1-Flash 实测输入净增量',
          token_count: dsApproxTextTokens,
          raw_prompt_tokens_with_wrapper: withTextTokens,
          wrapper_overhead_tokens: baselineTokens,
        },
      },
    });
  }

  const moePresets = [
    {
      id: 'qwen-32b-q4',
      name: '32B Dense (Q4_K_M)',
      architecture: 'dense',
      total_params_b: 32,
      active_params_b: 32,
      bits_per_param: 4.5,
      kv_bytes_per_token_fp16: 262144, // ~256 KB/token (GQA 64 layers)
      default_context_tokens: 32768,
      gpu_vram_gb: 24,
      gpu_bandwidth_gb_s: 1008, // RTX 4090
      notes: '单卡 24GB 4k 上下文轻松跑；拉到 128k 时 KV Cache 直接触发 OOM。',
    },
    {
      id: 'qwen-32b-fp16',
      name: '32B Dense (FP16)',
      architecture: 'dense',
      total_params_b: 32,
      active_params_b: 32,
      bits_per_param: 16,
      kv_bytes_per_token_fp16: 262144,
      default_context_tokens: 8192,
      gpu_vram_gb: 80,
      gpu_bandwidth_gb_s: 2039, // A100 80GB
      notes: '权重即占 ~64GB，消费级单卡完全装不下。',
    },
    {
      id: 'deepseek-v3-moe-q4',
      name: '671B MoE / 37B Active (Q4)',
      architecture: 'moe',
      total_params_b: 671,
      active_params_b: 37,
      bits_per_param: 4.5,
      kv_bytes_per_token_fp16: 70272, // MLA compressed KV (~68.6 KB/token)
      default_context_tokens: 32768,
      gpu_vram_gb: 512,
      gpu_bandwidth_gb_s: 4000,
      notes: '总参数决定 ~377GB 显存门槛，但每 token 只激活 37B 参数，且 MLA 显著压缩 KV Cache。',
    },
    {
      id: 'llama-70b-q4',
      name: '70B Dense (Q4_K_M)',
      architecture: 'dense',
      total_params_b: 70,
      active_params_b: 70,
      bits_per_param: 4.5,
      kv_bytes_per_token_fp16: 327680, // ~320 KB/token
      default_context_tokens: 16384,
      gpu_vram_gb: 48,
      gpu_bandwidth_gb_s: 960,
      notes: '权重 ~39.4GB；48GB 显卡下上下文超过 24k 即被 KV Cache 撑爆。',
    },
  ];

  writeFixture('01-tokenizer-moe.json', {
    recorded_at: RECORDED_AT,
    samples: samplesOut,
    moe_kv_presets: moePresets,
    kv_formula_notes:
      'Weight GB ≈ (total_params_b * bits_per_param) / 8; KV Cache GB ≈ (context_tokens * kv_bytes_per_token_fp16) / 1024^3',
  });
  console.log('Saved site/src/fixtures/01-tokenizer-moe.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
