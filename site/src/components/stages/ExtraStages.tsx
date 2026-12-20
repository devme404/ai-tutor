import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Cpu,
  FolderCode,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import blindData from '../../fixtures/01-blind-test.json';
import { ALL_LABS, useExploredLabs } from '../../lib/progress.ts';
import { InlineCodeText } from '../InlineCodeText.tsx';
import { PracticalChecklist } from '../PracticalChecklist.tsx';

interface WeekendMapStageProps {
  onJumpChapter?: (slug: string) => void;
}

const WEEKEND_CARDS = [
  { slug: '01-landscape', code: 'EP 01', day: '全景 · 20m', title: '体验与全景：今天的 AI 发展到哪了？', mode: '纯网页', stage: 'note-cli 修 Bug 对比、三元总模型、主流 3 大工具形态与模型阵营' },
  { slug: '02-principles', code: 'EP 02', day: '原理 · 30m', title: 'LLM 原理课：一句话在大脑里的完整旅程', mode: '纯网页', stage: 'BPE/strawberry、Embedding 地图、苹果注意力、自回归接龙与幻觉' },
  { slug: '03-models-eval', code: 'EP 03', day: '选型 · 25m', title: '选型与评测：判断新模型真强假强', mode: '纯网页', stage: '5 维评测法、4 题盲测反转、隐藏思考税与日常路由表' },
  { slug: '04-context-cache', code: 'EP 04', day: '上下文 · 30m', title: 'note-cli 第 1 幕：重发、噪声与缓存', mode: '纯网页', stage: '无状态重发账本、7.1× 噪声膨胀、97.4% 前缀缓存、/compact & /clear' },
  { slug: '05-agent-harness', code: 'EP 05', day: 'Harness · 40m', title: 'note-cli 第 2 幕：循环、MCP 与安全', mode: '纯网页', stage: '10 行护栏省 65%、Pi vs OpenCode 省 57%、L1–L4 阶梯与 GUI 越权' },
  { slug: '06-build-project', code: 'EP 06', day: '实战 · 60-90m', title: 'note-cli 第 3 幕：从 0 到 1 交付', mode: '本地终端', stage: 'Vibe 63.0× 揭晓、SPEC 范例、Windows 避坑、5 轮止损与 30s Diff' },
  { slug: '07-extensions', code: 'EP 07', day: '拓展 · 40m', title: '进阶拓展：本地部署、Eval 与 Workflow', mode: '纯网页', stage: '24GB 显存与 MoE、15 图 Eval、代码画布、状态机与三层坐标系收官' },
];

