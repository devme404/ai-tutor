import { useEffect, useState } from 'react';
import { Flag, Maximize2, Play, RotateCcw, Zap } from 'lucide-react';
import vibeDoc from '../fixtures/04-vibe-disaster.json';
import specDoc from '../fixtures/04-spec-success.json';
import { markLabExplored } from '../lib/progress.ts';
import { CompareModal, shouldAutoOpenModal } from './CompareModal.tsx';
import { PracticalChecklist } from './PracticalChecklist.tsx';

interface VibeVsSpecRaceProps {
  autoStartRace?: boolean;
  hideChecklist?: boolean;
}

export function VibeVsSpecRace({
  autoStartRace = false,
  hideChecklist = false,
}: VibeVsSpecRaceProps = {}) {
  const [tick, setTick] = useState(0); // 0..52
  const [playing, setPlaying] = useState(autoStartRace);
  const [modalOpen, setModalOpen] = useState(() => shouldAutoOpenModal('vibe'));

  const vibeMaxStep = vibeDoc.steps.length; // 52
  const specMaxStep = specDoc.steps.length; // 13
  const vibeTotalTokens = vibeDoc.steps[vibeMaxStep - 1].cumulative_tokens; // 1,873,780

  useEffect(() => {
    if (autoStartRace) {
      setTick(0);
      setPlaying(true);
    }
  }, [autoStartRace]);

  useEffect(() => {
    if (!playing) return;
    if (tick >= vibeMaxStep) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setTick((t) => t + 1);
    }, 95);
    return () => clearTimeout(timer);
  }, [playing, tick, vibeMaxStep]);

  const startRace = () => {
    markLabExplored('vibe-race');
    setTick(0);
    setPlaying(true);
  };

  const vibeStepIdx = Math.min(tick, vibeMaxStep);
  const specStepIdx = Math.min(tick, specMaxStep);
  const vibeCurTok =
    vibeStepIdx === 0 ? 0 : vibeDoc.steps[vibeStepIdx - 1].cumulative_tokens;
  const specCurTok =
    specStepIdx === 0 ? 0 : specDoc.steps[specStepIdx - 1].cumulative_tokens;

  const vibeWidthPct = Math.min(100, Math.round((vibeCurTok / vibeTotalTokens) * 100));
  // Show Spec bar proportionally (with a minimum visible width once started) AND step progress
  const specTokWidthPct =
    specCurTok === 0 ? 0 : Math.max(2.5, (specCurTok / vibeTotalTokens) * 100);

  return (
    <div className="not-prose my-6 space-y-4">
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-600" />
            <div>
              <h4 className="text-sm font-bold text-stone-900">
                双轨实测回放：模糊指令拉扯 vs. SPEC 先行（71 倍 Token 差距）
              </h4>
              <p className="text-xs text-stone-500">
                数据源：真实录制的 04-vibe-disaster.json vs. 04-spec-success.json（Markdown 笔记检索工具）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={startRace}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              {playing ? '回放中…' : tick > 0 ? '重播 20× 加速对比' : '开始同步回放'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setTick(vibeMaxStep);
                markLabExplored('vibe-race');
              }}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              直接看终点
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setTick(0);
              }}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-600 hover:bg-stone-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* Track 1: Vibe Coding */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  赛道 A · 一句话许愿
                </span>
                <span className="font-bold text-rose-950">
                  Vibe Coding 盲目拉扯（步数 {vibeStepIdx}/{vibeMaxStep}）
                </span>
              </div>
              <span className="font-mono text-sm font-extrabold text-rose-700">
                {vibeCurTok.toLocaleString()} tokens
              </span>
            </div>

            <div className="h-5 w-full overflow-hidden rounded-full bg-rose-200/70">
              <div
                style={{ width: `${vibeWidthPct}%` }}
                className="flex h-full items-center justify-end bg-gradient-to-r from-amber-500 to-rose-600 pr-2 text-[10px] font-bold text-white transition-all duration-100"
              >
                {vibeWidthPct > 15 ? `${vibeWidthPct}%` : ''}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
              {vibeStepIdx >= 4 && (
                <span className="anim-pop-in rounded bg-white px-2 py-0.5 font-mono text-rose-800 ring-1 ring-rose-200">
                  + 擅自生成 server.py
                </span>
              )}
              {vibeStepIdx >= 12 && (
                <span className="anim-pop-in rounded bg-white px-2 py-0.5 font-mono text-rose-800 ring-1 ring-rose-200">
                  + 10KB index.html + CSS 膨胀
                </span>
              )}
              {vibeStepIdx >= 26 && (
                <span className="anim-pop-in rounded bg-white px-2 py-0.5 font-mono text-rose-800 ring-1 ring-rose-200">
                  + 三轮返工越改越乱
                </span>
              )}
              {vibeStepIdx >= vibeMaxStep && (
                <span className="anim-pop-in rounded bg-rose-700 px-2 py-0.5 font-bold text-white">
                  终点：1,873,780 tokens（$0.03905）· 臃肿难维护
                </span>
              )}
            </div>
          </div>

          {/* Track 2: Spec + v0 + AGENTS.md */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  赛道 B · 工程化指挥
                </span>
                <span className="font-bold text-emerald-950">
                  SPEC 先行 + v0 + AGENTS.md（步数 {specStepIdx}/{specMaxStep}）
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-emerald-700">
                  {specCurTok.toLocaleString()} tokens
                </span>
                {specStepIdx >= specMaxStep && (
                  <span className="anim-pop-in inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    <Flag className="h-3 w-3" />
                    第 13 步完成验收（减少 98.6%）
                  </span>
                )}
              </div>
            </div>

            {/* Proportional bar relative to Vibe Disaster */}
            <div className="h-5 w-full overflow-hidden rounded-full bg-stone-200/80">
              <div
                style={{ width: `${specTokWidthPct}%` }}
                className="h-full bg-emerald-500 transition-all duration-100"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
              {specStepIdx >= 1 && (
                <span className="anim-pop-in rounded bg-white px-2 py-0.5 font-mono text-emerald-800 ring-1 ring-emerald-200">
                  ✓ 写半页 SPEC.md
                </span>
              )}
              {specStepIdx >= 6 && (
                <span className="anim-pop-in rounded bg-white px-2 py-0.5 font-mono text-emerald-800 ring-1 ring-emerald-200">
                  ✓ v0 最小切片 + git commit
                </span>
              )}
              {specStepIdx >= 10 && (
                <span className="anim-pop-in rounded bg-white px-2 py-0.5 font-mono text-emerald-800 ring-1 ring-emerald-200">
                  ✓ 写 15 行 AGENTS.md
                </span>
              )}
              {specStepIdx >= specMaxStep && (
                <span className="anim-pop-in rounded bg-emerald-700 px-2 py-0.5 font-bold text-white">
                  终点：26,222 tokens（$0.00191）· node --test 全绿
                </span>
              )}
            </div>
          </div>

          {/* Prompt / Spec Input Comparison */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-stone-900">
                  输入指令对比：模糊拉扯 vs. SPEC.md + AGENTS.md
                </span>
                <span className="ml-2 hidden text-[11px] text-stone-500 sm:inline">
                  相同题目（Markdown 笔记检索工具），约束密度决定了模型是否绕路
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                浮窗对比指令与规范
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-rose-200 bg-white p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-rose-900">赛道 A · 口头模糊催促（第 3 轮原文）</span>
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                    无边界
                  </span>
                </div>
                <pre className="rounded-lg border border-stone-200 bg-stone-50 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                  {vibeDoc.steps[0].content}
                </pre>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
                    缺技术栈/边界/验收
                  </span>
                  <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
                    自行引入 server.py + 10KB HTML
                  </span>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-emerald-200 bg-white p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-900">赛道 B · AGENTS.md 约束 + 精确指令</span>
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    可自动验收
                  </span>
                </div>
                <pre className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                  {`${specDoc.steps[0].content}\n\n---\n${specDoc.steps[4].content.trim()}`}
                </pre>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    纯 Node 零依赖 + --json 协议 + node --test 验收
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive EP 06 Practical Checklist */}
      {!hideChecklist && <PracticalChecklist />}

      <CompareModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="指令与规范全屏对比：模糊拉扯 (52 步) vs. SPEC + AGENTS.md (13 步)"
        subtitle="相同任务在 pi + deepseek-flash 下的 71.5 倍 Token 差距根源"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-3 rounded-xl border border-rose-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-2.5 text-xs">
              <span className="font-bold text-rose-950">赛道 A · 口头模糊催促（第 3 轮原文）</span>
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-mono font-bold text-rose-800">
                52 步 · 1,873,780 tokens · $0.0391
              </span>
            </div>
            <pre className="rounded-lg border border-stone-200 bg-stone-50 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-stone-800">
              {vibeDoc.steps[0].content}
            </pre>
            <div className="rounded-lg border border-rose-100 bg-rose-50/60 p-3 text-xs leading-relaxed text-rose-950">
              <strong>失控过程：</strong>
              未约定技术栈与目录范围，Agent 自行引入 <code>server.py</code> 与 10KB 内联 HTML/CSS；每当提示“还是不行”或修改前端样式，上下文携带全量代码翻倍膨胀（首轮第 3 步即已累积 82,848 tokens）。
            </div>
          </div>

          <div className="min-w-0 space-y-3 rounded-xl border border-emerald-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5 text-xs">
              <span className="font-bold text-emerald-950">赛道 B · SPEC 先行 + AGENTS.md 精确约束</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono font-bold text-emerald-800">
                13 步 · 26,222 tokens · $0.0019 (-98.6%)
              </span>
            </div>
            <pre className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-stone-800">
              {`${specDoc.steps[0].content}\n\n---\n${specDoc.steps[4].content.trim()}`}
            </pre>
            <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 text-xs leading-relaxed text-emerald-950">
              <strong>收敛结果：</strong>
              限制仅用纯 ESM 与 Node 原生模块、所有 CLI 支持 <code>--json</code>、每次修改后跑 <code>node --test test.mjs</code>，模型按规范直接写完单测并在 13 步内通过验收。
            </div>
          </div>
        </div>
      </CompareModal>
    </div>
  );
}
