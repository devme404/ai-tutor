import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CompareModal } from '../CompareModal.tsx';
import { EPISODES } from '../../data/courseCatalog.ts';
import { easeInOutCubic, formatTimecode } from './motion.ts';

export const QUIZ_STORAGE_KEY = 'ai-weekend-manual:quiz-done:v1';

export interface CanvasAct {
  id: string;
  label: string;
  badge: string;
  start: number;
  end: number;
  jumpTime?: number;
  modalTabId?: string;
}

export interface CanvasModalTab {
  id: string;
  label: string;
}

export interface CanvasStageHelpers {
  playing: boolean;
  pause: () => void;
  play: () => void;
  seek: (sec: number) => void;
  openModal: (tabId?: string) => void;
  triggerOverride: () => void;
}

export interface CaptionObject {
  main: string;
  tag?: string;
}

export type CanvasCaption = string | CaptionObject | null;

export interface CanvasBeat {
  t: number;
  label: string;
}

interface InteractiveCanvasShellProps {
  chapterCode: string;
  chapterTitle: string;
  chapterSlug: string;
  duration: number;
  acts: CanvasAct[];
  beats?: CanvasBeat[];
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  fullBleedStage?: boolean;
  getCaption: (t: number) => CanvasCaption;
  hasOverride?: boolean;
  onClearOverrides?: () => void;
  overrideResetTrigger?: number;
  renderStage: (t: number, overrideProg: number, helpers: CanvasStageHelpers) => ReactNode;
  renderControls?: (t: number, overrideProg: number, helpers: CanvasStageHelpers) => ReactNode;
  modalTitle: string;
  modalSubtitle: string;
  modalTabs: CanvasModalTab[];
  renderModalTab: (tabId: string, closeModal: () => void) => ReactNode;
  nextLabel?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter?: () => void;
  onOpenHandbook: () => void;
}