export function WeekendMapStage({ onJumpChapter }: WeekendMapStageProps) {
  return (
    <div className="not-prose space-y-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <h4 className="text-base font-bold text-stone-900">
              周末实战路线总览（7 集 · 点击模块卡片直达）
            </h4>
            <p className="text-xs text-stone-500">
              EP 01–05 与 EP 07 全部基于实录数据在浏览器内完成，仅 EP 06 需要配置本地 Windows 终端
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            快捷键：Space 播放/暂停 · ← / → 逐拍切换
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {WEEKEND_CARDS.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => onJumpChapter?.(c.slug)}
              className="group flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-left transition hover:border-blue-500 hover:bg-blue-50/40"
            >
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono font-bold text-blue-700">
                    {c.code} · {c.day}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.mode === '本地终端'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-white text-stone-600 ring-1 ring-stone-200'
                    }`}
                  >
                    {c.mode}
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-stone-900 group-hover:text-blue-700">
                  {c.title}
                </div>
                <div className="mt-1.5 text-xs leading-relaxed text-stone-600">{c.stage}</div>
              </div>

              <div className="mt-3 flex items-center gap-1 text-[11px] font-bold text-blue-600 opacity-85 group-hover:opacity-100">
                <span>进入模块</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700">
        <div className="font-bold text-stone-900">课后 15 分钟复盘机制</div>
        <p className="mt-1 leading-relaxed">
          <InlineCodeText text="完成 EP 06 后，把项目目录（含 `git log`）、`SPEC.md`、`AGENTS.md` 与 Agent 对话导出记录发给作者，花 15 分钟一起复盘哪些约束有效、哪一步该果断 `git checkout` 回滚。" />
        </p>
      </div>
    </div>
  );
}

interface EffortQuantStageProps {
  initialEffort?: 'low' | 'high';
  initialMaxTokens?: number;
}

export function EffortQuantStage({
  initialEffort = 'high',
  initialMaxTokens = 350,
}: EffortQuantStageProps = {}) {
  const [effort, setEffort] = useState<'low' | 'high'>(initialEffort);
  const [maxTokens, setMaxTokens] = useState(initialMaxTokens);

  useEffect(() => {
    setEffort(initialEffort);
  }, [initialEffort]);

  useEffect(() => {
    setMaxTokens(initialMaxTokens);
  }, [initialMaxTokens]);
  const q1 = blindData.questions[0];
  const lowResp = q1.responses[0]; // flash low
  const highResp = q1.responses[2]; // flash high
  const cur = effort === 'low' ? lowResp : highResp;

  const neededThink = cur.normalized_usage.reasoning_tokens ?? 195;
  const neededAnswer = Math.max(80, cur.normalized_usage.output_tokens - neededThink);
  const usedThink = Math.min(maxTokens, neededThink);
  const remainingForAnswer = Math.max(0, maxTokens - usedThink);
  const usedAnswer = Math.min(remainingForAnswer, neededAnswer);
  const truncated = maxTokens < neededThink + neededAnswer;
  const emptyAnswer = remainingForAnswer < 20;

  const barScale = Math.max(maxTokens, neededThink + neededAnswer);
  const thinkPct = Math.round((usedThink / barScale) * 100);
  const answerPct = emptyAnswer ? 0 : Math.round((usedAnswer / barScale) * 100);
  const quotaPct = Math.round((maxTokens / barScale) * 100);

  return (
    <div className="not-prose space-y-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              <InlineCodeText text="思考预算与 `max_tokens` 配额实验（`deepseek-flash` low vs. high）" />
            </h4>
            <p className="text-xs text-stone-500">
              <InlineCodeText text="切换档位并拖动 `max_tokens` 配额上限，模拟思考链挤占正式回答触发空响应" />
            </p>
          </div>
          <div className="flex gap-1.5">
            {(['low', 'high'] as const).map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setEffort(lv)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
                  effort === lv
                    ? 'bg-blue-600 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                reasoning_effort: {lv}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
            <div className="text-stone-500">内部思考 Token</div>
            <div className="mt-1 text-xl font-extrabold text-violet-700">
              {cur.normalized_usage.reasoning_tokens ?? 0}t
            </div>
            <div className="text-[11px] text-stone-500">同按输出单价计费</div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
            <div className="text-stone-500">总耗时 / TTFT</div>
            <div className="mt-1 text-xl font-extrabold text-stone-900">
              {(cur.normalized_usage.total_ms / 1000).toFixed(2)}s
            </div>
            <div className="text-[11px] text-stone-500">TTFT {cur.normalized_usage.ttft_ms}ms</div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
            <div className="text-stone-500">单次总费用</div>
            <div className="mt-1 text-xl font-extrabold text-emerald-700">
              ${cur.normalized_usage.cost_usd.toFixed(5)}
            </div>
            <div className="text-[11px] text-stone-500">输出共 {cur.normalized_usage.output_tokens}t</div>
          </div>
        </div>

        {/* Interactive max_tokens Quota Starvation Simulator */}
        <div className="mt-4 space-y-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-stone-900">
              <span className="font-mono">max_tokens = {maxTokens}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                  emptyAnswer
                    ? 'bg-rose-100 text-rose-800'
                    : truncated
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {emptyAnswer
                  ? 'finish_reason: "length"（正文被挤空）'
                  : truncated
                    ? 'finish_reason: "length"（正文截断）'
                    : 'finish_reason: "stop"（完整返回）'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEffort('high');
                  setMaxTokens(350);
                }}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                  effort === 'high' && maxTokens === 350
                    ? 'bg-stone-900 text-white'
                    : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                350 (high) · 触发截断
              </button>
              <button
                type="button"
                onClick={() => setMaxTokens(600)}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                  maxTokens === 600
                    ? 'bg-stone-900 text-white'
                    : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                600 · 正常输出
              </button>
            </div>
          </div>

          <input
            type="range"
            min={150}
            max={800}
            step={25}
            value={maxTokens}
            onChange={(e) => setMaxTokens(Number(e.target.value))}
            className="w-full accent-blue-600"
          />

          {/* Budget Allocation Bar */}
          <div>
            <div className="relative flex h-5 w-full overflow-hidden rounded-lg bg-stone-200/80">
              <div
                style={{ width: `${thinkPct}%` }}
                className="flex items-center justify-center bg-violet-600 font-mono text-[10px] font-bold text-white transition-all"
              >
                {thinkPct > 18 ? `思考 ${usedThink}t` : ''}
              </div>
              {answerPct > 0 && (
                <div
                  style={{ width: `${answerPct}%` }}
                  className="flex items-center justify-center bg-sky-500 font-mono text-[10px] font-bold text-white transition-all"
                >
                  {answerPct > 14 ? `正文 ${usedAnswer}t` : ''}
                </div>
              )}
              <div
                style={{ left: `${quotaPct}%` }}
                className="absolute inset-y-0 w-0.5 bg-rose-600"
                title={`max_tokens 上限: ${maxTokens}`}
              />
            </div>
            <div className="mt-1 flex flex-wrap justify-between font-mono text-[10.5px] text-stone-500">
              <span>紫色=reasoning_tokens（优先占用） · 蓝色=正文剩余配额（{remainingForAnswer}t）</span>
              <span>红线=max_tokens ({maxTokens})</span>
            </div>
          </div>

          {/* Live Simulated API Response Payload */}
          <div className="rounded-lg border border-stone-200 bg-white p-2.5 font-mono text-[11px] leading-relaxed">
            <div className="text-stone-500">
              // 模拟返回摘要（需 {neededThink}t 思考 + {neededAnswer}t 正文）
            </div>
            <div>
              <span className="text-stone-600">finish_reason: </span>
              <span className={truncated ? 'font-bold text-rose-700' : 'font-bold text-emerald-700'}>
                "{truncated ? 'length' : 'stop'}"
              </span>
            </div>
            <div className="mt-0.5 whitespace-pre-wrap break-words text-stone-800">
              <span className="text-stone-600">content: </span>
              {emptyAnswer ? (
                <span className="font-bold text-rose-700">""（思考链耗尽配额，未输出正式回答）</span>
              ) : truncated ? (
                `${cur.content.replace(/\*\*/g, '').slice(0, Math.max(40, remainingForAnswer * 2))}… [配额耗尽截断]`
              ) : (
                cur.content.replace(/\*\*/g, '').split('\n')[0]
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-xs">
          <div className="mb-2 flex items-center gap-1.5 font-bold text-stone-900">
            <Cpu className="h-4 w-4 text-blue-600" />
            开源权重与本地量化边界
          </div>
          <ul className="list-disc space-y-1.5 pl-4 text-stone-700">
            <li>
              <strong>Open Weights 不等于完全开源</strong>：通常只公开权重与推理代码，不公开预训练语料配比与后训练配方。
            </li>
            <li>
              <strong>Q4 量化的实际退化</strong>：虽可将 32B 权重压进 24GB 显存，但在长上下文跨文件召回、严格 JSON 约束与复杂代码修改上精度明显下降。
            </li>
            <li>
              <strong>消费级硬件定位</strong>：适合内网脱敏数据或学习 vLLM/llama.cpp 推理框架，不建议用来替代云端旗舰承担多文件工程任务。
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-xs">
          <div className="mb-2 font-bold text-stone-900">
            课后选看：Karpathy《Deep Dive into LLMs》导读
          </div>
          <ul className="list-disc space-y-1.5 pl-4 text-stone-700">
            <li>
              <strong>可倍速跳过</strong>：前 30 分钟互联网语料抓取与基础字符编码背景。
            </li>
            <li>
              <strong>必看片段 1</strong>：Tokenization 演示（解释字母拼写与字符串反转缺陷）。
            </li>
            <li>
              <strong>必看片段 2</strong>：Pre-training 与 Post-training 分界及幻觉的概率成因。
            </li>
            <li>
              <strong>必看片段 3</strong>：基于结果可验证任务（数学/代码）做强化学习产生自我纠错的过程。
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function runSeededTrials(pPct: number, kMax: number, seed: number) {
  const p = pPct / 100;
  return Array.from({ length: 12 }, (_, idx) => {
    let roundPassed = 0;
    for (let r = 1; r <= kMax; r++) {
      // Deterministic PRNG for stable SSR/first paint; re-seeded on user click
      const x = Math.sin((seed + 1) * 97 + idx * 31 + r * 17) * 10000;
      const roll = x - Math.floor(x);
      if (roll < p) {
        roundPassed = r;
        break;
      }
    }
    return {
      idx: idx + 1,
      singlePass: roundPassed === 1,
      loopPass: roundPassed > 0,
      roundPassed,
    };
  });
}

interface VerifiabilityStageProps {
  initialHasVerify?: boolean;
}

export function VerifiabilityStage({ initialHasVerify = true }: VerifiabilityStageProps = {}) {
  const [hasVerify, setHasVerify] = useState(initialHasVerify);
  const [singleAccPct, setSingleAccPct] = useState(70);
  const [maxRetries, setMaxRetries] = useState(4);
  const [rollSeed, setRollSeed] = useState(1);

  useEffect(() => {
    setHasVerify(initialHasVerify);
  }, [initialHasVerify]);

  const p = singleAccPct / 100;
  const loopSuccessPct = (1 - Math.pow(1 - p, maxRetries)) * 100;
  const trials = runSeededTrials(singleAccPct, maxRetries, rollSeed);
  const singlePassCount = trials.filter((t) => t.singlePass).length;
  const loopPassCount = trials.filter((t) => t.loopPass).length;

  return (
    <div className="not-prose space-y-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              可验证性闭环演示（客观反馈如何收敛模型错误）
            </h4>
            <p className="text-xs text-stone-500">切换有无自动化校验，对比出错后的收敛路径</p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setHasVerify(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                hasVerify ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              有客观校验（tsc + test）
            </button>
            <button
              type="button"
              onClick={() => setHasVerify(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                !hasVerify ? 'bg-rose-600 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              无客观校验（开放主观题）
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-zinc-950 p-4">
          <svg viewBox="0 0 640 120" className="w-full">
            <line
              x1={170}
              y1={46}
              x2={245}
              y2={46}
              stroke={hasVerify ? '#34d399' : '#fb7185'}
              strokeWidth={2.5}
              className="anim-dash-flow"
            />
            <line
              x1={405}
              y1={46}
              x2={475}
              y2={46}
              stroke={hasVerify ? '#34d399' : '#fb7185'}
              strokeWidth={2.5}
              className="anim-dash-flow"
            />
            {hasVerify && (
              <path
                d="M 550 72 Q 320 118 100 72"
                fill="none"
                stroke="#38bdf8"
                strokeWidth={2}
                className="anim-dash-flow"
              />
            )}
            <text x={320} y={108} textAnchor="middle" className="fill-sky-300 text-[10px] font-bold">
              {hasVerify
                ? '将确定性报错拼回上下文 → 模型依据精确行号修正直到通过'
                : '缺乏客观报错信号 → 模型难以自我纠错，容易顺着错误假设继续生成'}
            </text>

            <rect x={15} y={20} width={155} height={52} rx={10} fill="#1e293b" stroke="#60a5fa" strokeWidth={1.8} />
            <text x={92} y={43} textAnchor="middle" className="fill-white text-[11px] font-bold">1. 模型生成输出</text>
            <text x={92} y={59} textAnchor="middle" className="fill-zinc-400 text-[9px]">代码补丁 / JSON</text>

            <rect
              x={245}
              y={20}
              width={160}
              height={52}
              rx={10}
              fill={hasVerify ? '#064e3b' : '#4c0519'}
              stroke={hasVerify ? '#34d399' : '#fb7185'}
              strokeWidth={1.8}
            />
            <text x={325} y={43} textAnchor="middle" className="fill-white text-[11px] font-bold">
              {hasVerify ? '2. 确定性机器校验' : '2. 缺失自动化校验'}
            </text>
            <text x={325} y={59} textAnchor="middle" className="fill-zinc-300 text-[9px]">
              {hasVerify ? 'tsc / node --test / Edge' : '依赖人工逐行判断'}
            </text>

            <rect
              x={475}
              y={20}
              width={150}
              height={52}
              rx={10}
              fill={hasVerify ? '#065f46' : '#3f1d2b'}
              stroke={hasVerify ? '#10b981' : '#f43f5e'}
              strokeWidth={1.8}
            />
            <text x={550} y={43} textAnchor="middle" className="fill-white text-[11px] font-bold">
              {hasVerify ? '3. 可回归交付' : '3. 缺陷累积'}
            </text>
            <text x={550} y={59} textAnchor="middle" className="fill-zinc-300 text-[9px]">
              {hasVerify ? '测试通过即止损' : '越修越偏'}
            </text>
          </svg>
        </div>

        {/* Monte Carlo Reliability Convergence Simulator */}
        <div className="mt-4 space-y-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-stone-900">
                概率收敛模拟器（Monte Carlo 12 次任务采样对照）
              </div>
              <div className="font-mono text-[11px] text-stone-600">
                单次成功率 p = {singleAccPct.toFixed(1)}% · 闭环期望成功率 1 - (1 - p)^k ={' '}
                <strong className="text-emerald-700">{loopSuccessPct.toFixed(2)}%</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRollSeed((s) => s + 1)}
              className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-stone-700"
            >
              <Play className="h-3 w-3" />
              重新采样 12 次任务
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="rounded-lg border border-stone-200 bg-white p-2.5">
              <div className="flex justify-between font-semibold text-stone-700">
                <span>单次生成准确率 p</span>
                <span className="font-mono font-bold text-blue-600">{singleAccPct}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={5}
                value={singleAccPct}
                onChange={(e) => setSingleAccPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
            </label>

            <label className="rounded-lg border border-stone-200 bg-white p-2.5">
              <div className="flex justify-between font-semibold text-stone-700">
                <span>允许自动校验修正轮次 k</span>
                <span className="font-mono font-bold text-emerald-700">最多 {maxRetries} 轮</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={maxRetries}
                onChange={(e) => setMaxRetries(Number(e.target.value))}
                className="mt-1.5 w-full accent-emerald-600"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-stone-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between font-bold">
                <span className="text-stone-800">无校验 · 仅单次尝试</span>
                <span className="font-mono text-rose-700">{singlePassCount} / 12 通过</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {trials.map((t) => (
                  <div
                    key={t.idx}
                    className={`rounded-md py-1 text-center font-mono text-[10.5px] font-bold ${
                      t.singlePass
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    #{t.idx}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between font-bold">
                <span className="text-emerald-950">有确定性校验 · 自动重试闭环</span>
                <span className="font-mono text-emerald-700">{loopPassCount} / 12 通过</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {trials.map((t) => (
                  <div
                    key={t.idx}
                    className={`rounded-md py-1 text-center font-mono text-[10.5px] font-bold ${
                      t.loopPass
                        ? t.roundPassed > 1
                          ? 'bg-sky-100 text-sky-900 ring-1 ring-sky-300'
                          : 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                    title={
                      t.roundPassed > 1
                        ? `第 1 轮未过，根据报错在第 ${t.roundPassed} 轮自动修正通过`
                        : undefined
                    }
                  >
                    {t.roundPassed > 1 ? `R${t.roundPassed}` : `#${t.idx}`}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-stone-50 text-stone-800">
                <th className="border-b border-stone-200 px-3 py-2 font-bold">任务类型</th>
                <th className="border-b border-stone-200 px-3 py-2 font-bold">客观验证手段</th>
                <th className="border-b border-stone-200 px-3 py-2 font-bold">AI 可靠度</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              <tr>
                <td className="px-3 py-2 font-semibold">TS / Rust / Go 逻辑</td>
                <td className="px-3 py-2"><code>tsc --noEmit</code> + <code>node --test</code></td>
                <td className="px-3 py-2 font-bold text-emerald-700">高（报错即定位线索）</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-semibold">数据格式解析器</td>
                <td className="px-3 py-2">JSON Schema 校验 + 样例断言</td>
                <td className="px-3 py-2 font-bold text-emerald-700">高</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-semibold">前端交互与样式</td>
                <td className="px-3 py-2">构建检查 + 无头浏览器抓 Console</td>
                <td className="px-3 py-2 font-bold text-sky-700">中高</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-semibold">开放架构设计题</td>
                <td className="px-3 py-2">无客观运行反馈</td>
                <td className="px-3 py-2 font-bold text-rose-700">低（易受前提迎合影响）</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const PROJECTS = [
  {
    id: 'p1',
    title: '题目 1：本地课程表与 DDL 冲突检查器',
    desc: '读入课程表与作业 DDL JSON，输出每日空闲学习块，标红重叠课程与 48h 内未完成 DDL。',
    verify: 'node --test 覆盖时间重叠与跨天排序',
  },
  {
    id: 'p2',
    title: '题目 2：Markdown 笔记检索与 Tag 统计',
    desc: '扫描文件夹 `.md` 提取 `#tag` 频次，支持 `--query` / `--tag` / `--json`，不建数据库。',
    verify: 'node --test 覆盖大小写不敏感匹配与去重',
  },
  {
    id: 'p3',
    title: '题目 3：AI API 账单日志与缓存省钱计算',
    desc: '解析 JSONL 调用日志，兼容不同厂商 `cached` 字段，算清缓存前后真实账单差。',
    verify: 'node --test 覆盖字段归一化与汇总精度',
  },
];

export function MissionProjectsStage() {
  const [pickedProj, setPickedProj] = useState('p2');

  return (
    <div className="not-prose space-y-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderCode className="h-4 w-4 text-blue-600" />
            <h4 className="text-sm font-bold text-stone-900">
              <InlineCodeText text="从 `starter-kit/projects/` 选择 1 个题目（约 50 分钟实战）" />
            </h4>
          </div>
          <span className="text-xs font-bold text-emerald-700">3 选 1 + SPEC 先行</span>
        </div>

        <div className="mb-4 grid gap-3 md:grid-cols-3">
          {PROJECTS.map((p) => {
            const active = pickedProj === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPickedProj(p.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-300'
                    : 'border-stone-200 bg-stone-50/60 hover:bg-white'
                }`}
              >
                <div className="text-xs font-bold text-stone-900">{p.title}</div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-stone-600">
                  <InlineCodeText text={p.desc} />
                </p>
                <div className="mt-2 rounded bg-white px-2 py-1 font-mono text-[10px] text-emerald-800 ring-1 ring-stone-200">
                  验收：{p.verify}
                </div>
              </button>
            );
          })}
        </div>

        <PracticalChecklist />
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
        <div className="flex items-center gap-1.5 font-bold">
          <Terminal className="h-4 w-4 text-amber-700" />
          EP 06 收尾：15 分钟复盘清单
        </div>
        <p className="mt-1 leading-relaxed">
          请保留三份材料供复盘：① 项目仓库与 <code>git log</code>；② <code>SPEC.md</code> 与 15 行{' '}
          <code>AGENTS.md</code>；③ Agent 会话记录。重点检查哪几步该及时 <code>git checkout</code> 回滚、哪几条约束直接减少了返工。
        </p>
      </div>
    </div>
  );
}

export function SummaryAchievementStage() {
  const explored = useExploredLabs();

  return (
    <div className="not-prose space-y-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-blue-600" />
            <h4 className="text-base font-bold text-stone-900">
              实验完成度总览（{explored.length} / {ALL_LABS.length}）
            </h4>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            可随时切回顶栏「参考手册」速查全文
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ALL_LABS.map((lab) => {
            const done = explored.includes(lab.id);
            return (
              <div
                key={lab.id}
                className={`rounded-xl border p-3 text-xs transition ${
                  done
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950'
                    : 'border-stone-200 bg-stone-50 text-stone-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{lab.label}</span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-stone-400" />
                  )}
                </div>
                <div className="mt-1 text-[10px]">{done ? '已完成交互' : '待操作对应实验'}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-xs">
          <div className="mb-2 flex items-center gap-1.5 font-bold text-stone-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            五条核心 AI 工程原则
          </div>
          <ol className="list-decimal space-y-1.5 pl-4 text-stone-700">
            <li><strong>静态前置保缓存</strong>：System 指令与背景文档放前面，动态变量追加在末尾。</li>
            <li><strong>最小干净上下文</strong>：避免把无关警告和冲突的旧记录塞入注意力窗口。</li>
            <li><strong>可验证性先行</strong>：先建立类型检查、单测或浏览器验证，再让 Agent 修改代码。</li>
            <li><strong>接口优先于视觉</strong>：CLI/文件 &gt; Web Search &gt; DOM 自动化 &gt; Computer Use。</li>
            <li><strong>用 Eval 集驱动调优</strong>：用带真值的数据集回归打分，取代主观肉眼判断。</li>
          </ol>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700">
          <div className="mb-2 flex items-center gap-1.5 font-bold text-stone-900">
            <Compass className="h-4 w-4 text-blue-600" />
            延伸阅读与本手册的工程结构
          </div>
          <p className="leading-relaxed">
            <strong>LearnHarness</strong>：如果你想进一步研究如何用确定性状态机编排完整的学习与评测流程，推荐课后阅读这类开源项目源码。
          </p>
          <p className="mt-2 leading-relaxed text-stone-600">
            本手册自身也遵循同样的工程方法：先固定统一 Schema，再用{' '}
            <code>recorder/</code> 跑完 8 组实验并脱敏，再基于这 15 份静态快照构建双模前端。
          </p>
        </div>
      </div>
    </div>
  );
}
