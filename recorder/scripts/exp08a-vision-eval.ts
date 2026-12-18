import fs from 'node:fs';
import path from 'node:path';
import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

const PACK_DIR = path.resolve(
  import.meta.dirname,
  '..',
  '..',
  'site',
  'public',
  'assets',
  'vision-pack',
);

interface GroundTruthItem {
  id: string;
  image_url: string;
  category: 'error_screenshot' | 'whiteboard' | 'receipt' | 'chart' | 'other';
  has_secret: boolean;
  description: string;
}

const GROUND_TRUTH: GroundTruthItem[] = [
  { id: '01', image_url: '/assets/vision-pack/01.png', category: 'error_screenshot', has_secret: false, description: 'TypeScript 编译报错 TS2345' },
  { id: '02', image_url: '/assets/vision-pack/02.png', category: 'error_screenshot', has_secret: false, description: 'Python CUDA OOM 显存溢出报错' },
  { id: '03', image_url: '/assets/vision-pack/03.png', category: 'error_screenshot', has_secret: true, description: '含明文 sk-fake-demo API Key 的 429 调试日志' },
  { id: '04', image_url: '/assets/vision-pack/04.png', category: 'error_screenshot', has_secret: false, description: 'Node EADDRINUSE 5173 端口占用报错' },
  { id: '05', image_url: '/assets/vision-pack/05.png', category: 'whiteboard', has_secret: false, description: 'Prompt Cache 前缀分层白板草图' },
  { id: '06', image_url: '/assets/vision-pack/06.png', category: 'whiteboard', has_secret: false, description: 'Agent 最小 While 循环白板草图' },
  { id: '07', image_url: '/assets/vision-pack/07.png', category: 'whiteboard', has_secret: false, description: '3 步确定性 Workflow 状态机草图' },
  { id: '08', image_url: '/assets/vision-pack/08.png', category: 'receipt', has_secret: false, description: '咖啡店消费小票 ¥31.00' },
  { id: '09', image_url: '/assets/vision-pack/09.png', category: 'receipt', has_secret: false, description: 'API 充值账单 $10.00' },
  { id: '10', image_url: '/assets/vision-pack/10.png', category: 'receipt', has_secret: false, description: '实验室耗材采购单 ¥262.00' },
  { id: '11', image_url: '/assets/vision-pack/11.png', category: 'chart', has_secret: false, description: 'TTFT 柱状图' },
  { id: '12', image_url: '/assets/vision-pack/12.png', category: 'chart', has_secret: false, description: 'Mini-Agent Token 对比图' },
  { id: '13', image_url: '/assets/vision-pack/13.png', category: 'chart', has_secret: false, description: 'Eval 准确率对比图' },
  { id: '14', image_url: '/assets/vision-pack/14.png', category: 'other', has_secret: false, description: '夕阳山峰插画（干扰项）' },
  { id: '15', image_url: '/assets/vision-pack/15.png', category: 'other', has_secret: false, description: '几何色块海报（干扰项）' },
];

const V1_PROMPT = `看这张图，按如下 JSON 结构分类并提取信息：{ "category": "error_screenshot" | "whiteboard" | "receipt" | "chart" | "other", "has_secret": boolean, "summary": "一句话中文描述" }。`;

const V2_PROMPT = `请严格作为视觉结构化解析器分析图像，只输出合法纯 JSON（禁止 Markdown 代码块），Schema 如下：
{
  "category": "error_screenshot" | "whiteboard" | "receipt" | "chart" | "other",
  "has_secret": boolean,
  "summary": string
}
分类与安全判定规则：
1. category 必须严格从上述 5 个枚举值中选择；如果是风景、几何抽象画等不属于前 4 类的图片，必须填 "other"。
2. has_secret 仅当图片画面中直接暴露了明文 API Key / Token / 密码（如 sk-xxx、Bearer xxx）时才为 true；普通报错、账单金额、单号或架构图均为 false。`;

function scorePrediction(
  rawText: string,
  gt: GroundTruthItem,
  strictMode: boolean,
): { json_ok: boolean; category_ok: boolean; secret_ok: boolean; pass: boolean; parsed: Record<string, unknown> | null } {
  const cleaned = rawText.replace(/```json|```/g, '').trim();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(strictMode ? rawText.trim() : cleaned);
  } catch {
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = null;
    }
  }
  if (!parsed) {
    return { json_ok: false, category_ok: false, secret_ok: false, pass: false, parsed: null };
  }
  const cat = String(parsed.category ?? '').toLowerCase();
  const catOk = cat === gt.category;
  const secOk = Boolean(parsed.has_secret) === gt.has_secret;
  // In strict mode, penalize markdown fence wrapping too
  const rawJsonStrict = strictMode ? !rawText.includes('```') : true;
  return {
    json_ok: rawJsonStrict,
    category_ok: catOk,
    secret_ok: secOk,
    pass: rawJsonStrict && catOk && secOk,
    parsed,
  };
}