export function loadQuizDoneSlugs(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function InteractiveCanvasShell({
  chapterCode,
  chapterTitle,
  chapterSlug,
  duration,
  acts,
  beats,
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  fullBleedStage = false,
  getCaption,
  hasOverride = false,
  onClearOverrides,
  overrideResetTrigger = 0,
  renderStage,
  renderControls,
  modalTitle,
  modalSubtitle,
  modalTabs,
  renderModalTab,
  nextLabel = '下一集 →',
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: InteractiveCanvasShellProps) {
  const [playing, setPlaying] = useState(!initialPaused);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.5>(1);
  const [currentTime, setCurrentTime] = useState(() =>
    typeof initialTimeSec === 'number' && initialTimeSec >= 0 && initialTimeSec <= duration
      ? initialTimeSec
      : 0,
  );

  const defaultTabId = modalTabs[0]?.id ?? 'quiz';
  const [modalOpen, setModalOpen] = useState(Boolean(initialLabTabId));
  const [modalTab, setModalTab] = useState<string>(initialLabTabId ?? defaultTabId);

  const [overrideProg, setOverrideProg] = useState(1);
  const [internalResetTrigger, setInternalResetTrigger] = useState(0);

  // Built-in chapter quiz state
  const quizItems = useMemo(
    () => EPISODES.find((ep) => ep.slug === chapterSlug)?.quiz ?? [],
    [chapterSlug],
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizDoneMap, setQuizDoneMap] = useState<Record<string, boolean>>(() => loadQuizDoneSlugs());
  const quizCompletedForChapter = Boolean(quizDoneMap[chapterSlug]);

  // Responsive 16:9 viewport scaling
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.85);

  const readMarkedRef = useRef(false);
  const timeRef = useRef(currentTime);
  timeRef.current = currentTime;

  useEffect(() => {
    setCurrentTime(
      typeof initialTimeSec === 'number' && initialTimeSec >= 0 && initialTimeSec <= duration
        ? initialTimeSec
        : 0,
    );
    setPlaying(!initialPaused);
  }, [chapterSlug, initialTimeSec, initialPaused, duration]);

  useEffect(() => {
    if (initialLabTabId) {
      setModalTab(initialLabTabId);
      setModalOpen(true);
    }
  }, [initialLabTabId]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const s = Math.min(
        Math.max(0.28, (rect.width - 24) / 1280),
        Math.max(0.28, (rect.height - 14) / 720),
      );
      setScale(s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Playback RAF loop
  useEffect(() => {
    if (!playing || modalOpen) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const next = Math.min(duration, timeRef.current + dt * speed);
      setCurrentTime(next);
      if (!readMarkedRef.current && next >= duration * 0.85) {
        readMarkedRef.current = true;
        onMarkChapterRead(chapterSlug);
      }
      if (next >= duration) {
        setPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, modalOpen, duration, chapterSlug, onMarkChapterRead]);

  // Smooth 950ms transition when the user toggles any on-canvas variable control
  useEffect(() => {
    const totalTrigger = overrideResetTrigger + internalResetTrigger;
    if (totalTrigger === 0) return;
    let rafId = 0;
    const start = performance.now();
    const durMs = 950;
    setOverrideProg(0);
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / durMs);
      setOverrideProg(easeInOutCubic(p));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [overrideResetTrigger, internalResetTrigger]);

  const activeAct = useMemo(() => {
    return (
      acts.find((act) => currentTime >= act.start && currentTime < act.end) ??
      acts[acts.length - 1]
    );
  }, [acts, currentTime]);

  const openModal = useCallback(
    (tabId?: string) => {
      setPlaying(false);
      setModalTab(tabId ?? activeAct?.modalTabId ?? defaultTabId);
      setModalOpen(true);
    },
    [activeAct, defaultTabId],
  );

  const seek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(duration, sec));
      setCurrentTime(clamped);
    },
    [duration],
  );

  const triggerOverride = useCallback(() => {
    setInternalResetTrigger((v) => v + 1);
  }, []);

  const helpers: CanvasStageHelpers = useMemo(
    () => ({
      playing,
      pause: () => setPlaying(false),
      play: () => {
        if (timeRef.current >= duration - 0.15) {
          setCurrentTime(0);
        }
        setPlaying(true);
      },
      seek,
      openModal,
      triggerOverride,
    }),
    [playing, duration, seek, openModal, triggerOverride],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (modalOpen) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (playing) {
          setPlaying(false);
        } else {
          if (timeRef.current >= duration - 0.15) setCurrentTime(0);
          setPlaying(true);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seek(timeRef.current + 3);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seek(timeRef.current - 3);
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        openModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, playing, duration, seek, openModal]);

  const handleSelectQuizOption = (qId: string, optIdx: number) => {
    const nextAnswers = { ...quizAnswers, [qId]: optIdx };
    setQuizAnswers(nextAnswers);
    const allAnswered = quizItems.length > 0 && quizItems.every((q) => nextAnswers[q.id] !== undefined);
    const allCorrect = allAnswered && quizItems.every((q) => nextAnswers[q.id] === q.correctIdx);
    if (allCorrect) {
      try {
        const nextMap = { ...quizDoneMap, [chapterSlug]: true };
        localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(nextMap));
        setQuizDoneMap(nextMap);
      } catch {
        // ignore storage restrictions
      }
      onMarkChapterRead(chapterSlug);
    }
  };

  const caption = getCaption(currentTime);

  const beatList = useMemo(
    () => (beats && beats.length > 0 ? [...beats].sort((a, b) => a.t - b.t) : []),
    [beats],
  );
  const currentBeatIdx = useMemo(() => {
    if (beatList.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < beatList.length; i++) {
      if (currentTime >= beatList[i].t - 0.15) {
        idx = i;
      }
    }
    return idx;
  }, [beatList, currentTime]);

  const handleStepBeat = (dir: -1 | 1) => {
    if (beatList.length === 0) return;
    onClearOverrides?.();
    if (dir === -1) {
      const targetIdx = Math.max(
        0,
        currentTime - beatList[currentBeatIdx].t > 0.6
          ? currentBeatIdx
          : currentBeatIdx - 1,
      );
      seek(beatList[targetIdx].t);
    } else {
      const targetIdx = Math.min(beatList.length - 1, currentBeatIdx + 1);
      seek(beatList[targetIdx].t);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-56px)] min-h-[560px] bg-stone-100 select-none">
      {/* Main 16:9 Stage Viewport */}
      <div
        ref={viewportRef}
        className="flex-1 min-h-0 flex items-center justify-center px-3 py-2 overflow-hidden"
      >
        <div
          style={{ width: 1280 * scale, height: 720 * scale }}
          className="relative shrink-0 rounded-2xl bg-[#FBFAF7] border border-stone-200/90 shadow-lg overflow-hidden"
        >
          <div
            style={{
              width: 1280,
              height: 720,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="relative bg-[#FBFAF7] text-stone-900"
          >
            {/* Subtle warm paper dot grid */}
            <div
              className="absolute inset-0 pointer-events-none opacity-[0.35]"
              style={{
                backgroundImage: 'radial-gradient(#d6d3d1 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />

            {/* Top Header Strip */}
            <header className="absolute top-5 left-10 right-10 h-9 flex items-center justify-between z-20">
              <div className="flex items-center gap-3 min-w-0">
                <span className="px-2.5 py-1 rounded-md bg-stone-900 text-stone-50 font-mono text-[12px] font-semibold tracking-wider shrink-0">
                  {chapterCode}
                </span>
                <h1 className="text-[17px] font-bold tracking-tight text-stone-900 truncate">
                  {chapterTitle}
                </h1>
                {activeAct && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-[12px] font-medium shrink-0">
                    {activeAct.badge} · {activeAct.label}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasOverride && onClearOverrides && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearOverrides();
                      setPlaying(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[12px] font-medium transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    恢复自动推进
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openModal()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-[12px] font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-amber-700" />
                  原始实录与自测
                  {quizCompletedForChapter && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenHandbook}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-stone-500" />
                  手册
                </button>

                {onNextChapter && (
                  <button
                    type="button"
                    onClick={() => {
                      onMarkChapterRead(chapterSlug);
                      onNextChapter();
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[12px] font-semibold transition-colors cursor-pointer"
                  >
                    {nextLabel}
                  </button>
                )}
              </div>
            </header>

            {/* Primary Stage Content */}
            <main
              className={
                fullBleedStage
                  ? 'absolute inset-0 z-10 overflow-hidden'
                  : 'absolute inset-x-10 top-[72px] bottom-[148px] z-10 overflow-hidden'
              }
            >
              {renderStage(currentTime, overrideProg, helpers)}
            </main>

            {/* Floating On-Canvas Variable Control Pill */}
            {renderControls && (
              <div className="absolute bottom-[94px] left-1/2 -translate-x-1/2 z-20 flex items-center justify-center max-w-[1160px]">
                {renderControls(currentTime, overrideProg, helpers)}
              </div>
            )}

            {/* Two-Line Spoken-Style Lower-Third Narration Bar */}
            {caption !== null && (
              <footer className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[1140px] w-fit">
                <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/95 backdrop-blur border border-stone-200/90 shadow-sm text-[14.5px] leading-snug text-stone-800 font-medium text-left">
                  {typeof caption !== 'string' && caption.tag && (
                    <span className="shrink-0 rounded-lg bg-stone-900 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
                      {caption.tag}
                    </span>
                  )}
                  <span className="line-clamp-2">
                    {typeof caption === 'string' ? caption : caption.main}
                  </span>
                </div>
              </footer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Transport & Act Scrubber */}
      <div className="h-[54px] shrink-0 bg-white border-t border-stone-200 px-4 flex items-center gap-3 z-20">
        <button
          type="button"
          onClick={() => {
            if (playing) {
              setPlaying(false);
            } else {
              if (currentTime >= duration - 0.15) setCurrentTime(0);
              setPlaying(true);
            }
          }}
          aria-label={playing ? '暂停播放' : '继续播放'}
          className="w-9 h-9 rounded-lg bg-stone-900 hover:bg-stone-800 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        {/* Beat-by-beat step navigation */}
        {beatList.length > 0 && (
          <div className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleStepBeat(-1)}
              disabled={currentBeatIdx <= 0 && currentTime < 0.6}
              title="回到上一步讲解"
              className="inline-flex items-center gap-0.5 px-2 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 disabled:opacity-40 text-stone-700 text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一步
            </button>
            <span className="font-mono text-[11px] text-stone-500 px-1 tabular-nums">
              {currentBeatIdx + 1}/{beatList.length}
            </span>
            <button
              type="button"
              onClick={() => handleStepBeat(1)}
              disabled={currentBeatIdx >= beatList.length - 1}
              title="前进到下一步讲解"
              className="inline-flex items-center gap-0.5 px-2 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 disabled:opacity-40 text-stone-700 text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              下一步
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Playback Speed Selector */}
        <div className="hidden sm:inline-flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[11px] font-bold shrink-0">
          {([0.75, 1, 1.5] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`rounded-md px-1.5 py-0.5 transition-colors cursor-pointer ${
                speed === s
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
              title={`播放速度 ${s}x`}
            >
              {s}x
            </button>
          ))}
        </div>

        {/* Act Pills */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          {acts.map((act) => {
            const isActive = activeAct?.id === act.id;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => {
                  onClearOverrides?.();
                  seek(act.jumpTime ?? Math.min(act.end - 0.5, act.start + 1.2));
                }}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                {act.label}
              </button>
            );
          })}
        </div>

        {/* Continuous Scrubber */}
        <div className="flex-1 flex items-center gap-2.5 min-w-0">
          <input
            type="range"
            min={0}
            max={duration}
            step={0.05}
            value={currentTime}
            onChange={(e) => {
              onClearOverrides?.();
              seek(Number(e.target.value));
            }}
            aria-label="课程进度条"
            className="w-full accent-stone-900 cursor-pointer"
          />
          <span className="font-mono text-[12px] text-stone-500 shrink-0 tabular-nums">
            {formatTimecode(currentTime)} / {formatTimecode(duration)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => openModal('quiz')}
          className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-700 text-[12px] font-medium shrink-0 transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          自测
        </button>
      </div>

      {/* Single-Level Modal for Raw Traces, Deep Labs & 2-Question Quiz */}
      <CompareModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
        subtitle={modalSubtitle}
        toolbar={
          <div className="flex flex-wrap items-center gap-1.5">
            {modalTabs.map((tab) => {
              const active = modalTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setModalTab('quiz')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                modalTab === 'quiz'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              本集自测 ({quizItems.length} 题)
            </button>
          </div>
        }
      >
        {modalTab === 'quiz' ? (
          <div className="max-w-3xl mx-auto space-y-5 py-2">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-[16px] font-bold text-stone-900">
                  {chapterCode} · {chapterTitle} 自测
                </h3>
                <p className="text-[13px] text-stone-500 mt-0.5">
                  全部答对后自动记录本集学习完成状态。
                </p>
              </div>
              {quizCompletedForChapter && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  已通过本集自测
                </span>
              )}
            </div>

            {quizItems.map((q, qIndex) => {
              const selected = quizAnswers[q.id];
              const answered = selected !== undefined;
              const isCorrect = selected === q.correctIdx;

              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3"
                >
                  <div className="text-[14px] font-semibold text-stone-900">
                    {qIndex + 1}. {q.question}
                  </div>
                  <div className="grid gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = selected === optIdx;
                      const showRight = answered && optIdx === q.correctIdx;
                      const showWrong = picked && optIdx !== q.correctIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleSelectQuizOption(q.id, optIdx)}
                          className={`text-left px-3.5 py-2.5 rounded-lg border text-[13px] transition-colors cursor-pointer ${
                            showRight
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-medium'
                              : showWrong
                                ? 'bg-rose-50 border-rose-400 text-rose-950'
                                : picked
                                  ? 'bg-stone-900 border-stone-900 text-white'
                                  : 'bg-white hover:bg-stone-100 border-stone-200 text-stone-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div
                      className={`rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed border ${
                        isCorrect
                          ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                      }`}
                    >
                      <span className="font-semibold mr-1.5">
                        {isCorrect ? '回答正确：' : '解析：'}
                      </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}

            {quizCompletedForChapter && onNextChapter && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onNextChapter();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  {nextLabel}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          renderModalTab(modalTab, () => setModalOpen(false))
        )}
      </CompareModal>
    </div>
  );
}
