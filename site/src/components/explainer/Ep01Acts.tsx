import { memo } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Globe,
  HelpCircle,
  Layers,
  Lock,
  MessageSquare,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Terminal,
  Utensils,
} from 'lucide-react';
import snapshot from '../../data/ecosystem-snapshot.json';
import { EP01_SCRIPT } from '../../data/scripts/ep01.ts';
import {
  ActTransitionLayer,
  ExperimentPhaseBar,
  StageReveal,
  SubSceneTransition,
  type ExperimentPhaseItem,
} from './ExplainerPrimitives.tsx';
import { seg } from './motion.ts';

const BM = EP01_SCRIPT.beatMap;
const AM = EP01_SCRIPT.actMap;

// Exact non-overlapping scene boundaries across 4 Acts
export const EP01_SCENES = {
  S1A_START: BM['a1-hook'].start,
  S1A_END: BM['a1-agent-1'].start,
  S1B_START: BM['a1-agent-1'].start,
  S1B_END: BM['a1-tri-model'].start,
  S1C_START: BM['a1-tri-model'].start,
  S1C_END: AM['ai-shift'].end,

  S2A_START: AM['models-landscape'].start,
  S2A_END: BM['a2-open-power'].start,
  S2B_START: BM['a2-open-power'].start,
  S2B_END: BM['a2-tiers-analogy'].start,
  S2C_START: BM['a2-tiers-analogy'].start,
  S2C_END: BM['a2-billing-sub'].start,
  S2D_START: BM['a2-billing-sub'].start,
  S2D_END: AM['models-landscape'].end,

  S3A_START: AM['tools-landscape'].start,
  S3A_END: BM['a3-claude-code'].start,
  S3B_START: BM['a3-claude-code'].start,
  S3B_END: BM['a3-oss-opencode'].start,
  S3C_START: BM['a3-oss-opencode'].start,
  S3C_END: BM['a3-playbook-1'].start,
  S3D_START: BM['a3-playbook-1'].start,
  S3D_END: AM['tools-landscape'].end,

  S4A_START: AM['roadmap'].start,
  S4A_MAP_START: BM['a4-map'].start,
  S4A_END: AM['roadmap'].end,
};

const {
  S1A_START,
  S1A_END,
  S1B_START,
  S1B_END,
  S1C_START,
  S1C_END,
  S2A_START,
  S2A_END,
  S2B_START,
  S2B_END,
  S2C_START,
  S2C_END,
  S2D_START,
  S2D_END,
  S3A_START,
  S3A_END,
  S3B_START,
  S3B_END,
  S3C_START,
  S3C_END,
  S3D_START,
  S3D_END,
  S4A_START,
  S4A_MAP_START,
  S4A_END,
} = EP01_SCENES;

const ACT1_PHASES: ExperimentPhaseItem[] = [
  { id: 's1a', label: '1A 人肉搬运', seekTo: S1A_START },
  { id: 's1b', label: '1B Agent 实录', seekTo: S1B_START },
  { id: 's1c', label: '1C 三元总公式', seekTo: S1C_START },
];

const ACT2_PHASES: ExperimentPhaseItem[] = [
  { id: 's2a', label: '2A 闭源三巨头', seekTo: S2A_START },
  { id: 's2b', label: '2B 开源权重', seekTo: S2B_START },
  { id: 's2c', label: '2C 旗舰 vs 主力', seekTo: S2C_START },
  { id: 's2d', label: '2D 订阅 vs API', seekTo: S2D_START },
];

const ACT3_PHASES: ExperimentPhaseItem[] = [
  { id: 's3a', label: '3A 网页对话', seekTo: S3A_START },
  { id: 's3b', label: '3B 原厂 CLI', seekTo: S3B_START },
  { id: 's3c', label: '3C 开源 Harness', seekTo: S3C_START },
  { id: 's3d', label: '3D 选型清单', seekTo: S3D_START },
];

const TIER_TASKS = [
  { id: 't1', label: '改按钮文案 / 字段名', lane: 'fast' as const },
  { id: 't2', label: '给函数补单元测试', lane: 'fast' as const },
  { id: 't3', label: '跨 6 个文件重构模块', lane: 'flagship' as const },
  { id: 't4', label: '排查偶发异步并发 Bug', lane: 'flagship' as const },
];

const API_TURNS = [
  { turn: 'T1', tokens: '5.0k', pct: 28 },
  { turn: 'T2', tokens: '6.5k', pct: 40 },
  { turn: 'T3', tokens: '8.0k', pct: 58 },
  { turn: 'T5', tokens: '11.0k', pct: 86 },
];

const MANUAL_STEPS = [
  { step: '01', place: '终端 → 聊天框', desc: '复制红字报错粘贴进网页' },
  { step: '02', place: '编辑器 → 聊天框', desc: 'AI 说还要看 search.mjs，再贴一遍' },
  { step: '03', place: '编辑器 → 聊天框', desc: 'AI 说还要看 scanner.mjs，再贴一遍' },
  { step: '04', place: '聊天框 → 终端', desc: '自己找行号粘贴改完，重跑又报错…' },
];

const AGENT_LINES = [
  { prompt: '$ npm test', tag: '1. 自己跑测试', out: '✖ missing directory returns DIR_NOT_FOUND (thrown!)', tone: 'text-rose-300' },
  { prompt: 'read src/services/scanner.mjs', tag: '2. 翻源码找根因', out: 'returns { ok: false, reason: "DIR_NOT_FOUND" }', tone: 'text-sky-300' },
  { prompt: 'edit src/commands/search.mjs', tag: '3. 精准局部改 3 行', out: '- if (!scanned)\n+ if (!scanned.ok) return { ok: false, error: scanned.reason };', tone: 'text-amber-300' },
  { prompt: '$ npm test', tag: '4. 自己复测交卷', out: '✔ tests 3  ✔ pass 3  ✔ fail 0  (40ms)', tone: 'text-emerald-300' },
];

