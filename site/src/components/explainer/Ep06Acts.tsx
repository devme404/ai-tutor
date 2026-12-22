import { memo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  FileCode2,
  GitCommit,
  MessageSquare,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { VIBE_SPEC_METRICS } from '../../data/derivedMetrics.ts';
import { EP06_SCRIPT } from '../../data/scripts/ep06.ts';
import {
  ActTransitionLayer,
  ExperimentPhaseBar,
  StageReveal,
  SubSceneTransition,
} from './ExplainerPrimitives.tsx';
import { easeOutCubic, seg } from './motion.ts';

const BM = EP06_SCRIPT.beatMap;
const AM = EP06_SCRIPT.actMap;

export const EP06_DIFF_REVEAL_AT = BM['s3-diff-reveal'].start + 0.05;

const DIFF_LINES = [
  { id: 1, type: 'ctx', text: 'export function runSearch({ dir, query }) {' },
  { id: 2, type: 'ctx', text: '  if (!dir) return { ok: false, error: "MISSING_DIR" };' },
  { id: 3, type: 'ctx', text: '  const scanned = scanNotesDir(dir);' },
  { id: 4, type: 'del', text: '- if (!scanned) return { ok: false, error: "SCAN_FAILED" };' },
  { id: 5, type: 'add', text: '+ if (!scanned.ok) {' },
  { id: 6, type: 'add', text: '+   return { ok: true, files: [] };', isBug: true },
  { id: 7, type: 'add', text: '+ }' },
  { id: 8, type: 'ctx', text: '  const formatted = formatSearchMatches({ files: scanned.files, query });' },
  { id: 9, type: 'ctx', text: '  return { ok: true, ...formatted };' },
  { id: 10, type: 'ctx', text: '}' },
];

const DECAY_START = BM['s3-decay'].start;
const DECAY_SPAN = Math.max(1, BM['s3-decay'].end - DECAY_START);
const DECAY_MILESTONES = [
  { rounds: '1 轮', formula: '0.82^1', pct: 82.0, start: DECAY_START + DECAY_SPAN * 0.05, end: DECAY_START + DECAY_SPAN * 0.25, barClass: 'bg-emerald-600' },
  { rounds: '5 轮', formula: '0.82^5', pct: 37.1, start: DECAY_START + DECAY_SPAN * 0.3, end: DECAY_START + DECAY_SPAN * 0.55, barClass: 'bg-amber-500' },
  { rounds: '10 轮', formula: '0.82^10', pct: 13.7, start: DECAY_START + DECAY_SPAN * 0.58, end: DECAY_START + DECAY_SPAN * 0.85, barClass: 'bg-rose-600' },
];

const PLAN_STEPS = [
  { num: '01', title: 'git init 存档', cmd: 'git init && git commit', desc: '先把 SPEC.md 与 AGENTS.md 提交一次，留出干净起点。', beat: 's2-git-init' },
  { num: '02', title: '先出 ≤10 行计划', cmd: 'Plan Mode', desc: '要求先读文档、列计划，不要一上来就写代码。', beat: 's2-plan-prompt' },
  { num: '03', title: '人工 10 秒把关', cmd: '确认边界', desc: '查有无多余功能、陌生依赖、测试怎么覆盖。', beat: 's2-check-plan' },
  { num: '04', title: '做 v0 + 自动单测', cmd: 'node --test', desc: '跑通最小主链路、30 秒扫 Diff，绿灯立刻 commit。', beat: 's2-build-commit' },
  { num: '05', title: '存档点上增量加', cmd: 'git commit', desc: '再加 --json 或新功能，一次只推一个小目标。', beat: 's2-iterate' },
];

const DIFF_CHECKLIST = [
  {
    step: '01 先查 package.json',
    badge: '防幻觉包',
    desc: '确认没有未经许可装包或编造的假第三方包名（Slopsquatting），守住零依赖边界。',
  },
  {
    step: '02 再查 test 文件',
    badge: '防假绿灯',
    desc: '核对测试断言有没有被悄悄改松、删掉，或者用 .skip 跳过失败用例。',
  },
  {
    step: '03 精读核心边界行',
    badge: '守住底线',
    desc: '聚焦错误分支（如 DIR_NOT_FOUND 是否被吞错）、空值处理和 .env 敏感文件。',
  },
];

const ACT5_MISSIONS = [
  {
    code: '选题 01',
    title: '本地课程表与 DDL 冲突检查器',
    desc: '读入课程表与作业 DDL JSON，输出空闲学习块，标出重叠课程与 48h 内未完成 DDL。',
    verify: 'node --test 覆盖时间重叠与跨天排序',
  },
  {
    code: '选题 02',
    title: 'Markdown 笔记整理小工具',
    desc: '扫描本地笔记目录，统计 #tag 分布、检查断链并支持关键词检索与 --json 导出。',
    verify: 'node --test 覆盖 #tag 与空目录报错',
  },
  {
    code: '选题 03',
    title: 'API 账单与调用记录统计工具',
    desc: '读入本地 JSONL 调用记录，汇总输入/输出/缓存 Token 与费用并输出异常提醒。',
    verify: 'node --test 覆盖异常行与金额求和',
  },
];

export interface Ep06Act1Props {
  t: number;
  specMode: 'auto' | 'race' | 'draft';
  onResetSpecMode: () => void;
  onSeek: (sec: number) => void;
}

export const Ep06Act1 = memo(function Ep06Act1({
  t,
  specMode,
  onResetSpecMode,
  onSeek,
}: Ep06Act1Props) {
  const act1Scene: 'race' | 'draft' =
    specMode !== 'auto' ? specMode : t < BM['s1-interview'].start ? 'race' : 'draft';
  const pVibe =
    specMode === 'race'
      ? 1
      : easeOutCubic(seg(t, BM['s1-vibe'].start, BM['s1-vibe'].end - 1));
  const pSpec =
    specMode === 'race'
      ? 1
      : easeOutCubic(seg(t, BM['s1-spec'].start, BM['s1-spec'].end - 1));
  const showVerdict = specMode === 'race' || t >= BM['s1-verdict'].start;

  return (
    <ActTransitionLayer t={t} start={AM['spec-gate'].start} end={AM['spec-gate'].end}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700">
              ACT 01 · 写好半页 SPEC（含 63.0× 实录拆解）
            </div>
            <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
              {act1Scene === 'race'
                ? '为什么差出 63.0×？无边界蔓延 vs 最小 v0 切片'
                : '对着空白文件写不出 SPEC？用“AI 反问法”搭好这 4 栏'}
            </h2>
          </div>
          <ExperimentPhaseBar
            phases={[
              { id: 'race', label: '1. 63.0× 对比', seekTo: BM['s1-scope'].start },
              { id: 'draft', label: '2. AI 反问法起草', seekTo: BM['s1-interview'].start },
            ]}
            activePhaseId={act1Scene}
            onSeekPhase={(sec) => {
              onResetSpecMode();
              onSeek(sec);
            }}
          />
        </div>

        <SubSceneTransition sceneKey={act1Scene} className="flex-1 min-h-0 flex flex-col">
        {act1Scene === 'race' ? (
          <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
            <div className="grid flex-1 grid-cols-2 gap-4 min-h-0">
              <StageReveal delayMs={0} className="flex flex-col min-h-0">
              <div className="h-full rounded-2xl border border-rose-200 bg-rose-50/40 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      A 组 · 无边界许愿 + 3 轮返工
                    </span>
                    <span className="font-mono text-[12px] font-bold text-rose-800">
                      {Math.round(VIBE_SPEC_METRICS.vibe.steps * pVibe)} / {VIBE_SPEC_METRICS.vibe.steps} 步
                    </span>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-stone-700">
                    没锁语言、没禁第三方包、没写测试。自由膨胀成 <strong>88KB mdsearch.py</strong>，每次返工都把大文件和旧历史整段重发。
                  </p>
                  <div className="mt-4 h-3.5 w-full rounded-full bg-rose-100 overflow-hidden">
                    <div
                      style={{ width: `${Math.round(pVibe * 100)}%` }}
                      className="h-full rounded-full bg-rose-600"
                    />
                  </div>
                </div>
                <div className="font-mono text-[14px] font-extrabold text-rose-800">
                  {Math.round(VIBE_SPEC_METRICS.vibe.totalTokens * pVibe).toLocaleString()}t · ${(VIBE_SPEC_METRICS.vibe.totalCostUsd * pVibe).toFixed(4)}
                </div>
              </div>
              </StageReveal>

              <StageReveal delayMs={90} className="flex flex-col min-h-0">
              <div className="h-full rounded-2xl border border-emerald-300 bg-emerald-50/40 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      B 组 · 半页 SPEC + v0 + node --test
                    </span>
                    <span className="font-mono text-[12px] font-bold text-emerald-800">
                      {Math.round(VIBE_SPEC_METRICS.spec.steps * pSpec)} / {VIBE_SPEC_METRICS.spec.steps} 步
                    </span>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-stone-700">
                    Turn 1 先交最小 v0 存档并跑通单测；Turn 2 再增量补上 <code className="font-mono">--json</code> 一次通过。
                  </p>
                  <div className="mt-4 h-3.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, Math.round(pSpec * 12))}%` }}
                      className="h-full rounded-full bg-emerald-600"
                    />
                  </div>
                </div>
                <div className="font-mono text-[14px] font-extrabold text-emerald-800">
                  {Math.round(VIBE_SPEC_METRICS.spec.totalTokens * pSpec).toLocaleString()}t · ${(VIBE_SPEC_METRICS.spec.totalCostUsd * pSpec).toFixed(4)}
                </div>
              </div>
              </StageReveal>
            </div>

            <StageReveal delayMs={180}>
            <div className="rounded-xl border border-stone-200 bg-stone-900 px-4 py-3 text-[12.5px] text-stone-100 flex items-center justify-between">
              <span>
                <strong>口径说明：</strong>非“相同成品”基准，而是真实演示「需求失控蔓延 + 无状态重发滚雪球」vs「SPEC 锁死最小 v0 切片」。
              </span>
              {showVerdict && (
                <span className="shrink-0 rounded-full bg-amber-400 px-3 py-0.5 font-mono text-[11.5px] font-black text-stone-950">
                  差 {VIBE_SPEC_METRICS.tokenRatio}× · 省 {VIBE_SPEC_METRICS.savedTokensPct}%
                </span>
              )}
            </div>
            </StageReveal>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
            <StageReveal delayMs={0}>
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 flex items-start gap-3">
              <MessageSquare className="h-5 w-5 text-sky-700 shrink-0 mt-0.5" />
              <div className="text-[13px] leading-relaxed text-sky-950">
                <div className="font-bold">可以直接照抄的“AI 反问法”开场句：</div>
                <div className="mt-1 font-mono text-[12.5px] bg-white border border-sky-200 rounded-lg px-3 py-2 text-stone-800">
                  “我想用 Node 写一个查课程表和 DDL 冲突的小工具，数据放在本地 JSON。先别写代码，问我 4 个边界问题，确认后再帮我生成半页 SPEC.md。”
                </div>
              </div>
            </div>
            </StageReveal>

            <div className="grid flex-1 grid-cols-4 gap-3.5 min-h-0">
              {[
                { num: '01', title: '一句话目标', desc: '读入什么数据，解决哪个具体小问题。', cls: 'border-stone-200 bg-white' },
                { num: '02', title: '输入输出契约', desc: '命令行参数、正常输出格式、出错返回码。', cls: 'border-stone-200 bg-white' },
                { num: '03', title: '明确「不做什么」', desc: '不做网页、不连数据库、不装第三方包。最防失控！', cls: 'border-rose-300 bg-rose-50/60 ring-1 ring-rose-200' },
                { num: '04', title: '一句验收命令', desc: '例如 node --test，明确列出 3–4 个测试场景。', cls: 'border-emerald-300 bg-emerald-50/50' },
              ].map((col, idx) => (
                <StageReveal
                  key={col.num}
                  delayMs={idx * 90}
                  active={specMode === 'auto' && t >= BM['s1-dont-do'].start && col.num === '03'}
                  dimmed={specMode === 'auto' && t >= BM['s1-dont-do'].start && col.num !== '03'}
                  className="flex flex-col min-h-0"
                >
                  <div className={`h-full rounded-2xl border p-4 flex flex-col justify-between ${col.cls}`}>
                    <div>
                      <div className="font-mono text-[12px] font-bold text-stone-500">SPEC 栏 {col.num}</div>
                      <h3 className="mt-2 text-[17px] font-extrabold text-stone-900">{col.title}</h3>
                      <p className="mt-2 text-[12.5px] leading-relaxed text-stone-700">{col.desc}</p>
                    </div>
                  </div>
                </StageReveal>
              ))}
            </div>
          </div>
        )}
        </SubSceneTransition>

        <div className="flex items-center justify-between text-[12px] text-stone-500">
          <span>第 1 幕核心：先划清最小边界，再让 Agent 动手。</span>
          <span>数据源：04-vibe-disaster.json / 04-spec-success.json</span>
        </div>
      </div>
    </ActTransitionLayer>
  );
});

export interface Ep06Act2Props {
  t: number;
}

export const Ep06Act2 = memo(function Ep06Act2({ t }: Ep06Act2Props) {
  return (
    <ActTransitionLayer t={t} start={AM['plan-loop'].start} end={AM['plan-loop'].end}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="border-b border-stone-200 pb-2.5">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            ACT 02 · 真实开工五步节拍（从第 0 分钟开始）
          </div>
          <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
            别让 Agent 一口气写完全套程序，按这 5 步稳步往前推
          </h2>
        </div>

        <div className="grid grid-cols-5 gap-3">
          {PLAN_STEPS.map((st, idx) => {
            const beatStart = BM[st.beat].start;
            const beatEnd = BM[st.beat].end;
            const active = t >= beatStart && (idx === PLAN_STEPS.length - 1 || t < beatEnd);
            const anyPlanStepStarted = t >= BM[PLAN_STEPS[0].beat].start;
            return (
              <StageReveal
                key={st.num}
                delayMs={idx * 65}
                active={active}
                dimmed={anyPlanStepStarted && !active}
                className="flex flex-col min-h-0"
              >
                <div
                  className={`h-full rounded-2xl border p-4 flex flex-col justify-between transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-300 shadow-sm'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[12px] font-black text-emerald-700">{st.num}</span>
                      <GitCommit className={`h-4 w-4 ${active ? 'text-emerald-700' : 'text-stone-400'}`} />
                    </div>
                    <h3 className="mt-2 text-[15.5px] font-extrabold text-stone-900">{st.title}</h3>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-stone-600">{st.desc}</p>
                  </div>
                  <div className="mt-3 rounded-lg bg-stone-900 px-2 py-1 font-mono text-[11px] text-emerald-300 truncate">
                    {st.cmd}
                  </div>
                </div>
              </StageReveal>
            );
          })}
        </div>

        <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
          <StageReveal delayMs={180} className="col-span-7 flex flex-col min-h-0">
          <div className="h-full rounded-2xl border border-stone-200 bg-stone-900 p-4 text-stone-200 flex flex-col justify-between">
            <div className="flex items-center gap-2 font-mono text-[11.5px] text-emerald-400 border-b border-stone-700 pb-2">
              <Terminal className="h-4 w-4" />
              第 2 步标准开场指令（先 Plan，再 Write）
            </div>
            <pre className="font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-stone-100">
{`请先完整阅读根目录的 SPEC.md 和 AGENTS.md。不要立刻写代码！
先给我一个不超过 10 行的最小 v0 实现计划：
要创建哪些文件、数据结构是什么、打算写哪几个 node:test 用例。
等我确认后再动手。`}
            </pre>
            <div className="text-[11.5px] text-stone-400 font-mono">
              先存档点：git init && git add . && git commit -m "chore: init spec and agents"
            </div>
          </div>
          </StageReveal>
          <StageReveal delayMs={270} className="col-span-5 flex flex-col min-h-0">
          <div className="h-full rounded-2xl border border-stone-200 bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="text-[14px] font-extrabold text-stone-900">10 秒审计划只看 3 件事</div>
              <ul className="mt-2.5 space-y-2 text-[12.5px] text-stone-700">
                <li>• 有没有偷偷加上 SPEC「不做」里的功能？</li>
                <li>• 有没有打算装不必要的第三方 npm 包？</li>
                <li>• 测试命令是不是清晰可跑的 <code className="font-mono">node --test</code>？</li>
              </ul>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-950">
              每通过一个小目标，立刻 <strong>git commit</strong>。后面想加新功能，都站在干净存档点上出发。
            </div>
          </div>
          </StageReveal>
        </div>
      </div>
    </ActTransitionLayer>
  );
});

export interface Ep06Act3Props {
  t: number;
  pickedBugLine: number | null;
  onPickBugLine: (lineId: number) => void;
  onClearPickedBugLine: () => void;
  onSeek: (sec: number) => void;
  onPause: () => void;
}

export const Ep06Act3 = memo(function Ep06Act3({
  t,
  pickedBugLine,
  onPickBugLine,
  onClearPickedBugLine,
  onSeek,
  onPause,
}: Ep06Act3Props) {
  const act3Scene: 'decay' | 'debug' | 'diff' =
    pickedBugLine !== null
      ? 'diff'
      : t < BM['s3-bug-bad'].start
        ? 'decay'
        : t < BM['s3-diff-intro'].start
          ? 'debug'
          : 'diff';

  const scanStart = BM['s3-diff-scan'].start + 0.2;
  const scanEnd = BM['s3-diff-scan'].end - 0.4;
  const isScanWindow = pickedBugLine === null && t >= scanStart && t < scanEnd;
  const scanLineId = isScanWindow
    ? Math.min(10, Math.floor(((t - scanStart) / Math.max(1, scanEnd - scanStart)) * 10) + 1)
    : null;
  const autoRevealedBug = pickedBugLine === null && t >= EP06_DIFF_REVEAL_AT;
  const effectivePickedLine = pickedBugLine ?? (autoRevealedBug ? 6 : null);
  const foundBug = effectivePickedLine === 6;

  return (
    <ActTransitionLayer t={t} start={AM['prob-diff'].start} end={AM['prob-diff'].end}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-700">
              ACT 03 · 报错排障、止损闸门与假绿灯排查
            </div>
            <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
              {act3Scene === 'decay'
                ? '为什么必须有自动测试？0.82^10 ≈ 13.7% 连乘衰减'
                : act3Scene === 'debug'
                  ? '报错了别发“快修”！用 3 件套喂线索 + 5 轮止损'
                  : '10 行 Diff 排查：测试全绿，隐藏漏洞在哪一行？'}
            </h2>
          </div>
          <ExperimentPhaseBar
            phases={[
              { id: 'decay', label: '1. 概率衰减', seekTo: BM['s3-why-test'].start },
              { id: 'debug', label: '2. 报错 3 件套', seekTo: BM['s3-bug-bad'].start },
              { id: 'diff', label: '3. 找假绿灯 Diff', seekTo: BM['s3-diff-intro'].start },
            ]}
            activePhaseId={act3Scene}
            onSeekPhase={(sec) => {
              onClearPickedBugLine();
              onSeek(sec);
            }}
          />
        </div>

        <SubSceneTransition sceneKey={act3Scene} className="flex-1 min-h-0 flex flex-col">
        {act3Scene === 'decay' && (
          <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
            {DECAY_MILESTONES.map((m, idx) => {
              const prog = easeOutCubic(seg(t, m.start, m.end));
              const val = (m.pct * prog).toFixed(1);
              return (
                <StageReveal key={m.rounds} delayMs={idx * 90} className="flex flex-col min-h-0">
                <div className="h-full rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
                  <div>
                    <div className="font-mono text-[12px] font-bold text-stone-500">{m.formula}</div>
                    <h3 className="mt-1 text-[20px] font-extrabold text-stone-900">连续盲改 {m.rounds}</h3>
                    <div className="mt-4 font-mono text-[38px] font-black text-stone-900">{val}%</div>
                    <div className="mt-3 h-4 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div style={{ width: `${Math.round(m.pct * prog)}%` }} className={`h-full rounded-full ${m.barClass}`} />
                    </div>
                  </div>
                  <div className="text-[12px] text-stone-500">
                    {m.rounds === '10 轮' ? '每小步跑一次自动测试，才能把小偏差及时拦下来。' : '假设每一步写对的概率都是 82%。'}
                  </div>
                </div>
                </StageReveal>
              );
            })}
          </div>
        )}

        {act3Scene === 'debug' && (
          <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
            <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
              <StageReveal delayMs={0} className="col-span-5 flex flex-col min-h-0">
              <div className="h-full rounded-2xl border border-rose-200 bg-rose-50/50 p-5 flex flex-col justify-between">
                <div>
                  <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">常见反例</span>
                  <div className="mt-3 rounded-xl border border-rose-200 bg-white p-3.5 text-[15px] font-bold text-rose-900">
                    “报错了，快帮我修一下！”
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-stone-700">
                    只丢一句话或截半张图，模型看不到你跑了什么命令、也没看到完整红字栈信息，只能靠猜，越改越偏。
                  </p>
                </div>
                <div className="text-[12px] text-rose-800 font-semibold">结果：来回扯皮 4～5 轮，Token 白烧。</div>
              </div>
              </StageReveal>

              <StageReveal delayMs={90} className="col-span-7 flex flex-col min-h-0">
              <div className="h-full rounded-2xl border border-emerald-300 bg-emerald-50/50 p-5 flex flex-col justify-between">
                <div>
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">推荐：排错 3 件套</span>
                  <div className="mt-3 space-y-2 text-[13px] text-stone-800">
                    <div className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2">
                      <strong>① 跑了哪条命令：</strong><code className="font-mono">node --test</code>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2">
                      <strong>② 完整红字报错：</strong><code className="font-mono">TypeError: Cannot read properties of undefined</code>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2">
                      <strong>③ 预期 vs 实际：</strong>预期返回空数组，实际直接崩溃。先说原因再改最小几行。
                    </div>
                  </div>
                </div>
              </div>
              </StageReveal>
            </div>

            <StageReveal delayMs={180} active={t >= BM['s3-stoploss'].start}>
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-[13px] text-amber-950">
                <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />
                <span>
                  <strong>5 轮止损闸门：</strong>同一 Bug 绕 5 轮不收敛，立刻执行 <code className="font-mono font-bold">git checkout .</code>（一键撤销未存档改动）+ <code className="font-mono font-bold">/clear</code>，带已知事实新开会话。
                </span>
              </div>
            </div>
            </StageReveal>
          </div>
        )}

        {act3Scene === 'diff' && (
          <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
            <StageReveal delayMs={0} className="col-span-8 flex flex-col min-h-0">
            <div className="h-full rounded-2xl bg-stone-900 p-4 flex flex-col justify-between overflow-hidden">
              <div className="flex items-center justify-between font-mono text-[11.5px] text-stone-400 border-b border-stone-700 pb-2">
                <span>note-cli / src/search.mjs（假设测试已全绿 · 点击可疑行）</span>
                <span>{effectivePickedLine ? (foundBug ? '已命中第 6 行' : `已点第 ${effectivePickedLine} 行`) : '排查中…'}</span>
              </div>
              <div className="space-y-1 font-mono text-[12.5px] py-2">
                {DIFF_LINES.map((line) => {
                  const isScanning = scanLineId === line.id;
                  const isPicked = effectivePickedLine === line.id;
                  const isBugHighlight = foundBug && line.isBug;
                  return (
                    <button
                      key={line.id}
                      type="button"
                      onClick={() => {
                        onPickBugLine(line.id);
                        onPause();
                      }}
                      className={`w-full text-left flex items-center gap-3 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        isBugHighlight
                          ? 'bg-rose-600/35 ring-1 ring-rose-400 text-rose-100'
                          : isPicked
                            ? 'bg-amber-500/25 text-amber-100'
                            : isScanning
                              ? 'bg-sky-500/25 text-sky-100'
                              : line.type === 'del'
                                ? 'bg-rose-950/60 text-rose-300'
                                : line.type === 'add'
                                  ? 'bg-emerald-950/60 text-emerald-300'
                                  : 'text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      <span className="w-5 text-right text-stone-500 shrink-0">{line.id}</span>
                      <span className="whitespace-pre">{line.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            </StageReveal>

            <StageReveal delayMs={90} className="col-span-4 flex flex-col min-h-0">
            <div className="h-full rounded-2xl border border-stone-200 bg-white p-4 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                  防范 Reward Hacking 假绿灯
                </div>
                <h3 className="mt-2.5 text-[16px] font-extrabold text-stone-900">
                  {foundBug ? '定位正确：第 6 行吞掉了错误' : '为什么单测绿了还要看 Diff？'}
                </h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-stone-600">
                  {foundBug
                    ? '目录不存在（!scanned.ok）时错写成 return { ok: true, files: [] }，把异常伪装成“没有笔记”。如果断言太弱，就会亮假绿灯。'
                    : '点击左侧任意一行排查。重点盯错误分支、返回值和异常处理，别只看最后一行 PASS。'}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-[12px] text-stone-700">
                {foundBug
                  ? '正确做法：返回 { ok: false, error: "DIR_NOT_FOUND" } 并补一条严格断言。'
                  : '提示：看看第 6 行的 ok 字段。'}
              </div>
            </div>
            </StageReveal>
          </div>
        )}
        </SubSceneTransition>
      </div>
    </ActTransitionLayer>
  );
});

export interface Ep06Act4Props {
  t: number;
  agentRuleTab: 'auto' | 'agents' | 'diff30';
  onOpenModal: (tabId?: string) => void;
}

export const Ep06Act4 = memo(function Ep06Act4({
  t,
  agentRuleTab,
  onOpenModal,
}: Ep06Act4Props) {
  const act4Tab: 'agents' | 'diff30' =
    agentRuleTab === 'auto' ? (t < BM['s4-diff30'].start ? 'agents' : 'diff30') : agentRuleTab;

  return (
    <ActTransitionLayer t={t} start={AM['agents-diff'].start} end={AM['agents-diff'].end}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              ACT 04 · AGENTS.md 与 30 秒 Diff 审查
            </div>
            <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
              {act4Tab === 'agents'
                ? '15–30 行 AGENTS.md：把仓库红线写成静态前缀'
                : '提交前花 30 秒按 3 步看 git diff'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('starter')}
            className="shrink-0 rounded-lg bg-stone-100 px-3 py-1.5 text-[12px] font-semibold text-stone-800 hover:bg-stone-200 cursor-pointer"
          >
            复制 AGENTS.md 范例 →
          </button>
        </div>

        <SubSceneTransition sceneKey={act4Tab} className="flex-1 min-h-0 flex flex-col">
        {act4Tab === 'agents' ? (
          <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
            <StageReveal delayMs={0} className="col-span-7 flex flex-col min-h-0">
            <div className="h-full rounded-2xl bg-stone-900 p-4 text-stone-100 flex flex-col justify-between">
              <div className="flex items-center justify-between font-mono text-[12px] text-emerald-400 border-b border-stone-700 pb-2">
                <span className="inline-flex items-center gap-2">
                  <FileCode2 className="h-4 w-4" />
                  AGENTS.md（04-spec-success 实录结构 · ~15 行）
                </span>
                <span className="text-stone-400">Turn 2 · Step #25</span>
              </div>
              <pre className="font-mono text-[12.5px] leading-relaxed text-stone-200 whitespace-pre-wrap">
{`# AGENTS.md
- Runtime: Pure Node.js ESM (.mjs), zero external npm deps.
- CLI contract: All commands must support --json with valid JSON stdout.
- Verification: Always run \`node --test test.mjs\` after every edit.
- Git hygiene: Never modify fixture snapshots or .env files.`}
              </pre>
              <div className="rounded-lg bg-stone-800 px-3 py-2 font-mono text-[11.5px] text-stone-300">
                实录回放：Turn 2 第 #25 步读入 AGENTS.md 后，增量补全 --json 并一次跑绿全部 node --test。
              </div>
            </div>
            </StageReveal>
            <StageReveal delayMs={90} className="col-span-5 flex flex-col min-h-0">
            <div className="h-full rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-[16px] font-extrabold text-stone-900">为什么只写 15–30 行？</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-stone-600">
                  它每轮都会作为静态前缀发给模型：精简既保住缓存命中，又不会稀释核心规则的注意力。
                </p>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-[12.5px] text-sky-950">
                <strong>回扣 EP 03（80/15/5 路由）：</strong>项目老改乱时，先检查 SPEC 和测试写没写清，别急着切更贵的旗舰模型。日常 80% 编码用主力 Flash 就够稳。
              </div>
            </div>
            </StageReveal>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
            <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
              {DIFF_CHECKLIST.map((item, idx) => (
                <StageReveal key={item.step} delayMs={idx * 90} className="flex flex-col min-h-0">
                <div className="h-full rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <ShieldCheck className="h-6 w-6 text-emerald-600" />
                      <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="mt-3 text-[17px] font-extrabold text-stone-900">{item.step}</h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-stone-600">{item.desc}</p>
                  </div>
                  <div className="border-t border-stone-100 pt-2 font-mono text-[11.5px] text-stone-500">
                    git diff --stat · 约 10 秒/步
                  </div>
                </div>
                </StageReveal>
              ))}
            </div>
            <StageReveal delayMs={270}>
            <div className="rounded-xl border border-sky-200 bg-sky-50/75 px-4 py-2.5 text-[12.5px] text-sky-950">
              <strong>回扣 EP 03（80% / 15% / 5%）：</strong>日常 80% 编码靠主力 Flash + SPEC + 单测；15% 疑难重构/并发才请旗舰推理档；5% 多模态按需切换。
            </div>
            </StageReveal>
          </div>
        )}
        </SubSceneTransition>
      </div>
    </ActTransitionLayer>
  );
});

export interface Ep06Act5Props {
  t: number;
  onOpenModal: (tabId?: string) => void;
  onNextChapter: () => void;
  onJumpChapter?: (slug: string) => void;
}

export const Ep06Act5 = memo(function Ep06Act5({
  t,
  onOpenModal,
  onNextChapter,
  onJumpChapter,
}: Ep06Act5Props) {
  return (
    <ActTransitionLayer t={t} start={AM['starter-finale'].start} end={AM['starter-finale'].end} isLast>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              ACT 05 · Windows 起步与 3 选 1 实战
            </div>
            <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
              Windows Terminal 无需 Docker / WSL2，挑 1 个小项目开练
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('missions')}
            className="shrink-0 rounded-lg bg-stone-100 px-3 py-1.5 text-[12px] font-semibold text-stone-800 hover:bg-stone-200 cursor-pointer"
          >
            查看任务详情 →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <StageReveal delayMs={0}>
          <div className="h-full rounded-2xl border border-stone-200 bg-stone-900 px-4 py-3 text-stone-100">
            <div className="font-mono text-[11px] text-sky-400">PowerShell 设置环境变量</div>
            <div className="mt-1 font-mono text-[12px]">$env:DEEPSEEK_API_KEY="sk-..."</div>
            <div className="mt-1.5 text-[11px] text-stone-400">若禁止运行脚本：Set-ExecutionPolicy -Scope CurrentUser RemoteSigned</div>
          </div>
          </StageReveal>
          <StageReveal delayMs={90}>
          <div className="h-full rounded-2xl border border-stone-200 bg-stone-900 px-4 py-3 text-stone-100">
            <div className="font-mono text-[11px] text-emerald-400">Git Bash / macOS / Linux 设置环境变量</div>
            <div className="mt-1 font-mono text-[12px]">export DEEPSEEK_API_KEY="sk-..."</div>
            <div className="mt-1.5 text-[11px] text-stone-400">校验：Node.js 22+ &amp; Git for Windows 已就绪即可</div>
          </div>
          </StageReveal>
        </div>

        <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
          {ACT5_MISSIONS.map((m, idx) => (
            <StageReveal key={m.code} delayMs={idx * 90} className="flex flex-col min-h-0">
            <div className="h-full rounded-2xl border border-stone-200 bg-white p-4 flex flex-col justify-between">
              <div>
                <span className="font-mono text-[11.5px] font-bold text-emerald-700">{m.code}</span>
                <h3 className="mt-1.5 text-[16px] font-extrabold text-stone-900">{m.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-stone-600">{m.desc}</p>
              </div>
              <div className="mt-2 border-t border-stone-100 pt-2 font-mono text-[11px] text-stone-500">
                {m.verify}
              </div>
            </div>
            </StageReveal>
          ))}
        </div>

        <StageReveal delayMs={270}>
        <div className="rounded-2xl border border-stone-200 bg-emerald-50/80 px-5 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[12.5px] text-emerald-950">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
            <span>
              跑通第一个小项目后，可以前往 <strong>EP 07 进阶拓展</strong>（本地部署、15 图批量看图评测、确定性 Workflow）。
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenModal('starter')}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-[12px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <Award className="h-3.5 w-3.5" />
              打开模板包
            </button>
            <button
              type="button"
              onClick={() => (onJumpChapter ? onJumpChapter('07-extensions') : onNextChapter())}
              className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-stone-800 cursor-pointer"
            >
              进入 EP 07
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        </StageReveal>
      </div>
    </ActTransitionLayer>
  );
});
