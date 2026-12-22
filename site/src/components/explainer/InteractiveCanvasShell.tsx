import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Minimize2,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { CompareModal } from '../CompareModal.tsx';
import { ChapterQuiz, useQuizDoneSlugs } from '../ChapterQuiz.tsx';
import { EPISODES } from '../../data/courseCatalog.ts';
import { assetUrl } from '../../lib/assets.ts';
import { easeInOutCubic } from './motion.ts';
import {
  loadAudioMuted,
  loadTheaterPrefs,
  saveAudioMuted,
  saveTheaterPrefs,
  type PlaybackSpeed,
} from './theaterPrefs.ts';
import { findBeatAtTime, useTheaterAudio } from './useTheaterAudio.ts';
import {
  CheckpointOverlay,
  EpisodeCompleteOverlay,
  WelcomeCurtainOverlay,
} from './TheaterOverlays.tsx';
import { TheaterTransportBar } from './TheaterTransportBar.tsx';

export { QUIZ_STORAGE_KEY, loadQuizDoneSlugs, markQuizDoneSlug } from '../ChapterQuiz.tsx';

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
  cueKey?: string;
  cueIndex?: number;
  cueCount?: number;
}

export type CanvasCaption = string | CaptionObject | null;

export interface CanvasBeat {
  t: number;
  end?: number;
  label: string;
  audioSrc?: string;
  audioDurationSec?: number;
}

export interface CanvasCheckpointOption {
  id: string;
  label: string;
  isExpected?: boolean;
  feedback: string;
}

export interface CanvasCheckpoint {
  id: string;
  at: number; // timeline second where playback pauses if unanswered
  eyebrow: string;
  question: string;
  options: CanvasCheckpointOption[];
}

export interface CanvasWelcomeOverlay {
  title: string;
  subtitle: string;
  bullets: string[];
  ctaLabel: string;
}

export interface CanvasStageLabCta {
  label: string;
  tabId: string;
}

export interface TheaterEntryContextValue {
  showWelcomeCurtain: boolean;
  startTheater: () => void;
}

export const TheaterEntryContext = createContext<TheaterEntryContextValue>({
  showWelcomeCurtain: false,
  startTheater: () => {},
});

export function useTheaterEntry(): TheaterEntryContextValue {
  return useContext(TheaterEntryContext);
}

export interface TheaterChromeContextValue {
  activeActLabel: string | null;
  setActiveActLabel: (label: string | null) => void;
  openModalNonce: number;
  focusMode: boolean;
  toggleFocusMode: () => void;
}

export const TheaterChromeContext = createContext<TheaterChromeContextValue>({
  activeActLabel: null,
  setActiveActLabel: () => {},
  openModalNonce: 0,
  focusMode: false,
  toggleFocusMode: () => {},
});

interface InteractiveCanvasShellProps {
  chapterCode: string;
  chapterTitle: string;
  chapterSlug: string;
  duration: number;
  acts: CanvasAct[];
  beats?: CanvasBeat[];
  checkpoints?: CanvasCheckpoint[];
  stageLabCta?: (t: number) => CanvasStageLabCta | null;
  welcomeOverlay?: CanvasWelcomeOverlay | null;
  onDismissWelcome?: () => void;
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
  onModalTabOpen?: (tabId: string) => void;
  onCloseModal?: () => void;
}