const FOUR_PUZZLES = [
  { num: '01', q: '为什么明明不知道，却总能一本正经编得像真的？', hint: 'EP 02 第 3 站：自回归接龙与幻觉' },
  { num: '02', q: '为什么聊着聊着突然像“失忆”一样绕圈变笨？', hint: 'EP 02 第 2 站 & EP 04：注意力稀释' },
  { num: '03', q: '为什么有时问个普通问题，后台要思考半分钟、账单翻倍？', hint: 'EP 02 第 4 站 & EP 03：隐藏思考税' },
  { num: '04', q: '它明明只是文字预测机器，怎么能改你硬盘里的文件？', hint: 'EP 02 第 4 站 & EP 05：Tool Call + Harness' },
];

const COURSE_NODES = [
  { ep: 'EP 01', slug: '01-landscape', title: '体验与全景', note: '大脑 / 工作台 / 手脚 & 生态' },
  { ep: 'EP 02', slug: '02-principles', title: 'LLM 原理课', note: 'Token · 语义地图 · 注意力 · 接龙' },
  { ep: 'EP 03', slug: '03-models-eval', title: '选型与评测', note: '5 维评测 · 盲测反转 · 路由' },
  { ep: 'EP 04', slug: '04-context-cache', title: '上下文与缓存', note: 'note-cli 第 1 幕：重发/噪声/缓存' },
  { ep: 'EP 05', slug: '05-agent-harness', title: 'Agent 与护栏', note: 'note-cli 第 2 幕：循环/MCP/安全' },
  { ep: 'EP 06', slug: '06-build-project', title: '实战交付项目', note: 'note-cli 第 3 幕：SPEC 与 63.0×' },
  { ep: 'EP 07', slug: '07-extensions', title: '进阶拓展工具箱', note: '本地部署 · 多模态 Eval · Workflow' },
];

