import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { fadeWindow } from './motion.ts';

interface ActTransitionLayerProps {
  t: number;
  start: number;
  end: number;
  isLast?: boolean;
  children: ReactNode;
}

/**
 * Crossfades an act layer cleanly within the 16:9 stage without React hard-cuts.
 * Keeps `t = 0` immediately visible when `start === 0`.
 */
export function ActTransitionLayer({
  t,
  start,
  end,
  isLast = false,
  children,
}: ActTransitionLayerProps) {
  const inStart = start <= 0.001 ? -0.5 : start;
  const inEnd = start <= 0.001 ? -0.1 : start + 0.45;
  const outStart = isLast ? end + 10 : end - 0.45;
  const outEnd = isLast ? end + 11 : end;
  const opacity = fadeWindow(t, inStart, inEnd, outStart, outEnd);

  if (opacity <= 0.005) return null;

  return (
    <div style={{ opacity }} className="absolute inset-0 flex flex-col">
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
  { badge: string; eyebrow: string; chip: string }
> = {
  amber: {
    badge: 'bg-amber-50 border-amber-200 text-amber-900',
    eyebrow: 'text-amber-700',
    chip: 'bg-amber-50/70 border-amber-200 text-amber-950',
  },
  emerald: {
    badge: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    eyebrow: 'text-emerald-700',
    chip: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
  },
  blue: {
    badge: 'bg-sky-50 border-sky-200 text-sky-900',
    eyebrow: 'text-sky-700',
    chip: 'bg-sky-50/70 border-sky-200 text-sky-950',
  },
  rose: {
    badge: 'bg-rose-50 border-rose-200 text-rose-900',
    eyebrow: 'text-rose-700',
    chip: 'bg-rose-50/70 border-rose-200 text-rose-950',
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
  const inStart = start <= 0.001 ? -0.5 : start;
  const inEnd = start <= 0.001 ? -0.1 : start + 0.45;
  const vis = fadeWindow(t, inStart, inEnd, bridgeEnd - 0.45, bridgeEnd);

  if (vis <= 0.005) return null;

  const palette = ACCENT_STYLES[accent];

  return (
    <div
      style={{ opacity: vis }}
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#FBFAF7]/96 backdrop-blur-xs px-12 pointer-events-none"
    >
      <div className="max-w-3xl w-full rounded-2xl border border-stone-200/90 bg-white px-9 py-8 shadow-sm text-center space-y-4">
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
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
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