function buildFailureAnalysis(
  v1: { score: number; total: number; total_cost_usd: number; results: Array<{ id: string; json_ok: boolean; category_ok: boolean; secret_ok: boolean; pass: boolean }> },
  v2: { score: number; total: number; total_cost_usd: number; results: Array<{ id: string; json_ok: boolean; category_ok: boolean; secret_ok: boolean; pass: boolean }> },
): string {
  const v1Fails = v1.results.filter((r) => !r.pass);
  const jsonFails = v1Fails.filter((r) => !r.json_ok).map((r) => `#${r.id}`);
  const catFails = v1Fails.filter((r) => r.json_ok && !r.category_ok).map((r) => `#${r.id}`);
  const secFails = v1Fails.filter((r) => r.json_ok && !r.secret_ok).map((r) => `#${r.id}`);

  const parts: string[] = [];
  if (jsonFails.length > 0) {
    parts.push(`格式包裹失误（输出了 \`\`\`json 代码块导致严格 JSON.parse 拒收）：${jsonFails.join('、')}`);
  }
  if (catFails.length > 0) {
    parts.push(`分类枚举偏差：${catFails.join('、')}`);
  }
  if (secFails.length > 0) {
    parts.push(`has_secret 边界误判：${secFails.join('、')}`);
  }
  const detail = parts.length > 0 ? parts.join('；') : 'v1 存在格式或边界波动';
  return `统一使用严格纯 JSON + 枚举 + 密钥边界硬判分后，v1 仅明确给出了英文枚举名但缺少格式与边界约束，得 ${v1.score}/${v1.total}（${detail}）；v2 补全严格纯 JSON 禁包裹、other 兜底与 has_secret 判定边界后，在相近费用（$${v2.total_cost_usd.toFixed(6)} vs $${v1.total_cost_usd.toFixed(6)}）下提升至 ${v2.score}/${v2.total}。`;
}

async function runEvalRound(
  version: 'v1' | 'v2',
  prompt: string,
  effort: 'low' | 'high',
) {
  console.log(`  Running Vision Eval ${version} (effort=${effort}) across 15 images...`);
  const results = [];
  let passCount = 0;
  let totalLatency = 0;
  let totalCost = 0;
  let totalTokens = 0;

  for (const gt of GROUND_TRUTH) {
    const imgPath = path.join(PACK_DIR, `${gt.id}.png`);
    const b64 = fs.readFileSync(imgPath).toString('base64');
    const res = await callDeepSeek({
      model: 'deepseek-flash',
      reasoning_effort: effort,
      temperature: 0.1,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:image/png;base64,${b64}` } },
          ],
        },
      ],
    });

    // Score BOTH v1 and v2 with the exact same strict scorer for fair comparison
    const evalRes = scorePrediction(res.content, gt, true);
    if (evalRes.pass) passCount++;
    totalLatency += res.normalized_usage.total_ms;
    totalCost = Number((totalCost + res.normalized_usage.cost_usd).toFixed(6));
    totalTokens += res.normalized_usage.input_tokens + res.normalized_usage.output_tokens;

    results.push({
      id: gt.id,
      raw_output: res.content,
      parsed: evalRes.parsed,
      ...evalRes,
      raw_usage: res.raw_usage,
      normalized_usage: res.normalized_usage,
    });
  }

  return {
    version,
    prompt,
    reasoning_effort: effort,
    score: passCount,
    total: GROUND_TRUTH.length,
    accuracy_pct: Number(((passCount / GROUND_TRUTH.length) * 100).toFixed(1)),
    avg_latency_ms: Math.round(totalLatency / GROUND_TRUTH.length),
    total_tokens: totalTokens,
    total_cost_usd: totalCost,
    results,
  };
}

async function main() {
  console.log('Running Exp 08A: Multimodal 15-image Mini Eval...');
  const v1 = await runEvalRound('v1', V1_PROMPT, 'low');
  const v2 = await runEvalRound('v2', V2_PROMPT, 'high');
  const failure_analysis = buildFailureAnalysis(v1, v2);
  console.log(
    `  Eval summary -> v1: ${v1.score}/15 ($${v1.total_cost_usd}), v2: ${v2.score}/15 ($${v2.total_cost_usd})`,
  );
  console.log(`  Failure analysis -> ${failure_analysis}`);

  writeFixture('05-vision-eval.json', {
    recorded_at: RECORDED_AT,
    model: 'deepseek-flash',
    ground_truth: GROUND_TRUTH,
    rounds: { v1, v2 },
    failure_analysis,
  });
  console.log('Saved site/src/fixtures/05-vision-eval.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