export const Ep01Act1 = memo(function Ep01Act1({
  t,
  onSeek,
}: {
  t: number;
  onSeek: (sec: number) => void;
}) {
  const act1Phase = t < S1B_START ? 's1a' : t < S1C_START ? 's1b' : 's1c';
  const manualProgress = Math.min(4, Math.max(1, Math.ceil(seg(t, BM['a1-manual-1'].start, S1A_END - 2) * 4)));
  const agentProgress = Math.min(4, Math.max(1, Math.ceil(seg(t, S1B_START, S1B_END - 2) * 4)));

  return (
    <>
      {/* SCENE 1A: Web Chat Manual Loop */}
      <ActTransitionLayer t={t} start={S1A_START} end={S1A_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                SCENE 1A · 隔着电话线的“远程顾问”
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                在网页聊天框里修 <code className="text-amber-700">note-cli</code>：你才是它的人肉手脚
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT1_PHASES} activePhaseId={act1Phase} onSeekPhase={onSeek} />
          </div>

          <SubSceneTransition sceneKey={t < BM['a1-manual-1'].start ? 'hook' : 'manual'}>
            {t < BM['a1-manual-1'].start ? (
              <div className="grid flex-1 grid-cols-2 gap-8 items-center">
                <StageReveal delayMs={0} active={t < BM['a1-divide'].start} dimmed={t >= BM['a1-divide'].start}>
                  <div className="rounded-3xl bg-white ring-1 ring-stone-900/[0.06] border border-stone-200/80 p-10 shadow-sm space-y-4 text-center h-full">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-stone-700">
                      <MessageSquare className="h-8 w-8" />
                    </div>
                    <div className="text-[24px] font-extrabold text-stone-900">远程顾问（网页聊天）</div>
                    <p className="text-[15.5px] leading-relaxed text-stone-600">
                      很博学，但看不见你的屏幕、碰不到你的键盘——所有操作全靠你口头转述。
                    </p>
                  </div>
                </StageReveal>
                <StageReveal delayMs={120} active={t >= BM['a1-divide'].start}>
                  <div className="rounded-3xl border border-emerald-300/80 ring-1 ring-emerald-600/[0.12] bg-emerald-50/45 p-10 shadow-sm space-y-4 text-center h-full">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                      <Terminal className="h-8 w-8" />
                    </div>
                    <div className="text-[24px] font-extrabold text-emerald-950">数字员工（Coding Agent）</div>
                    <p className="text-[15.5px] leading-relaxed text-emerald-900/90">
                      直接坐到你工位上：自己看报错、自己翻源码、自己改代码、自己跑测试验收。
                    </p>
                  </div>
                </StageReveal>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-center gap-5">
                {/* Animated manual bounce diagram */}
                <div className="rounded-3xl border border-amber-200/80 ring-1 ring-stone-900/[0.05] bg-white px-8 py-5 shadow-sm">
                  <div className="grid grid-cols-5 items-center gap-3 text-center">
                    <div className={`rounded-2xl border px-4 py-3 transition-all ${manualProgress === 1 || manualProgress === 4 ? 'border-amber-400 ring-1 ring-amber-500/20 bg-amber-50/70 shadow-2xs' : 'border-stone-200 bg-stone-50'}`}>
                      <div className="text-[14px] font-extrabold text-stone-900">本地终端 / 编辑器</div>
                      <div className="text-[11.5px] text-stone-500 mt-0.5">报错与源代码</div>
                    </div>
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className={`font-mono text-[11px] font-bold ${manualProgress === 1 || manualProgress === 2 || manualProgress === 3 ? 'text-amber-700' : 'text-stone-400'}`}>
                        {manualProgress === 4 ? '← 粘贴改动' : '复制过去 →'}
                      </span>
                      <div className="h-1 w-full rounded-full bg-stone-200 overflow-hidden">
                        <div className={`h-full rounded-full bg-amber-500 transition-all duration-500 ${manualProgress === 4 ? 'w-full' : 'w-2/3'}`} />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-stone-800 bg-stone-900 px-4 py-3 text-white shadow-sm">
                      <div className="text-[14px] font-extrabold text-amber-300">你（复制粘贴）</div>
                      <div className="text-[11px] font-mono text-stone-300 mt-0.5">第 {manualProgress} / 4 次搬运</div>
                    </div>
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className={`font-mono text-[11px] font-bold ${manualProgress === 4 ? 'text-amber-700' : 'text-stone-600'}`}>
                        {manualProgress === 4 ? '← 复制建议' : '粘贴提问 →'}
                      </span>
                      <div className="h-1 w-full rounded-full bg-stone-200 overflow-hidden">
                        <div className={`h-full rounded-full bg-stone-700 transition-all duration-500 ${manualProgress === 4 ? 'w-full' : 'w-2/3'}`} />
                      </div>
                    </div>
                    <div className={`rounded-2xl border px-4 py-3 transition-all ${manualProgress === 2 || manualProgress === 3 ? 'border-blue-400 ring-1 ring-blue-500/20 bg-blue-50/70 shadow-2xs' : 'border-stone-200 bg-stone-50'}`}>
                      <div className="text-[14px] font-extrabold text-stone-900">网页聊天框</div>
                      <div className="text-[11.5px] text-stone-500 mt-0.5">看不到本地文件</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-4">
                  {MANUAL_STEPS.map((st, idx) => (
                    <StageReveal
                      key={st.step}
                      delayMs={idx * 110}
                      show={idx < manualProgress}
                      active={idx === manualProgress - 1}
                      dimmed={idx !== manualProgress - 1}
                    >
                      <div
                        className={`rounded-3xl border ring-1 ring-stone-900/[0.05] p-5 shadow-2xs flex flex-col justify-between transition-all duration-500 h-full ${
                          idx === manualProgress - 1 ? 'border-amber-400 bg-amber-50/40' : 'border-stone-200/80 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[13px] font-bold text-amber-700">STEP {st.step}</span>
                          <ClipboardCopy className="h-5 w-5 text-stone-400" />
                        </div>
                        <div className="mt-4 text-[16px] font-extrabold text-stone-900">{st.place}</div>
                        <div className="mt-1.5 text-[13.5px] leading-relaxed text-stone-600">{st.desc}</div>
                      </div>
                    </StageReveal>
                  ))}
                </div>
                <StageReveal delayMs={330} show={manualProgress >= 2}>
                  <div className="mx-auto w-fit rounded-2xl bg-amber-50/80 border border-amber-200/80 ring-1 ring-amber-500/[0.08] px-8 py-3.5 text-[15.5px] font-bold text-amber-950">
                    看屏幕、动键盘、跑验证的活，其实全落在你身上。
                  </div>
                </StageReveal>
              </div>
            )}
          </SubSceneTransition>
        </div>
      </ActTransitionLayer>

      {/* SCENE 1B: Live OpenCode Fix Replay */}
      <ActTransitionLayer t={t} start={S1B_START} end={S1B_END}>
        <div className="flex h-full flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                SCENE 1B · 真实录屏回放（OpenCode 修复 note-cli 跨文件 Bug）
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                只发一句话：它自己查、改、测、交卷
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT1_PHASES} activePhaseId={act1Phase} onSeekPhase={onSeek} />
          </div>

          <div className="flex-1 rounded-3xl bg-stone-950 p-7 shadow-xl border border-stone-800 flex flex-col justify-between font-mono">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3 text-[12px] text-stone-400">
              <span>~/note-cli · OpenCode (deepseek-flash)</span>
              <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-emerald-300 font-bold">
                真实录屏 · 0 行人工复制粘贴
              </span>
            </div>
            <div className="my-auto space-y-4 py-2">
              {AGENT_LINES.map((ln, idx) => (
                <div
                  key={ln.tag}
                  style={{ opacity: idx < agentProgress ? 1 : 0.14 }}
                  className="rounded-2xl bg-stone-900/90 border border-stone-800 px-5 py-3.5 transition-opacity duration-500"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[13.5px] font-bold text-white">{ln.prompt}</span>
                    <span className="text-[11px] font-sans font-bold text-amber-300">{ln.tag}</span>
                  </div>
                  <pre className={`text-[13px] whitespace-pre-wrap leading-relaxed ${ln.tone}`}>{ln.out}</pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 1C: The 3-Part Unifying Mental Model */}
      <ActTransitionLayer t={t} start={S1C_START} end={S1C_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                SCENE 1C · 全课最重要、也最不过时的三元总公式
              </div>
              <h2 className="text-[30px] font-extrabold text-stone-900 mt-1">
                今天的 AI 工具 = 大脑 + 工作台 + 手脚
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT1_PHASES} activePhaseId={act1Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-11 items-center gap-4">
            <StageReveal delayMs={0} className="col-span-3">
              <div className="rounded-3xl border border-blue-300/80 ring-1 ring-blue-600/[0.1] bg-blue-50/45 p-8 text-center shadow-sm space-y-3">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
                  <Brain className="h-8 w-8" />
                </div>
                <div className="text-[22px] font-extrabold text-stone-900">① 大脑</div>
                <div className="font-mono text-[12.5px] font-bold text-blue-700">云端 LLM 模型</div>
                <p className="text-[14px] text-stone-700 leading-relaxed">
                  负责思考与推理，但<strong>只能文字进、文字出</strong>。
                </p>
              </div>
            </StageReveal>

            <div className="col-span-1 text-center text-[34px] font-black text-stone-300">+</div>

            <StageReveal delayMs={110} className="col-span-3">
              <div className="rounded-3xl border border-amber-300/80 ring-1 ring-amber-600/[0.1] bg-amber-50/45 p-8 text-center shadow-sm space-y-3">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500 text-stone-950">
                  <Layers className="h-8 w-8" />
                </div>
                <div className="text-[22px] font-extrabold text-stone-900">② 工作台</div>
                <div className="font-mono text-[12.5px] font-bold text-amber-800">Context 上下文</div>
                <p className="text-[14px] text-stone-700 leading-relaxed">
                  这一轮摊开摆给它看的规矩、文件与报错信息。
                </p>
              </div>
            </StageReveal>

            <div className="col-span-1 text-center text-[34px] font-black text-stone-300">+</div>

            <StageReveal delayMs={220} className="col-span-3">
              <div className="rounded-3xl border border-emerald-300/80 ring-1 ring-emerald-600/[0.1] bg-emerald-50/45 p-8 text-center shadow-sm space-y-3">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                  <Terminal className="h-8 w-8" />
                </div>
                <div className="text-[22px] font-extrabold text-stone-900">③ 手脚与外壳</div>
                <div className="font-mono text-[12.5px] font-bold text-emerald-700">本地 Harness</div>
                <p className="text-[14px] text-stone-700 leading-relaxed">
                  真正替它敲命令、改文件、跑测试和拦风险。
                </p>
              </div>
            </StageReveal>
          </div>

          <StageReveal delayMs={330} show={t >= BM['a1-tri-model'].start + 1.5}>
            <div className="rounded-2xl bg-stone-900 px-8 py-4 text-center text-[15.5px] text-stone-100">
              分清这 3 个角色，产品名就容易归类了。接下来我们先看<strong className="text-amber-300">「大脑」阵营</strong>。
            </div>
          </StageReveal>
        </div>
      </ActTransitionLayer>
    </>
  );
});

export const Ep01Act2 = memo(function Ep01Act2({
  t,
  onSeek,
}: {
  t: number;
  onSeek: (sec: number) => void;
}) {
  const act2Phase = t < S2B_START ? 's2a' : t < S2C_START ? 's2b' : t < S2D_START ? 's2c' : 's2d';
  const tierProgress = Math.min(4, Math.max(1, Math.ceil(seg(t, S2C_START, S2C_END - 2) * 4)));
  const subProgress = seg(t, S2D_START, BM['a2-billing-api'].start + 4);
  const subMeterPct = Math.min(100, Math.round(25 + subProgress * 75));
  const subCooled = subMeterPct >= 98;
  const apiTurnIdx = Math.min(3, Math.max(0, Math.floor(seg(t, BM['a2-billing-api'].start - 2, S2D_END - 2) * 4)));

  return (
    <>
      {/* SCENE 2A: Closed-Source Giants */}
      <ActTransitionLayer t={t} start={S2A_START} end={S2A_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                SCENE 2A · 闭源第一梯队（只提供 API 与订阅 · 快照 {snapshot.recorded_at}）
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                看新模型不用死记版本号，先认准闭源三巨头各自强在哪
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-3 gap-6 items-stretch">
            {snapshot.closed_source_camps.map((c, idx) => {
              const anySpot = t >= BM['a2-closed-openai'].start;
              const highlight =
                (c.id === 'openai' && t >= BM['a2-closed-openai'].start && t < BM['a2-closed-claude-gemini'].start) ||
                (c.id !== 'openai' && t >= BM['a2-closed-claude-gemini'].start);
              return (
                <StageReveal
                  key={c.id}
                  delayMs={idx * 110}
                  active={highlight}
                  dimmed={anySpot && !highlight}
                  className="h-full"
                >
                  <div
                    className={`rounded-3xl border p-7 flex flex-col justify-between transition-all h-full ${
                      highlight
                        ? 'border-blue-400 ring-1 ring-blue-600/[0.14] bg-white shadow-sm -translate-y-0.5'
                        : 'border-stone-200/80 ring-1 ring-stone-900/[0.05] bg-white/85'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[24px] font-extrabold text-stone-900">{c.vendor}</span>
                        <Globe className="h-6 w-6 text-blue-600" />
                      </div>
                      <div className="space-y-1 font-mono text-[13.5px]">
                        <div className="text-blue-700 font-bold">旗舰：{c.flagship}</div>
                        <div className="text-stone-600">主力：{c.workhorse}</div>
                      </div>
                      <p className="text-[15px] leading-relaxed text-stone-700">
                        {c.id === 'openai'
                          ? '综合能力与长任务代表，支持原生音视频和多步规划，与 Codex 工具链衔接紧密。'
                          : c.id === 'anthropic'
                            ? '跨文件代码修改与按要求执行细节比较稳定，配合原厂 Claude Code 适合重度编码。'
                            : '原生多模态和长文档能力突出，适合直接处理几百页 PDF、长音频或长视频。'}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-stone-100 text-[12.5px] font-bold text-stone-500">
                      模态：{c.modalities}
                    </div>
                  </div>
                </StageReveal>
              );
            })}
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 2B: Open Weights Revolution & Cake Analogy */}
      <ActTransitionLayer t={t} start={S2B_START} end={S2B_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                SCENE 2B · 开源权重（Open Weights）：低价 API 与常见误区
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                DeepSeek 与通义千问：几十分之一的价格，以及常见误区澄清
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
            <StageReveal
              delayMs={0}
              active={t < BM['a2-open-myth'].start}
              dimmed={t >= BM['a2-open-myth'].start}
              className="h-full"
            >
              <div className="rounded-3xl border border-emerald-300/80 ring-1 ring-emerald-600/[0.1] bg-emerald-50/35 p-8 flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[12px] font-bold text-white">
                    <CheckCircle2 className="h-4 w-4" /> 开源权重阵营 · 极高性价比
                  </span>
                  <div className="space-y-3">
                    {snapshot.open_weight_camps.map((c) => (
                      <div key={c.id} className="rounded-2xl bg-white border border-emerald-200/80 ring-1 ring-stone-900/[0.04] p-4">
                        <div className="flex justify-between items-center">
                          <span className="text-[19px] font-extrabold text-stone-900">{c.vendor}</span>
                          <span className="font-mono text-[12px] font-bold text-emerald-700">{c.flagship}</span>
                        </div>
                        <div className="mt-1 text-[13.5px] text-stone-600">主力：{c.workhorse}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 mt-4">
                  <div className="flex justify-between text-[13px] font-bold">
                    <span>闭源旗舰输入参考</span>
                    <span className="font-mono text-stone-600">$3 – $15 / 1M</span>
                  </div>
                  <div className="h-4 rounded-full bg-stone-200 overflow-hidden"><div className="h-full w-full bg-blue-600 rounded-full" /></div>
                  <div className="flex justify-between text-[13px] font-bold">
                    <span>DeepSeek-V4.1-Flash（本站实录）</span>
                    <span className="font-mono text-emerald-700">$0.27 / 1M</span>
                  </div>
                  <div className="h-4 rounded-full bg-stone-200 overflow-hidden"><div className="h-full w-[8%] bg-emerald-600 rounded-full" /></div>
                </div>
              </div>
            </StageReveal>

            <StageReveal
              delayMs={120}
              show={t >= BM['a2-open-myth'].start}
              active={t >= BM['a2-open-myth'].start}
              className="h-full"
            >
              <div className="rounded-3xl border border-amber-300/80 ring-1 ring-amber-600/[0.1] bg-amber-50/40 p-8 flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="text-[22px] font-extrabold text-amber-950">
                    避开高频误区：开源权重 ≠ 完全开源
                  </div>
                  <div className="rounded-2xl bg-white border border-amber-200/80 ring-1 ring-stone-900/[0.04] p-5 space-y-2">
                    <div className="text-[17px] font-extrabold text-emerald-800">🎂 免费送你的：烤好的成品蛋糕与模具</div>
                    <p className="text-[14.5px] text-stone-700 leading-relaxed">
                      你可以下载权重搬回家自己切着吃（私有部署 / 内网运行）。
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white border border-stone-200/80 ring-1 ring-stone-900/[0.04] p-5 space-y-2">
                    <div className="text-[17px] font-extrabold text-stone-800">🔒 通常未公开的：完整烘焙秘方</div>
                    <p className="text-[14.5px] text-stone-600 leading-relaxed">
                      训练数据清洗来源、配比细节与火候流程往往并不公开。
                    </p>
                  </div>
                </div>
                <div className="text-[13.5px] font-semibold text-amber-900">
                  本站全部 8 组实录均基于 DeepSeek 官方 API，成本极低且复现透明。
                </div>
              </div>
            </StageReveal>
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 2C: Chief Architect vs Daily Engineer Tiers */}
      <ActTransitionLayer t={t} start={S2C_START} end={S2C_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-stone-600 uppercase">
                SCENE 2C · 纵向档位分工：别杀鸡用牛刀
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                首席架构师 vs 熟练工程师：80% 日常活不该用最贵模型
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={onSeek} />
          </div>

          <div className="flex flex-1 flex-col justify-between gap-4">
            {/* Live task routing strip */}
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3.5 shadow-sm">
              <div className="text-[12px] font-mono font-bold text-stone-500 mb-2">
                按任务自动分流（随进度依次归类）
              </div>
              <div className="grid grid-cols-4 gap-3">
                {TIER_TASKS.map((task, idx) => {
                  const active = idx < tierProgress;
                  const isFast = task.lane === 'fast';
                  return (
                    <div
                      key={task.id}
                      className={`rounded-xl border px-3 py-2.5 text-[13px] font-bold transition-all duration-500 ${
                        !active
                          ? 'border-stone-200 bg-stone-50 text-stone-400 opacity-50'
                          : isFast
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-950 shadow-2xs'
                            : 'border-blue-400 bg-blue-50 text-blue-950 shadow-2xs'
                      }`}
                    >
                      <div>{task.label}</div>
                      <div className={`mt-1 font-mono text-[11px] ${!active ? 'text-stone-400' : isFast ? 'text-emerald-700' : 'text-blue-700'}`}>
                        {active ? (isFast ? '← 主力快档' : '旗舰推理档 →') : '等待分配…'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
              <StageReveal delayMs={0} className="h-full">
                <div className="rounded-3xl border border-emerald-300/80 ring-1 ring-emerald-600/[0.1] bg-white p-7 shadow-sm flex flex-col justify-between h-full">
                  <div className="space-y-3">
                    <div className="inline-flex rounded-full bg-emerald-100 px-3.5 py-1 font-mono text-[13px] font-bold text-emerald-800">
                      ~80% 日常任务 · 熟练工程师
                    </div>
                    <h3 className="text-[24px] font-extrabold text-stone-900">高频主力快档</h3>
                    <div className="font-mono text-[14px] text-emerald-700 font-bold">
                      Flash / Sol / Helium
                    </div>
                    <ul className="space-y-2 text-[14.5px] text-stone-700">
                      <li>• 日常查错、局部改写代码</li>
                      <li>• 写单元测试、整理文档、摘要</li>
                      <li>• 响应快、单价低、试错成本小</li>
                    </ul>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {TIER_TASKS.filter((tk) => tk.lane === 'fast').map((tk, i) => (
                      <div
                        key={tk.id}
                        style={{ opacity: i < tierProgress ? 1 : 0.18 }}
                        className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[12.5px] font-bold text-emerald-900 transition-opacity duration-500"
                      >
                        已接入：{tk.label}
                      </div>
                    ))}
                  </div>
                </div>
              </StageReveal>
              <StageReveal delayMs={110} className="h-full">
                <div className="rounded-3xl border border-blue-300/80 ring-1 ring-blue-600/[0.1] bg-white p-7 shadow-sm flex flex-col justify-between h-full">
                  <div className="space-y-3">
                    <div className="inline-flex rounded-full bg-blue-100 px-3.5 py-1 font-mono text-[13px] font-bold text-blue-800">
                      ~20% 硬骨头 · 首席架构师
                    </div>
                    <h3 className="text-[24px] font-extrabold text-stone-900">旗舰推理档</h3>
                    <div className="font-mono text-[14px] text-blue-700 font-bold">
                      Opus / Astra / Pro
                    </div>
                    <ul className="space-y-2 text-[14.5px] text-stone-700">
                      <li>• 跨模块复杂架构设计</li>
                      <li>• 难查的异步并发 Bug 排查</li>
                      <li>• 高风险技术方案评审</li>
                    </ul>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {TIER_TASKS.filter((tk) => tk.lane === 'flagship').map((tk, i) => (
                      <div
                        key={tk.id}
                        style={{ opacity: i + 2 < tierProgress ? 1 : 0.18 }}
                        className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-[12.5px] font-bold text-blue-900 transition-opacity duration-500"
                      >
                        已接入：{tk.label}
                      </div>
                    ))}
                  </div>
                </div>
              </StageReveal>
            </div>
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 2D: Subscription Buffet vs API À La Carte */}
      <ActTransitionLayer t={t} start={S2D_START} end={S2D_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                SCENE 2D · 怎么花钱最不亏？两种计费逻辑
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                包月订阅（自助餐） vs 按量 API（单点结账）
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
            <StageReveal delayMs={0} active={t < BM['a2-billing-api'].start} dimmed={t >= BM['a2-billing-api'].start} className="h-full">
              <div className="rounded-3xl border border-stone-300/90 ring-1 ring-stone-900/[0.06] bg-white p-8 shadow-sm flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-900 text-amber-300">
                      <Utensils className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-[23px] font-extrabold text-stone-900">包月订阅 ≈ 自助餐</div>
                      <div className="font-mono text-[12.5px] text-stone-500">例如 $20 / 月</div>
                    </div>
                  </div>
                  <p className="text-[15px] leading-relaxed text-stone-700">
                    平台按大多数人的平均用量摊平成本，日常使用省心。
                  </p>
                  <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[12.5px] font-bold text-stone-800">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                        每 5 小时滑动限额
                      </span>
                      <span className={`font-mono ${subCooled ? 'text-rose-700' : 'text-stone-700'}`}>
                        {subMeterPct}% {subCooled ? '· 冷却等待恢复' : '· 消耗中'}
                      </span>
                    </div>
                    <div className="h-3.5 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${subCooled ? 'bg-rose-500' : 'bg-amber-500'}`}
                        style={{ width: `${subMeterPct}%` }}
                      />
                    </div>
                    <div className="text-[12.5px] text-stone-600">
                      {subCooled ? '触顶冷却后，窗口向前滑动会逐步恢复额度。' : '重度连跑会较快填满窗口，需要等冷却或升档。'}
                    </div>
                  </div>
                </div>
              </div>
            </StageReveal>
            <StageReveal delayMs={110} active={t >= BM['a2-billing-api'].start} dimmed={t < BM['a2-billing-api'].start} className="h-full">
              <div className="rounded-3xl border border-amber-300/80 ring-1 ring-amber-600/[0.1] bg-amber-50/35 p-8 shadow-sm flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-stone-950">
                      <Sparkles className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-[23px] font-extrabold text-stone-900">按量 API ≈ 单点结账</div>
                      <div className="font-mono text-[12.5px] text-amber-800">无月租 · 按 Token 结算</div>
                    </div>
                  </div>
                  <p className="text-[15px] leading-relaxed text-stone-700">
                    用多少付多少，可自由接进 <strong>OpenCode / Pi</strong> 或你自己的脚本。
                  </p>
                  <div className="rounded-2xl bg-white border border-amber-200/80 ring-1 ring-stone-900/[0.04] p-4 space-y-2">
                    <div className="flex items-center justify-between text-[12.5px] font-bold text-amber-950">
                      <span>每轮发送的输入 Token（含历史重发）</span>
                      <span className="font-mono text-amber-700">{API_TURNS[apiTurnIdx].turn} · {API_TURNS[apiTurnIdx].tokens}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 items-end h-12 pt-1">
                      {API_TURNS.map((item, idx) => (
                        <div key={item.turn} className="flex flex-col items-center gap-1 h-full justify-end">
                          <div
                            className={`w-full rounded-t-md transition-all duration-300 ${idx <= apiTurnIdx ? 'bg-amber-500' : 'bg-stone-200'}`}
                            style={{ height: `${item.pct}%` }}
                          />
                          <span className="font-mono text-[10px] text-stone-600">{item.turn}</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-[12.5px] text-amber-900">
                      <strong>伏笔 → EP 04：</strong>对话每多一轮，历史都要重发一遍。没管好上下文会让账单越滚越大。
                    </div>
                  </div>
                </div>
              </div>
            </StageReveal>
          </div>
        </div>
      </ActTransitionLayer>
    </>
  );
});

export const Ep01Act3 = memo(function Ep01Act3({
  t,
  onSeek,
}: {
  t: number;
  onSeek: (sec: number) => void;
}) {
  const act3Phase = t < S3B_START ? 's3a' : t < S3C_START ? 's3b' : t < S3D_START ? 's3c' : 's3d';

  return (
    <>
      {/* SCENE 3A: Tool Form 1 - Web Chat & The Local Wall */}
      <ActTransitionLayer t={t} start={S3A_START} end={S3A_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-stone-600 uppercase">
                SCENE 3A · 主流工具 3 大形态（1 / 3）
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                网页 / 桌面对话：零门槛王牌，但挡在一堵物理墙外
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-12 gap-6 items-stretch">
            <StageReveal delayMs={0} className="col-span-7 h-full">
              <div className="rounded-3xl border border-stone-200/80 ring-1 ring-stone-900/[0.05] bg-white p-7 shadow-sm flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="h-8 w-8 text-stone-800" />
                    <div className="text-[22px] font-extrabold text-stone-900">ChatGPT / Claude / Gemini / DeepSeek Web</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[15px]">
                    <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-4 text-emerald-950">
                      <strong>绝对强项</strong><br />学陌生概念、拆需求、润色文档、随手传截图和 PDF。
                    </div>
                    <div className="rounded-2xl bg-blue-50/80 border border-blue-200/80 p-4 text-blue-950">
                      <strong>门槛最低</strong><br />打开浏览器就能聊，手机电脑随时接续，零配置。
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 text-[14px] text-stone-600">
                  只要你的任务不涉及改本地多文件，它至今都是最舒服的起点。
                </div>
              </div>
            </StageReveal>
            <StageReveal delayMs={120} show={t >= BM['a3-web-wall'].start} active={t >= BM['a3-web-wall'].start} className="col-span-5 h-full">
              <div className="rounded-3xl border border-dashed border-rose-300 ring-1 ring-rose-500/[0.08] bg-rose-50/45 p-8 flex flex-col items-center justify-center text-center space-y-4 h-full">
                <Lock className="h-12 w-12 text-rose-600" />
                <div className="text-[22px] font-extrabold text-rose-950">跨不过的物理隔离墙</div>
                <p className="text-[15px] leading-relaxed text-rose-900">
                  碰不到你的<strong>本地硬盘、命令行终端与 Git 仓库</strong>。一旦要“改 5 个文件、跑测试、修报错”，就退回人肉搬运工。
                </p>
              </div>
            </StageReveal>
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 3B: Tool Form 2 - First-Party Terminal Agents */}
      <ActTransitionLayer t={t} start={S3B_START} end={S3B_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                SCENE 3B · 主流工具 3 大形态（2 / 3）
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                原厂终端 Agent：模型与外壳深度磨合
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
            <StageReveal delayMs={0} active={t < BM['a3-codex'].start} dimmed={t >= BM['a3-codex'].start} className="h-full">
              <div className="rounded-3xl border border-amber-300/80 ring-1 ring-amber-600/[0.1] bg-white p-7 shadow-sm flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-[24px] font-extrabold text-stone-900">Claude Code</div>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-[11.5px] font-bold text-amber-900">Anthropic 原厂</span>
                  </div>
                  <ul className="space-y-2.5 text-[15px] text-stone-700">
                    <li>• <strong>Plan Mode</strong>：先写清晰计划，确认后再动大仓库</li>
                    <li>• <strong>Sub-agents</strong>：子代理并行排查，不弄脏主上下文</li>
                    <li>• <strong>deny-first 权限拦截</strong>：大型重构口碑标杆</li>
                  </ul>
                </div>
                <div className="mt-4 pt-3 border-t border-stone-100 text-[13px] text-stone-500">
                  取舍：强绑定 Anthropic 生态，重度连跑易撞 5 小时限额。
                </div>
              </div>
            </StageReveal>
            <StageReveal delayMs={110} show={t >= BM['a3-codex'].start} active={t >= BM['a3-codex'].start} className="h-full">
              <div className="rounded-3xl border border-sky-300/80 ring-1 ring-sky-600/[0.1] bg-white p-7 shadow-sm flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-[24px] font-extrabold text-stone-900">OpenAI Codex CLI</div>
                    <span className="rounded-full bg-sky-100 px-3 py-1 text-[11.5px] font-bold text-sky-900">OpenAI 原厂</span>
                  </div>
                  <ul className="space-y-2.5 text-[15px] text-stone-700">
                    <li>• <strong>Rust 高性能内核</strong>：本地启动与命令执行极快</li>
                    <li>• <strong>云端并行沙盒</strong>：独立任务丢后台异步跑完交 PR</li>
                    <li>• <strong>订阅打通</strong>：直接复用 ChatGPT 订阅额度</li>
                  </ul>
                </div>
                <div className="mt-4 pt-3 border-t border-stone-100 text-[13px] text-stone-500">
                  取舍：同样绑定单一厂商，需留意云沙盒与本机环境差异。
                </div>
              </div>
            </StageReveal>
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 3C: Tool Form 3 - Open-Source Harnesses (OpenCode vs Pi) */}
      <ActTransitionLayer t={t} start={S3C_START} end={S3C_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                SCENE 3C · 主流工具 3 大形态（3 / 3 · 模型无关）
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                开源 Harness：全功能瑞士军刀 OpenCode vs 玻璃引擎盖 Pi
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
            <StageReveal delayMs={0} active={t < BM['a3-oss-pi'].start} dimmed={t >= BM['a3-oss-pi'].start} className="h-full">
              <div className="rounded-3xl border border-stone-200/90 ring-1 ring-stone-900/[0.05] bg-white p-8 flex flex-col justify-between shadow-sm h-full">
                <div className="space-y-3">
                  <span className="rounded-full bg-stone-100 px-3 py-1 font-mono text-[12px] font-bold text-stone-700">全功能套件</span>
                  <div className="text-[26px] font-extrabold text-stone-900">OpenCode</div>
                  <p className="text-[15px] leading-relaxed text-stone-600">
                    MIT 开源，内置完整工具集、LSP 与权限交互，支持 75+ 服务商与本地 Ollama，开箱接近原厂体验。
                  </p>
                </div>
                <div className="space-y-2 mt-4 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[13px] text-stone-700">
                  <div className="font-bold text-stone-900">特点：全功能、开箱顺手</div>
                  <div>自带完整工具集与 LSP；同题实测总 Token 与首轮前缀对比留到 <strong>EP 05</strong> 揭晓。</div>
                </div>
              </div>
            </StageReveal>
            <StageReveal delayMs={110} show={t >= BM['a3-oss-pi'].start} active={t >= BM['a3-oss-pi'].start} className="h-full">
              <div className="rounded-3xl border border-emerald-300/80 ring-1 ring-emerald-600/[0.1] bg-emerald-50/35 p-8 flex flex-col justify-between shadow-sm h-full">
                <div className="space-y-3">
                  <span className="rounded-full bg-emerald-600 px-3 py-1 font-mono text-[12px] font-bold text-white">极简透明</span>
                  <div className="text-[26px] font-extrabold text-emerald-950">Pi（只有 4 个工具）</div>
                  <p className="text-[15px] leading-relaxed text-emerald-900">
                    只有 <code className="font-mono font-bold">read / write / edit / bash</code>，像装了透明玻璃引擎盖的跑车，最适合看清底层！
                  </p>
                </div>
                <div className="space-y-2 mt-4 rounded-2xl border border-emerald-200/80 bg-white/85 px-4 py-3 text-[13px] text-emerald-900">
                  <div className="font-bold">特点：前缀轻、透明度高</div>
                  <div>和 OpenCode 同题实测到底能省多少？留到 <strong>EP 05</strong> 翻开真实账单。</div>
                </div>
              </div>
            </StageReveal>
          </div>
        </div>
      </ActTransitionLayer>

      {/* SCENE 3D: 30-Second Decision Playbook */}
      <ActTransitionLayer t={t} start={S3D_START} end={S3D_END}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                SCENE 3D · 按需求选工具
              </div>
              <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                别纠结，按你当下的需求 30 秒对号入座
              </h2>
            </div>
            <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={onSeek} />
          </div>

          <div className="grid flex-1 grid-cols-3 gap-6 items-stretch">
            <StageReveal delayMs={0} className="h-full">
              <div className="rounded-3xl border border-stone-200/80 ring-1 ring-stone-900/[0.05] bg-white p-8 flex flex-col justify-between shadow-sm h-full">
                <div className="space-y-3">
                  <MessageSquare className="h-9 w-9 text-stone-700" />
                  <div className="text-[14px] font-bold text-stone-500">如果你只查资料、学概念、写文案</div>
                  <div className="text-[24px] font-extrabold text-stone-900">网页对话就够了</div>
                </div>
                <div className="text-[13.5px] text-stone-600">ChatGPT / Claude / Gemini / DeepSeek Web</div>
              </div>
            </StageReveal>
            <StageReveal delayMs={110} className="h-full">
              <div className="rounded-3xl border border-amber-300/80 ring-1 ring-amber-600/[0.1] bg-amber-50/35 p-8 flex flex-col justify-between shadow-sm h-full">
                <div className="space-y-3">
                  <ShieldCheck className="h-9 w-9 text-amber-700" />
                  <div className="text-[14px] font-bold text-amber-800">如果经常改大仓库且预算充足</div>
                  <div className="text-[24px] font-extrabold text-stone-900">Claude Code / Codex</div>
                </div>
                <div className="text-[13.5px] text-amber-950">享受模型与外壳深度联合调优</div>
              </div>
            </StageReveal>
            <StageReveal delayMs={220} show={t >= BM['a3-playbook-2'].start} active={t >= BM['a3-playbook-2'].start} className="h-full">
              <div className="rounded-3xl border border-emerald-300/80 ring-1 ring-emerald-600/[0.1] bg-emerald-50/35 p-8 flex flex-col justify-between shadow-sm h-full">
                <div className="space-y-3">
                  <Terminal className="h-9 w-9 text-emerald-700" />
                  <div className="text-[14px] font-bold text-emerald-800">想压低成本、自由换模型 &amp; 学底层</div>
                  <div className="text-[24px] font-extrabold text-emerald-950">OpenCode / Pi</div>
                </div>
                <div className="text-[13.5px] text-emerald-900">本课实战（EP 06）直接带你上手。</div>
              </div>
            </StageReveal>
          </div>
        </div>
      </ActTransitionLayer>
    </>
  );
});

export const Ep01Act4 = memo(function Ep01Act4({
  t,
  onJumpChapter,
  onMarkChapterRead,
  onNextChapter,
}: {
  t: number;
  onJumpChapter: (slug: string) => void;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
}) {
  return (
    <ActTransitionLayer t={t} start={S4A_START} end={S4A_END} isLast>
      <div className="flex h-full flex-col justify-between gap-5">
        <div>
          <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
            SCENE 4A · 这 4 个日常怪现象，逼着我们掀开大脑引擎盖
          </div>
          <h2 className="text-[26px] font-extrabold text-stone-900 mt-1">
            {t < S4A_MAP_START ? '认真用上一周 AI，你一定会撞上这 4 个怪问题' : '全课 7 集学习地图：把这 4 个谜底逐个拆穿'}
          </h2>
        </div>

        <SubSceneTransition sceneKey={t < S4A_MAP_START ? 'puzzles' : 'map'}>
          {t < S4A_MAP_START ? (
            <div className="grid flex-1 grid-cols-2 gap-5 items-stretch">
              {FOUR_PUZZLES.map((p, idx) => (
                <StageReveal
                  key={p.num}
                  delayMs={idx * 110}
                  show={idx < 2 || t >= BM['a4-puzzle-34'].start}
                  className="h-full"
                >
                  <div className="rounded-3xl border border-amber-300/80 ring-1 ring-amber-600/[0.09] bg-amber-50/45 p-7 flex flex-col justify-between shadow-sm h-full">
                    <div className="space-y-3">
                      <div className="inline-flex items-center gap-1.5 font-mono text-[12px] font-bold text-amber-800">
                        <HelpCircle className="h-4 w-4" />
                        怪现象 {p.num}
                      </div>
                      <div className="text-[21px] font-extrabold text-stone-900 leading-snug">{p.q}</div>
                    </div>
                    <div className="text-[13px] font-semibold text-amber-900">{p.hint}</div>
                  </div>
                </StageReveal>
              ))}
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-4 gap-3 items-stretch">
              {COURSE_NODES.map((node, idx) => {
                const isCurrent = idx === 0;
                const isNext = idx === 1;
                const isTerminal = node.ep === 'EP 06';
                return (
                  <StageReveal key={node.slug} delayMs={(idx % 4) * 80} className="h-full">
                    <button
                      type="button"
                      onClick={() => onJumpChapter(node.slug)}
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer h-full w-full ${
                        isNext
                          ? 'border-blue-400 bg-blue-50/55 shadow-sm ring-1 ring-blue-500/20'
                          : isCurrent
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : isTerminal
                              ? 'border-amber-300/90 bg-amber-50/55 hover:border-amber-400 ring-1 ring-amber-600/[0.08]'
                              : 'border-stone-200/80 ring-1 ring-stone-900/[0.05] bg-white hover:border-blue-400 hover:shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className={`font-mono text-[11px] font-bold ${isCurrent ? 'text-amber-300' : isNext ? 'text-blue-700' : 'text-stone-500'}`}>
                            {node.ep}
                          </span>
                          {isNext && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">下一集</span>}
                          {isTerminal && <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-950">本地终端</span>}
                        </div>
                        <div className={`mt-2 text-[16px] font-extrabold ${isCurrent ? 'text-white' : 'text-stone-900'}`}>{node.title}</div>
                        <div className={`mt-1 text-[12px] ${isCurrent ? 'text-stone-300' : 'text-stone-600'}`}>{node.note}</div>
                      </div>
                      <div className={`mt-2 inline-flex items-center gap-1 text-[11.5px] font-bold ${isCurrent ? 'text-amber-300' : 'text-blue-600'}`}>
                        <span>{isCurrent ? '当前所在' : '进入'}</span>
                        {!isCurrent && <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />}
                      </div>
                    </button>
                  </StageReveal>
                );
              })}
              <StageReveal delayMs={320} className="h-full">
                <button
                  type="button"
                  onClick={() => {
                    onMarkChapterRead('01-landscape');
                    onNextChapter();
                  }}
                  className="flex flex-col justify-center items-center rounded-2xl border border-dashed border-blue-400 ring-1 ring-blue-500/[0.1] bg-blue-50/40 p-4 text-center hover:bg-blue-100/50 transition cursor-pointer h-full w-full"
                >
                  <PlayCircle className="h-9 w-9 text-blue-600" />
                  <div className="mt-2 text-[15px] font-extrabold text-blue-950">进入 EP 02 原理课</div>
                  <div className="mt-1 text-[11.5px] text-blue-800/80">追踪一句话在大脑里的完整旅程</div>
                </button>
              </StageReveal>
            </div>
          )}
        </SubSceneTransition>
      </div>
    </ActTransitionLayer>
  );
});