export function InteractiveCanvasShell({
  chapterCode,
  chapterTitle,
  chapterSlug,
  duration,
  acts,
  beats,
  checkpoints,
  stageLabCta,
  welcomeOverlay,
  onDismissWelcome,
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
  onModalTabOpen,
  onCloseModal,
}: InteractiveCanvasShellProps) {
  const theaterEntry = useTheaterEntry();
  const theaterChrome = useContext(TheaterChromeContext);
  const { setActiveActLabel, openModalNonce, focusMode, toggleFocusMode } = theaterChrome;
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [endDismissed, setEndDismissed] = useState(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640,
  );
  const [mobileHintDismissed, setMobileHintDismissed] = useState(false);

  useEffect(() => {
    const onResize = () => setIsNarrowViewport(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setWelcomeDismissed(false);
    setEndDismissed(false);
  }, [chapterSlug]);

  const shouldShowWelcome = !welcomeDismissed && theaterEntry.showWelcomeCurtain;
  const resolvedWelcome: CanvasWelcomeOverlay | null =
    !shouldShowWelcome || welcomeOverlay === null
      ? null
      : welcomeOverlay
        ? welcomeOverlay
        : {
            title: `${chapterCode} · ${chapterTitle}`,
            subtitle: '用直观动画与真实实验，一步步建立 AI 底层直觉与工具选型能力。',
            bullets: acts.slice(0, 3).map((a) => `${a.badge} · ${a.label}`),
            ctaLabel: '开始观看本集 →',
          };

  const [initialPrefs] = useState(loadTheaterPrefs);
  const [playing, setPlaying] = useState(!initialPaused && !resolvedWelcome);
  const [speed, setSpeed] = useState<PlaybackSpeed>(initialPrefs.speed);
  const speedRef = useRef<PlaybackSpeed>(speed);
  speedRef.current = speed;
  const [pausePerBeat, setPausePerBeat] = useState<boolean>(initialPrefs.pausePerBeat);
  const pausePerBeatRef = useRef(pausePerBeat);
  pausePerBeatRef.current = pausePerBeat;

  const [muted, setMuted] = useState<boolean>(() => loadAudioMuted());
  const [seekSeq, setSeekSeq] = useState(0);

  const [currentTime, setCurrentTime] = useState(() =>
    typeof initialTimeSec === 'number' && initialTimeSec >= 0 && initialTimeSec <= duration
      ? initialTimeSec
      : 0,
  );

  const handleChangeSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    setSpeed(nextSpeed);
    saveTheaterPrefs({ speed: nextSpeed, pausePerBeat: pausePerBeatRef.current });
  }, []);

  const handleTogglePausePerBeat = useCallback(() => {
    setPausePerBeat((prev) => {
      const next = !prev;
      saveTheaterPrefs({ speed: speedRef.current, pausePerBeat: next });
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      saveAudioMuted(next);
      return next;
    });
  }, []);

  // Predict-Observe-Explain checkpoint state
  const [checkpointPicks, setCheckpointPicks] = useState<Record<string, string>>({});
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(null);
  const checkpointPicksRef = useRef<Record<string, string>>({});
  checkpointPicksRef.current = checkpointPicks;
  const checkpointsRef = useRef<CanvasCheckpoint[] | undefined>(checkpoints);
  checkpointsRef.current = checkpoints;

  const defaultTabId = modalTabs[0]?.id ?? 'quiz';
  const [modalOpen, setModalOpen] = useState(Boolean(initialLabTabId));
  const [modalTab, setModalTab] = useState<string>(initialLabTabId ?? defaultTabId);

  const onModalTabOpenRef = useRef(onModalTabOpen);
  onModalTabOpenRef.current = onModalTabOpen;

  useEffect(() => {
    if (modalOpen && modalTab !== 'quiz') {
      onModalTabOpenRef.current?.(modalTab);
    }
  }, [modalOpen, modalTab]);

  const handleCloseModal = useCallback(() => {
    setModalOpen(false);
    onCloseModal?.();
  }, [onCloseModal]);

  const [overrideProg, setOverrideProg] = useState(1);
  const [internalResetTrigger, setInternalResetTrigger] = useState(0);

  // Built-in chapter quiz metadata
  const quizDoneMap = useQuizDoneSlugs();
  const quizItems = useMemo(
    () => EPISODES.find((ep) => ep.slug === chapterSlug)?.quiz ?? [],
    [chapterSlug],
  );

  // Responsive 16:9 viewport scaling
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.85);

  const readMarkedRef = useRef(false);
  useEffect(() => {
    readMarkedRef.current = false;
  }, [chapterSlug]);

  const timeRef = useRef(currentTime);
  timeRef.current = currentTime;
  const lastCommitTsRef = useRef(0);

  const hasWelcome = Boolean(resolvedWelcome);

  const beatList = useMemo(
    () => (beats && beats.length > 0 ? [...beats].sort((a, b) => a.t - b.t) : []),
    [beats],
  );
  const beatListRef = useRef<CanvasBeat[]>(beatList);
  beatListRef.current = beatList;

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

  const shouldPlayAudio =
    playing && !modalOpen && !hasWelcome && !activeCheckpointId && !muted;
  const shouldPlayAudioRef = useRef(shouldPlayAudio);
  shouldPlayAudioRef.current = shouldPlayAudio;

  const { audioRef, audioBlocked, unlockAudio, pauseAudio } = useTheaterAudio({
    chapterSlug,
    beatList,
    currentTime,
    timeRef,
    duration,
    currentBeatIdx,
    shouldPlayAudio,
    speed,
    seekSeq,
  });

  const prevSlugTimeRef = useRef({ chapterSlug, initialTimeSec });
  useEffect(() => {
    const slugOrTimeChanged =
      prevSlugTimeRef.current.chapterSlug !== chapterSlug ||
      prevSlugTimeRef.current.initialTimeSec !== initialTimeSec;
    prevSlugTimeRef.current = { chapterSlug, initialTimeSec };
    if (slugOrTimeChanged) {
      const target =
        typeof initialTimeSec === 'number' && initialTimeSec >= 0 && initialTimeSec <= duration
          ? initialTimeSec
          : 0;
      timeRef.current = target;
      setCurrentTime(target);
      setSeekSeq((s) => s + 1);
      setPlaying(!initialPaused && !hasWelcome);
    }
  }, [chapterSlug, initialTimeSec, initialPaused, duration, hasWelcome]);

  useEffect(() => {
    setCheckpointPicks({});
    setActiveCheckpointId(null);
  }, [chapterSlug]);

  useEffect(() => {
    if (hasWelcome) {
      setPlaying(false);
    }
  }, [hasWelcome]);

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
      const padX = rect.width < 640 ? 12 : 28;
      const padY = rect.height < 420 ? 8 : 16;
      const s = Math.min(
        Math.max(0.24, (rect.width - padX) / 1280),
        Math.max(0.24, (rect.height - padY) / 720),
      );
      setScale(s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Playback RAF loop with ~30fps UI commit throttling (exact timeRef every frame)
  useEffect(() => {
    if (!playing || modalOpen || hasWelcome || activeCheckpointId) return;
    let rafId = 0;
    let lastTs = performance.now();
    lastCommitTsRef.current = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const prevTime = timeRef.current;
      const dtNext = Math.min(duration, prevTime + dt * speedRef.current);
      let next = dtNext;

      // Zero-drift clock: lock timeline progression to active audio element when playing
      const audio = audioRef.current;
      const prevBeat = findBeatAtTime(beatListRef.current, prevTime, duration);
      if (
        shouldPlayAudioRef.current &&
        audio &&
        prevBeat?.audioSrc &&
        audio.dataset.srcKey === assetUrl(prevBeat.audioSrc) &&
        !audio.paused &&
        !audio.ended &&
        audio.readyState >= 2
      ) {
        const audioPos = prevBeat.t + audio.currentTime;
        const beatEnd = prevBeat.end ?? duration;
        next = Math.max(prevTime, Math.min(beatEnd, audioPos));
      }

      // Pause at unanswered Predict-Observe-Explain checkpoint when crossing its timestamp
      const cpList = checkpointsRef.current;
      if (next > prevTime && cpList && cpList.length > 0) {
        const hit = cpList.find(
          (cp) => !checkpointPicksRef.current[cp.id] && prevTime < cp.at && next >= cp.at,
        );
        if (hit) {
          pauseAudio();
          timeRef.current = hit.at;
          lastCommitTsRef.current = now;
          setCurrentTime(hit.at);
          setPlaying(false);
          setActiveCheckpointId(hit.id);
          return;
        }
      }

      // Optional beat-by-beat pause mode so readers can digest silently at their own pace
      if (pausePerBeatRef.current && next > prevTime && beatListRef.current.length > 0) {
        const nextBeat = beatListRef.current.find(
          (b) => prevTime < b.t - 0.02 && next >= b.t - 0.02,
        );
        if (nextBeat) {
          pauseAudio();
          timeRef.current = nextBeat.t;
          lastCommitTsRef.current = now;
          setCurrentTime(nextBeat.t);
          setPlaying(false);
          return;
        }
      }

      timeRef.current = next;
      const nextBeatAtT = findBeatAtTime(beatListRef.current, next, duration);
      const crossedBeat = nextBeatAtT?.t !== prevBeat?.t;
      const reachedEnd = next >= duration;

      if (reachedEnd || crossedBeat || now - lastCommitTsRef.current >= 32) {
        lastCommitTsRef.current = now;
        setCurrentTime(next);
      }

      if (!readMarkedRef.current && next >= duration * 0.85) {
        readMarkedRef.current = true;
        onMarkChapterRead(chapterSlug);
      }

      if (reachedEnd) {
        pauseAudio();
        setPlaying(false);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    playing,
    speed,
    modalOpen,
    hasWelcome,
    activeCheckpointId,
    duration,
    chapterSlug,
    onMarkChapterRead,
    audioRef,
    pauseAudio,
  ]);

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

  // Sync active act label to outer theater chrome only when it changes
  const actLabelStr = activeAct ? `${activeAct.badge} · ${activeAct.label}` : null;
  useEffect(() => {
    setActiveActLabel(actLabelStr);
  }, [actLabelStr, setActiveActLabel]);
  useEffect(() => {
    return () => {
      setActiveActLabel(null);
    };
  }, [setActiveActLabel]);

  // Open lab/quiz modal when triggered from the outer theater chrome
  const prevNonceRef = useRef(openModalNonce);
  useEffect(() => {
    if (openModalNonce !== prevNonceRef.current) {
      prevNonceRef.current = openModalNonce;
      openModal();
    }
  }, [openModalNonce, openModal]);

  const activeCheckpoint = useMemo(() => {
    if (!activeCheckpointId || !checkpoints) return null;
    return checkpoints.find((cp) => cp.id === activeCheckpointId) ?? null;
  }, [activeCheckpointId, checkpoints]);

  const activeCheckpointPick = activeCheckpoint ? checkpointPicks[activeCheckpoint.id] : undefined;
  const activeCheckpointOption =
    activeCheckpoint && activeCheckpointPick && activeCheckpointPick !== '__skipped__'
      ? activeCheckpoint.options.find((opt) => opt.id === activeCheckpointPick) ?? null
      : null;

  const continueFromCheckpoint = useCallback(() => {
    setActiveCheckpointId(null);
    setSeekSeq((s) => s + 1);
    setPlaying(true);
  }, []);

  const handleDismissWelcome = useCallback(() => {
    setWelcomeDismissed(true);
    onDismissWelcome?.();
    theaterEntry.startTheater();
    setPlaying(true);
  }, [onDismissWelcome, theaterEntry]);

  const seek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(duration, sec));
      if (clamped < duration - 0.5) {
        setEndDismissed(false);
      }
      setActiveCheckpointId(null);
      timeRef.current = clamped;
      lastCommitTsRef.current = performance.now();
      setCurrentTime(clamped);
      setSeekSeq((s) => s + 1);
    },
    [duration],
  );

  const handleReplay = useCallback(() => {
    setEndDismissed(false);
    seek(0);
    setPlaying(true);
  }, [seek]);

  const triggerOverride = useCallback(() => {
    setInternalResetTrigger((v) => v + 1);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (hasWelcome) {
      handleDismissWelcome();
      return;
    }
    if (playing) {
      setPlaying(false);
    } else {
      if (timeRef.current >= duration - 0.15) {
        timeRef.current = 0;
        setCurrentTime(0);
        setSeekSeq((s) => s + 1);
      }
      setPlaying(true);
    }
  }, [hasWelcome, handleDismissWelcome, playing, duration]);

  const helpers: CanvasStageHelpers = useMemo(
    () => ({
      playing,
      pause: () => setPlaying(false),
      play: () => {
        if (timeRef.current >= duration - 0.15) {
          timeRef.current = 0;
          setCurrentTime(0);
          setSeekSeq((s) => s + 1);
        }
        setPlaying(true);
      },
      seek,
      openModal,
      triggerOverride,
    }),
    [playing, duration, seek, openModal, triggerOverride],
  );

  const handleStepBeat = useCallback(
    (dir: -1 | 1) => {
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
    },
    [beatList, currentBeatIdx, currentTime, onClearOverrides, seek],
  );

  const stepBeatRef = useRef(handleStepBeat);
  stepBeatRef.current = handleStepBeat;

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
      if (modalOpen || document.body.dataset.modalOpen === 'true') return;
      if (hasWelcome) return;
      if (e.key === 'Escape' && focusMode) {
        e.preventDefault();
        toggleFocusMode();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (activeCheckpoint) {
          if (activeCheckpointPick && activeCheckpointPick !== '__skipped__') {
            continueFromCheckpoint();
          }
          return;
        }
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!e.shiftKey && beatListRef.current.length > 0) {
          stepBeatRef.current(1);
        } else {
          seek(timeRef.current + 3);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!e.shiftKey && beatListRef.current.length > 0) {
          stepBeatRef.current(-1);
        } else {
          seek(timeRef.current - 3);
        }
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        openModal();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFocusMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    modalOpen,
    hasWelcome,
    focusMode,
    activeCheckpoint,
    activeCheckpointPick,
    continueFromCheckpoint,
    handleTogglePlay,
    seek,
    openModal,
    toggleMute,
    toggleFocusMode,
  ]);

  const caption = getCaption(currentTime);
  const activeLabCta =
    !activeCheckpoint && !resolvedWelcome ? (stageLabCta?.(currentTime) ?? null) : null;
  const renderedControls =
    !activeCheckpoint && !resolvedWelcome && renderControls
      ? renderControls(currentTime, overrideProg, helpers)
      : null;

  return (
    <div className="relative flex flex-1 min-h-0 flex-col bg-[#EAE6DF]">
      {/* Main 16:9 Scaled Visual Stage Viewport */}
      <div
        ref={viewportRef}
        className="relative flex flex-1 min-h-0 items-center justify-center overflow-hidden px-3 py-2 sm:px-5 sm:py-2.5"
      >
        <div
          style={{ width: 1280 * scale, height: 720 * scale }}
          className="relative shrink-0 overflow-hidden rounded-[18px] bg-[#FAF9F6] ring-1 ring-stone-900/[0.08] shadow-[0_12px_40px_-12px_rgba(28,25,23,0.14),0_2px_8px_-2px_rgba(28,25,23,0.06)]"
        >
          <div
            style={{
              width: 1280,
              height: 720,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="relative bg-[#FAF9F6] text-stone-900"
          >
            {/* Subtle warm paper dot grid */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.26]"
              style={{
                backgroundImage: 'radial-gradient(#d6d3d1 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />

            {/* Primary Stage Content */}
            <main
              className={
                fullBleedStage
                  ? 'absolute inset-0 z-10 overflow-hidden'
                  : 'absolute inset-x-10 top-7 bottom-[58px] z-10 overflow-hidden'
              }
            >
              {renderStage(currentTime, overrideProg, helpers)}
            </main>
          </div>
        </div>

        {/* Out-of-flow floating mobile narrow-viewport tip */}
        {isNarrowViewport && !mobileHintDismissed && !focusMode && (
          <div className="absolute top-2 right-2 z-30 flex max-w-[calc(100%-16px)] items-center gap-1.5 rounded-full bg-[#FAF9F6]/94 py-1 pl-3 pr-1.5 text-[11px] text-stone-700 ring-1 ring-amber-300/80 shadow-sm backdrop-blur-md">
            <span className="truncate">竖屏画布偏小</span>
            <button
              type="button"
              onClick={onOpenHandbook}
              className="shrink-0 rounded-full bg-stone-900 px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-stone-800"
            >
              切到手册
            </button>
            <button
              type="button"
              onClick={() => setMobileHintDismissed(true)}
              aria-label="关闭提示"
              className="shrink-0 rounded-full p-0.5 text-stone-500 hover:bg-stone-900/[0.06] hover:text-stone-800"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Focus mode floating exit pill */}
        {focusMode && (
          <button
            type="button"
            onClick={toggleFocusMode}
            className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F6]/90 px-3 py-1 text-[11.5px] font-medium text-stone-700 ring-1 ring-stone-900/[0.1] shadow-sm backdrop-blur-md transition-colors hover:bg-white hover:text-stone-900"
          >
            <Minimize2 className="h-3.5 w-3.5 shrink-0" />
            <span>退出专注 · F</span>
          </button>
        )}

        {/* Out-of-flow floating interactive stage controls */}
        {!activeCheckpoint &&
          !resolvedWelcome &&
          ((hasOverride && onClearOverrides) || renderedControls || activeLabCta) && (
            <div className="pointer-events-none absolute inset-x-3 bottom-2 z-20 flex flex-wrap items-center justify-center gap-2">
              {renderedControls && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
                  {renderedControls}
                </div>
              )}
              {hasOverride && onClearOverrides && (
                <button
                  type="button"
                  onClick={() => {
                    onClearOverrides();
                    setPlaying(true);
                  }}
                  className="pointer-events-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50/92 px-3 py-1 text-[11.5px] font-semibold text-amber-900 ring-1 ring-amber-300/80 shadow-sm backdrop-blur-md transition-colors hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  恢复自动推进
                </button>
              )}
              {activeLabCta && (
                <button
                  type="button"
                  onClick={() => openModal(activeLabCta.tabId)}
                  className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FAF9F6]/92 px-3 py-1 text-[11.5px] font-semibold text-stone-900 ring-1 ring-amber-400/70 shadow-[0_6px_20px_-6px_rgba(28,25,23,0.18)] backdrop-blur-md transition-colors hover:bg-amber-50"
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span>{activeLabCta.label}</span>
                </button>
              )}
            </div>
          )}

        {/* Native Responsive Checkpoint Overlay (outside CSS scale) */}
        {activeCheckpoint && !resolvedWelcome && (
          <CheckpointOverlay
            checkpoint={activeCheckpoint}
            pickedOptionId={activeCheckpointPick}
            activeOption={activeCheckpointOption}
            onPick={(optionId) =>
              setCheckpointPicks((prev) => ({
                ...prev,
                [activeCheckpoint.id]: optionId,
              }))
            }
            onSkip={() => {
              setCheckpointPicks((prev) => ({
                ...prev,
                [activeCheckpoint.id]: '__skipped__',
              }))
              continueFromCheckpoint();
            }}
            onContinue={continueFromCheckpoint}
          />
        )}

        {/* Native Responsive Welcome Curtain Overlay (outside CSS scale) */}
        {resolvedWelcome && !modalOpen && (
          <WelcomeCurtainOverlay
            chapterCode={chapterCode}
            welcome={resolvedWelcome}
            onStart={handleDismissWelcome}
            onSwitchToHandbook={() => {
              setWelcomeDismissed(true);
              theaterEntry.startTheater();
              onOpenHandbook();
            }}
          />
        )}

        {/* Episode Complete Overlay (outside CSS scale) */}
        {currentTime >= duration - 0.05 &&
          !playing &&
          !endDismissed &&
          !modalOpen &&
          !hasWelcome &&
          !activeCheckpoint && (
            <EpisodeCompleteOverlay
              chapterCode={chapterCode}
              chapterTitle={chapterTitle}
              quizCount={quizItems.length}
              quizPassed={Boolean(quizDoneMap[chapterSlug])}
              nextLabel={nextLabel}
              onNextChapter={onNextChapter}
              onOpenQuiz={() => openModal('quiz')}
              onReplay={handleReplay}
              onDismiss={() => setEndDismissed(true)}
            />
          )}

        {/* Autoplay-blocked audio unlock pill */}
        {audioBlocked && !muted && playing && !hasWelcome && !modalOpen && (
          <button
            type="button"
            onClick={unlockAudio}
            className="absolute right-4 bottom-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50/95 px-3.5 py-1.5 text-[12px] font-bold text-amber-950 shadow-md backdrop-blur transition-colors hover:bg-amber-100"
          >
            <Volume2 className="h-3.5 w-3.5 text-amber-700" />
            点击开启配音
          </button>
        )}
      </div>

      {/* Unified Fixed-Height Light Editorial Cinema Console */}
      <TheaterTransportBar
        acts={acts}
        activeAct={activeAct}
        beatList={beatList}
        currentBeatIdx={currentBeatIdx}
        currentTime={currentTime}
        duration={duration}
        playing={playing}
        speed={speed}
        muted={muted}
        pausePerBeat={pausePerBeat}
        caption={caption}
        focusMode={focusMode}
        onTogglePlay={handleTogglePlay}
        onStepBeat={handleStepBeat}
        onJumpAct={(act) => {
          onClearOverrides?.();
          seek(act.jumpTime ?? act.start);
        }}
        onSeek={(sec) => {
          onClearOverrides?.();
          seek(sec);
        }}
        onChangeSpeed={handleChangeSpeed}
        onToggleMute={toggleMute}
        onTogglePausePerBeat={handleTogglePausePerBeat}
        onToggleFocusMode={toggleFocusMode}
      />

      {/* Single-Level Modal for Raw Traces, Deep Labs & Chapter Quiz */}
      <CompareModal
        open={modalOpen}
        onClose={handleCloseModal}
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
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setModalTab('quiz')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                modalTab === 'quiz'
                  ? 'bg-amber-600 text-white'
                  : 'border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              本集自测 ({quizItems.length} 题)
            </button>
          </div>
        }
      >
        {modalOpen ? (
          modalTab === 'quiz' ? (
            <ChapterQuiz
              chapterCode={chapterCode}
              chapterTitle={chapterTitle}
              chapterSlug={chapterSlug}
              items={quizItems}
              variant="modal"
              nextLabel={nextLabel}
              onAllCorrect={() => onMarkChapterRead(chapterSlug)}
              onNextChapter={
                onNextChapter
                  ? () => {
                      handleCloseModal();
                      onNextChapter();
                    }
                  : undefined
              }
            />
          ) : (
            renderModalTab(modalTab, handleCloseModal)
          )
        ) : null}
      </CompareModal>
    </div>
  );
}
