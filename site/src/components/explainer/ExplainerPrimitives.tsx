import type { ReactNode } from 'react';
import { ArrowRight, CheckCircle2, FolderSearch, Gauge, Scale } from 'lucide-react';
import { easeInOutCubic, easeOutCubic, fadeWindow, seg } from './motion.ts';

interface ActTransitionLayerProps {
  t: number;
  start: number;
  end: number;
  isLast?: boolean;
  children: ReactNode;
}

/**
 * Transitions an act layer cleanly within the 16:9 stage with a subtle
 * entrance glide on mount and exit lift before handing off to the next act.
 */
export function ActTransitionLayer({
  t,
  start,
  end,
  isLast = false,
  children,
}: ActTransitionLayerProps) {
  const visible = t >= start - 0.01 && (isLast ? true : t < end);
  if (!visible) return null;

  const exitP =
    !isLast && t > end - 0.28 ? easeInOutCubic(seg(t, end - 0.28, end)) : 0;

  return (
    <div
      style={{
        opacity: 1 - exitP,
        transform: `translateY(${-exitP * 6}px)`,
      }}
      className="absolute inset-0 flex flex-col"
    >
      <div className="anim-stage-in flex h-full w-full flex-col">
        {children}
      </div>
    </div>
  );
}

/**
 * Re-keyed sub-scene entrance wrapper so beat-driven scene swaps within an act
 * glide in smoothly instead of snapping.
 */
export function SubSceneTransition({
  sceneKey,
  className = 'flex-1 min-h-0 flex flex-col',
  children,
}: {
  sceneKey: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div key={sceneKey} className={`anim-subscene-in ${className}`}>
      {children}
    </div>
  );
}

