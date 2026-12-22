import { CheckCircle2, RotateCcw, Sparkles, X } from 'lucide-react';
import { InlineCodeText } from '../InlineCodeText.tsx';
import type {
  CanvasCheckpoint,
  CanvasCheckpointOption,
  CanvasWelcomeOverlay,
} from './InteractiveCanvasShell.tsx';

interface WelcomeCurtainOverlayProps {
  chapterCode: string;
  welcome: CanvasWelcomeOverlay;
  onStart: () => void;
  onSwitchToHandbook: () => void;
}

export function WelcomeCurtainOverlay({
  chapterCode,
  welcome,
  onStart,
  onSwitchToHandbook,
}: WelcomeCurtainOverlayProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#EAE6DF]/82 p-3 backdrop-blur-md sm:p-6">
      <div className="my-auto max-h-full w-full max-w-2xl overflow-y-auto select-text rounded-[24px] bg-[#FAF9F6] px-6 py-6 text-center ring-1 ring-stone-900/[0.08] shadow-[0_24px_60px_-16px_rgba(28,25,23,0.18)] space-y-4 sm:px-10 sm:py-8 sm:space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full bg-stone-900/[0.05] px-3 py-1 font-mono text-[11.5px] font-bold text-stone-700 ring-1 ring-stone-900/[0.08]">
          <span>{chapterCode}</span>
          <span className="text-stone-300">·</span>
          <span>互动实录剧场</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-extrabold leading-tight tracking-tight text-stone-900 sm:text-[28px]">
            {welcome.title}
          </h2>
          <p className="mx-auto max-w-xl text-[13.5px] leading-relaxed text-stone-600 sm:text-[15px]">
            {welcome.subtitle}
          </p>
        </div>

        {welcome.bullets.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {welcome.bullets.map((b) => (
              <span
                key={b}
                className="rounded-lg bg-amber-900/[0.06] px-3 py-1 text-[12px] font-medium text-amber-950 ring-1 ring-amber-900/[0.08] sm:text-[12.5px]"
              >
                {b}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-stone-900 px-7 py-2.5 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-stone-800 sm:py-3 sm:text-[14.5px]"
          >
            {welcome.ctaLabel}
          </button>
          <button
            type="button"
            onClick={onSwitchToHandbook}
            className="text-[12.5px] font-medium text-stone-500 underline underline-offset-4 transition-colors hover:text-stone-900"
          >
            改用参考手册阅读
          </button>
        </div>
      </div>
    </div>
  );
}

interface CheckpointOverlayProps {
  checkpoint: CanvasCheckpoint;
  pickedOptionId: string | undefined;
  activeOption: CanvasCheckpointOption | null;
  onPick: (optionId: string) => void;
  onSkip: () => void;
  onContinue: () => void;
}

export function CheckpointOverlay({
  checkpoint,
  pickedOptionId,
  activeOption,
  onPick,
  onSkip,
  onContinue,
}: CheckpointOverlayProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center overflow-y-auto bg-stone-900/18 p-3 backdrop-blur-[2px] sm:items-center sm:p-5">
      <div className="my-auto max-h-full w-full max-w-2xl overflow-y-auto select-text rounded-2xl bg-[#FAF9F6]/98 px-4 py-4 ring-1 ring-stone-900/[0.09] shadow-[0_20px_50px_-12px_rgba(28,25,23,0.2)] space-y-3 sm:px-5 sm:py-4.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-900">
              <Sparkles className="h-3 w-3 text-amber-600" />
              停顿猜一猜
            </span>
            <span className="truncate text-[12px] font-medium text-stone-500">
              {checkpoint.eyebrow}
            </span>
          </div>
          {!activeOption && (
            <button
              type="button"
              onClick={onSkip}
              className="shrink-0 text-[11.5px] font-medium text-stone-400 transition-colors hover:text-stone-700"
            >
              跳过，直接看结果
            </button>
          )}
        </div>

        <p className="text-[14px] font-bold leading-snug text-stone-900 sm:text-[15px]">
          <InlineCodeText text={checkpoint.question} />
        </p>

        <div
          className={`grid gap-2 ${
            checkpoint.options.length === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {checkpoint.options.map((opt) => {
            const picked = pickedOptionId === opt.id;
            const isLocked = Boolean(activeOption);
            const isRight = picked && Boolean(opt.isExpected);
            const isWrong = picked && !opt.isExpected;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onPick(opt.id)}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-[12.5px] leading-snug transition-colors sm:text-[13px] ${
                  isRight
                    ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-950'
                    : isWrong
                      ? 'border-amber-400 bg-amber-50 font-semibold text-amber-950'
                      : isLocked
                        ? 'border-stone-200 bg-stone-50 text-stone-500'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-stone-300 hover:bg-stone-50'
                }`}
              >
                <InlineCodeText text={opt.label} />
              </button>
            );
          })}
        </div>

        {activeOption && (
          <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
            <div
              className={`flex-1 rounded-xl border px-3.5 py-2 text-[12.5px] leading-relaxed ${
                activeOption.isExpected
                  ? 'border-emerald-200 bg-emerald-50/85 text-emerald-900'
                  : 'border-amber-200 bg-amber-50/90 text-amber-950'
              }`}
            >
              <span className="mr-1 font-bold">
                {activeOption.isExpected ? '猜中方向：' : '提示：'}
              </span>
              <InlineCodeText text={activeOption.feedback} />
            </div>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-stone-900 px-4 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-stone-800"
            >
              继续看揭晓 →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export interface EpisodeCompleteOverlayProps {
  chapterCode: string;
  chapterTitle: string;
  quizCount: number;
  quizPassed: boolean;
  nextLabel?: string;
  onNextChapter?: () => void;
  onOpenQuiz: () => void;
  onReplay: () => void;
  onDismiss: () => void;
}

export function EpisodeCompleteOverlay({
  chapterCode,
  chapterTitle,
  quizCount,
  quizPassed,
  nextLabel,
  onNextChapter,
  onOpenQuiz,
  onReplay,
  onDismiss,
}: EpisodeCompleteOverlayProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#EAE6DF]/80 p-3 backdrop-blur-sm sm:p-6">
      <div className="relative my-auto max-h-full w-full max-w-xl overflow-y-auto select-text rounded-[24px] bg-[#FAF9F6] px-6 py-6 text-center ring-1 ring-stone-900/[0.08] shadow-[0_24px_60px_-16px_rgba(28,25,23,0.18)] space-y-5 sm:px-9 sm:py-8">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="查看最后一帧"
          title="查看最后一帧"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-700"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-900/[0.05] px-3 py-1 font-mono text-[11.5px] font-bold text-stone-700 ring-1 ring-stone-900/[0.08]">
            {chapterCode} · 本集播放完成
          </span>
          {quizPassed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              已通过自测
            </span>
          )}
        </div>

        <h2 className="text-xl font-extrabold leading-tight tracking-tight text-stone-900 sm:text-[26px]">
          {chapterTitle}
        </h2>

        <div className="flex flex-col items-center gap-2.5 pt-1">
          {onNextChapter && (
            <button
              type="button"
              onClick={onNextChapter}
              className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-stone-900 px-6 py-2.5 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-stone-800 sm:py-3"
            >
              {nextLabel ?? '进入下一集 →'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenQuiz}
            className={`inline-flex w-full max-w-xs items-center justify-center gap-1.5 rounded-2xl border px-5 py-2.5 text-[13.5px] font-semibold transition-colors ${
              quizPassed
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/80'
                : 'border-stone-200 bg-white text-stone-800 hover:border-stone-300 hover:bg-stone-50'
            }`}
          >
            {quizPassed && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
            <span>
              {quizPassed ? `重看自测 (${quizCount} 题)` : `做本集自测 (${quizCount} 题)`}
            </span>
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="mt-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium text-stone-500 transition-colors hover:bg-stone-900/[0.05] hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>重播本集</span>
          </button>
        </div>
      </div>
    </div>
  );
}