export interface StageRevealProps {
  show?: boolean;
  active?: boolean;
  dimmed?: boolean;
  delayMs?: number;
  placeholderLabel?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Layout-preserving progressive disclosure wrapper for guided stage choreography.
 */
export function StageReveal({
  show = true,
  active = false,
  dimmed = false,
  delayMs,
  placeholderLabel,
  className = '',
  children,
}: StageRevealProps) {
  if (show === false) {
    if (placeholderLabel) {
      return (
        <div
          className={`rounded-2xl border border-dashed border-stone-300/70 bg-stone-50/40 flex items-center justify-center text-[12px] text-stone-400 transition-all duration-300 ${className}`}
        >
          {placeholderLabel}
        </div>
      );
    }
    return (
      <div
        className={`opacity-[0.18] scale-[0.985] pointer-events-none select-none transition-all duration-300 ${className}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`anim-stage-item transition-all duration-300 ${
        dimmed && !active ? 'opacity-70' : 'opacity-100'
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface ActBridgeCardProps {
  t: number;
  start: number;
  bridgeEnd: number;
  eyebrow: string;
  fromHook: string;
  question: string;
  setupChips?: string[];
  accent?: 'amber' | 'emerald' | 'blue' | 'rose';
}

const ACCENT_STYLES: Record<
  NonNullable<ActBridgeCardProps['accent']>,
  { badge: string; eyebrow: string; chip: string; border: string; activeBg: string }
> = {
  amber: {
    badge: 'bg-amber-50 border-amber-200 text-amber-900',
    eyebrow: 'text-amber-700',
    chip: 'bg-amber-50/70 border-amber-200 text-amber-950',
    border: 'border-amber-400',
    activeBg: 'bg-amber-50/35',
  },
  emerald: {
    badge: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    eyebrow: 'text-emerald-700',
    chip: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
    border: 'border-emerald-400',
    activeBg: 'bg-emerald-50/35',
  },
  blue: {
    badge: 'bg-sky-50 border-sky-200 text-sky-900',
    eyebrow: 'text-sky-700',
    chip: 'bg-sky-50/70 border-sky-200 text-sky-950',
    border: 'border-sky-400',
    activeBg: 'bg-sky-50/35',
  },
  rose: {
    badge: 'bg-rose-50 border-rose-200 text-rose-900',
    eyebrow: 'text-rose-700',
    chip: 'bg-rose-50/70 border-rose-200 text-rose-950',
    border: 'border-rose-400',
    activeBg: 'bg-rose-50/35',
  },
};

/**
 * Centered editorial opener card shown at the start of an act to bridge from
 * the prior question and introduce the setup/control variables before running.
 */
export function ActBridgeCard({
  t,
  start,
  bridgeEnd,
  eyebrow,
  fromHook,
  question,
  setupChips = [],
  accent = 'amber',
}: ActBridgeCardProps) {
  const inStart = start <= 0.001 ? -0.5 : start - 0.25;
  const inEnd = start <= 0.001 ? -0.1 : start;
  const vis = fadeWindow(t, inStart, inEnd, bridgeEnd - 0.25, bridgeEnd);

  if (vis <= 0.005) return null;

  const palette = ACCENT_STYLES[accent];

  return (
    <div
      style={{ opacity: vis }}
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#FAF9F6]/96 backdrop-blur-xs px-12 pointer-events-none"
    >
      <div className="max-w-3xl w-full rounded-2xl bg-[#FAF9F6] ring-1 ring-stone-900/[0.07] px-9 py-8 shadow-sm text-center space-y-4">
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-[12.5px] font-medium ${palette.badge}`}
        >
          <span>{fromHook}</span>
        </div>

        <div className={`font-mono text-[12px] font-bold uppercase tracking-wider ${palette.eyebrow}`}>
          {eyebrow}
        </div>

        <h2 className="text-[28px] font-bold leading-snug tracking-tight text-stone-900">
          {question}
        </h2>

        {setupChips.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {setupChips.map((chip) => (
              <span
                key={chip}
                className={`px-3 py-1 rounded-lg border font-mono text-[12px] font-medium ${palette.chip}`}
              >
                {chip}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface SetupStepCard {
  title: string;
  subtitle?: string;
  body: string;
  bullets?: string[];
}

export type ExperimentSetupVariant = 'compare' | 'detective' | 'scale';

interface ExperimentSetupBoardProps {
  t: number;
  start: number;
  end: number;
  stepTimes: [number, number, number];
  bridgeFrom: string;
  eyebrow: string;
  heading: string;
  steps: [SetupStepCard, SetupStepCard, SetupStepCard];
  accent?: 'amber' | 'emerald' | 'blue' | 'rose';
  variant?: ExperimentSetupVariant;
}

const PLACEHOLDER_LABELS = [
  '第一步 · 正在整理实验背景…',
  '第二步 · 即将搭建实验条件…',
  '第三步 · 即将设定验收标准…',
];

/**
 * 3-step progressive experiment assembly stage shown before running an experiment.
 * Walks newcomers through WHY we run it -> HOW it is built -> WHAT criteria judge it.
 */
export function ExperimentSetupBoard({
  t,
  start,
  end,
  stepTimes,
  bridgeFrom,
  eyebrow,
  heading,
  steps,
  accent = 'amber',
  variant = 'compare',
}: ExperimentSetupBoardProps) {
  const inStart = start <= 0.001 ? -0.5 : start - 0.25;
  const inEnd = start <= 0.001 ? -0.1 : start;
  const vis = fadeWindow(t, inStart, inEnd, end - 0.25, end);

  if (vis <= 0.005) return null;

  const palette = ACCENT_STYLES[accent];
  const activeIdx = t >= stepTimes[2] ? 2 : t >= stepTimes[1] ? 1 : 0;

  const getStepAnim = (idx: number) => {
    const stepStart = stepTimes[idx];
    const unlocked = idx === 0 || t >= stepStart;
    const isCurrent = unlocked && idx === activeIdx;
    const isDone = unlocked && idx < activeIdx;
    const animP =
      idx === 0 && start <= 0.001
        ? 1
        : easeOutCubic(seg(t, stepStart, stepStart + 0.5));
    return { unlocked, isCurrent, isDone, animP };
  };

  const variantMeta =
    variant === 'detective'
      ? {
          tag: '现场排查 · CASE FILE',
          Icon: FolderSearch,
          hint: '先锁定异常现场，再逐条补齐排查线索与验证口径',
          ready: '线索已收齐 · 开始还原现场',
        }
      : variant === 'scale'
        ? {
            tag: '刻度推演 · BENCHMARK',
            Icon: Gauge,
            hint: '沿统一标尺逐步推进，先定基准刻度再读变化量',
            ready: '标尺已校准 · 开始推演对比',
          }
        : {
            tag: '对比实验 · A vs B',
            Icon: Scale,
            hint: '先看清目的、条件与验收规则，再观察实际运行过程',
            ready: '实验台已搭好 · 即将开始运行',
          };

  const VariantIcon = variantMeta.Icon;

  const renderStepCard = (
    step: SetupStepCard,
    idx: number,
    options?: { compact?: boolean; sceneCard?: boolean; stageBar?: boolean; placeholder?: string },
  ) => {
    const { unlocked, isCurrent, isDone, animP } = getStepAnim(idx);
    const compact = Boolean(options?.compact);
    const sceneCard = Boolean(options?.sceneCard);

    if (!unlocked) {
      return (
        <div
          key={step.title}
          className={`rounded-2xl border-2 border-dashed border-stone-200 bg-white/55 flex flex-col items-center justify-center text-center text-stone-400 ${
            compact ? 'p-4 flex-1 min-h-0' : 'p-5 h-full min-h-0'
          }`}
        >
          <span className="font-mono text-[11px] uppercase tracking-wider mb-1">
            {variant === 'detective' ? `CLUE 0${idx + 1}` : `STEP 0${idx + 1}`}
          </span>
          <p className="text-[13px] font-medium">
            {options?.placeholder ?? PLACEHOLDER_LABELS[idx]}
          </p>
        </div>
      );
    }

    return (
      <div
        key={step.title}
        style={{
          opacity: animP,
          transform: `translateY(${(1 - animP) * 10}px)`,
        }}
        className={`relative rounded-2xl flex flex-col justify-between transition-colors overflow-hidden min-h-0 ${
          compact ? 'p-4 flex-1' : 'p-5 h-full'
        } ${
          sceneCard
            ? isCurrent
              ? `border ${palette.border} bg-[#FAF9F6] ring-1 ring-stone-900/[0.07] shadow-sm border-l-4`
              : 'ring-1 ring-stone-900/[0.07] border-l-4 border-l-stone-700 bg-stone-100/60'
            : isCurrent
              ? `border ${palette.border} ${palette.activeBg} bg-[#FAF9F6] shadow-sm ring-1 ring-inset ring-stone-900/[0.07]`
              : 'bg-[#FAF9F6] ring-1 ring-stone-900/[0.07]'
        }`}
      >
        {options?.stageBar && (
          <div className="absolute inset-x-0 top-0 h-1 bg-stone-100">
            <div
              className={`h-full transition-colors ${
                isCurrent ? 'bg-stone-900' : isDone ? 'bg-emerald-500' : 'bg-stone-300'
              }`}
              style={{ width: `${Math.round(animP * 100)}%` }}
            />
          </div>
        )}

        <div className={compact ? 'space-y-2 min-h-0' : 'space-y-2.5 min-h-0'}>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold shrink-0 ${
                isCurrent ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              {options?.stageBar && (
                <span className="opacity-70">0{idx + 1}</span>
              )}
              {step.title}
            </span>
            {isDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : step.subtitle ? (
              <span className="text-[11.5px] font-medium text-stone-500 truncate">
                {step.subtitle}
              </span>
            ) : null}
          </div>

          <p
            className={`${
              compact ? 'text-[13px] leading-snug' : 'text-[13.5px] leading-relaxed'
            } text-stone-800`}
          >
            {step.body}
          </p>
        </div>

        {step.bullets && step.bullets.length > 0 && (
          <ul
            className={`${
              compact ? 'pt-2 mt-2 space-y-1 text-[11.5px]' : 'pt-2.5 mt-2 space-y-1.5 text-[12px]'
            } border-t border-stone-200/80 text-stone-700`}
          >
            {step.bullets.map((b) => (
              <li key={b} className="flex items-start gap-1.5 leading-snug">
                <span className="text-stone-400 font-bold shrink-0">•</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div
      style={{ opacity: vis }}
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#FAF9F6] px-2 py-1"
    >
      {/* Top natural bridge + heading */}
      <div className="space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[12px] font-medium ${palette.badge}`}
          >
            {bridgeFrom}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10.5px] font-bold tracking-wider ${
                variant === 'detective'
                  ? 'border-stone-300 bg-stone-900 text-stone-100'
                  : variant === 'scale'
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-stone-200 bg-white text-stone-600'
              }`}
            >
              <VariantIcon className="w-3 h-3 shrink-0" />
              {variantMeta.tag}
            </span>
            <span className={`font-mono text-[11.5px] font-bold uppercase tracking-wider ${palette.eyebrow}`}>
              {eyebrow}
            </span>
          </div>
        </div>
        <h2 className="text-[23px] font-bold tracking-tight text-stone-900 leading-snug">
          {heading}
        </h2>
      </div>

      {/* Variant Body */}
      {variant === 'detective' ? (
        <div className="grid grid-cols-12 gap-4 flex-1 min-h-0 py-2.5">
          <div className="col-span-5 flex flex-col min-h-0">
            {renderStepCard(steps[0], 0, {
              sceneCard: true,
              placeholder: '待补充线索…',
            })}
          </div>
          <div className="col-span-7 flex flex-col gap-3 min-h-0">
            {renderStepCard(steps[1], 1, {
              compact: true,
              placeholder: '待补充线索…',
            })}
            {renderStepCard(steps[2], 2, {
              compact: true,
              placeholder: '待补充线索…',
            })}
          </div>
        </div>
      ) : variant === 'scale' ? (
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] gap-2.5 items-stretch flex-1 min-h-0 py-2.5">
          {renderStepCard(steps[0], 0, { stageBar: true })}
          <div className="flex items-center justify-center px-0.5">
            <div
              className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                t >= stepTimes[1]
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-white text-stone-300'
              }`}
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
          {renderStepCard(steps[1], 1, { stageBar: true })}
          <div className="flex items-center justify-center px-0.5">
            <div
              className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                t >= stepTimes[2]
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-white text-stone-300'
              }`}
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
          {renderStepCard(steps[2], 2, { stageBar: true })}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4 flex-1 min-h-0 py-2.5">
          {steps.map((step, idx) => renderStepCard(step, idx))}
        </div>
      )}

      {/* Bottom footer indicator */}
      <div className="flex items-center justify-between text-[12px] text-stone-500 px-1 shrink-0">
        <span>{variantMeta.hint}</span>
        <span
          className={`inline-flex items-center gap-1.5 font-semibold transition-opacity ${
            activeIdx === 2 ? 'text-emerald-700 opacity-100' : 'text-stone-400 opacity-70'
          }`}
        >
          {activeIdx === 2 ? variantMeta.ready : `正在搭建第 ${activeIdx + 1} / 3 步`}
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}

export interface ExperimentPhaseItem {
  id: string;
  label: string;
  seekTo: number;
}

interface ExperimentPhaseBarProps {
  phases: ExperimentPhaseItem[];
  activePhaseId: string;
  onSeekPhase: (sec: number) => void;
}

/**
 * Compact 4-step breadcrumb guiding learners from experiment setup through
 * baseline, variable switch, and final verdict without spoiling numbers.
 */
export function ExperimentPhaseBar({
  phases,
  activePhaseId,
  onSeekPhase,
}: ExperimentPhaseBarProps) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {phases.map((phase, idx) => {
        const active = phase.id === activePhaseId;
        return (
          <div key={phase.id} className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSeekPhase(phase.seekTo)}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-stone-900 text-stone-50 shadow-2xs'
                  : 'text-stone-500 hover:text-stone-900 hover:bg-stone-900/[0.05]'
              }`}
            >
              {phase.label}
            </button>
            {idx < phases.length - 1 && <ArrowRight className="w-3 h-3 text-stone-400 shrink-0" />}
          </div>
        );
      })}
    </div>
  );
}
