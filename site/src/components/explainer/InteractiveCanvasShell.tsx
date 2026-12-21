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
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CompareModal } from '../CompareModal.tsx';
import { EPISODES } from '../../data/courseCatalog.ts';
import { assetUrl } from '../../lib/assets.ts';
import { easeInOutCubic, formatTimecode } from './motion.ts';

export const QUIZ_STORAGE_KEY = 'ai-weekend-manual:quiz-done:v1';
const AUDIO_MUTED_STORAGE_KEY = 'ai-weekend-manual:audio-muted:v1';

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
}

function loadAudioMuted(): boolean {
  try {
    return localStorage.getItem(AUDIO_MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveAudioMuted(muted: boolean): void {
  try {
    localStorage.setItem(AUDIO_MUTED_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage restrictions
  }
}

function findBeatAtTime(list: CanvasBeat[], t: number, duration: number): CanvasBeat | null {
  if (list.length === 0 || t >= duration) return null;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const bEnd = b.end ?? list[i + 1]?.t ?? duration;
    if (t >= b.t && t < bEnd) return b;
  }
  return null;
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

export function markQuizDoneSlug(slug: string): Record<string, boolean> {
  const prev = loadQuizDoneSlugs();
  const next = { ...prev, [slug]: true };
  try {
    localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage restrictions
  }
  return next;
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
}: InteractiveCanvasShellProps) {
  const theaterEntry = useTheaterEntry();
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [mobileHintDismissed, setMobileHintDismissed] = useState(false);

  useEffect(() => {
    const onResize = () => setIsNarrowViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setWelcomeDismissed(false);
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

  const [playing, setPlaying] = useState(!initialPaused && !resolvedWelcome);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.5>(1);
  const speedRef = useRef<0.75 | 1 | 1.5>(speed);
  speedRef.current = speed;
  const [muted, setMuted] = useState<boolean>(() => loadAudioMuted());
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [audioBlocked, setAudioBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const [pausePerBeat, setPausePerBeat] = useState(false);
  const pausePerBeatRef = useRef(pausePerBeat);
  pausePerBeatRef.current = pausePerBeat;
  const [currentTime, setCurrentTime] = useState(() =>
    typeof initialTimeSec === 'number' && initialTimeSec >= 0 && initialTimeSec <= duration
      ? initialTimeSec
      : 0,
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      saveAudioMuted(next);
      if (!next) {
        setAudioBlocked(false);
      }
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

  const activeAudioBeat = useMemo(
    () => findBeatAtTime(beatList, currentTime, duration),
    [beatList, currentTime, duration],
  );

  const shouldPlayAudio =
    playing && !modalOpen && !hasWelcome && !activeCheckpointId && !muted;
  const shouldPlayAudioRef = useRef(shouldPlayAudio);
  shouldPlayAudioRef.current = shouldPlayAudio;

  // Create/destroy client-side audio elements lazily
  useEffect(() => {
    if (typeof Audio === 'undefined') return;
    const main = new Audio();
    main.preload = 'auto';
    const preloader = new Audio();
    preloader.preload = 'auto';
    audioRef.current = main;
    preloadAudioRef.current = preloader;
    return () => {
      main.pause();
      main.removeAttribute('src');
      main.dataset.srcKey = '';
      main.load();
      preloader.pause();
      preloader.removeAttribute('src');
      preloader.load();
      audioRef.current = null;
      preloadAudioRef.current = null;
    };
  }, []);

  // Reset audio element cleanly when switching chapters
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.dataset.srcKey = '';
      audio.removeAttribute('src');
      audio.load();
    }
    const preloader = preloadAudioRef.current;
    if (preloader) {
      preloader.pause();
      preloader.removeAttribute('src');
      preloader.load();
    }
    setAudioBlocked(false);
  }, [chapterSlug]);

  // Synchronize current beat audio playback & speed
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;

    if (!shouldPlayAudio || !activeAudioBeat?.audioSrc) {
      if (!audio.paused) audio.pause();
      return;
    }

    const offset = Math.max(0, timeRef.current - activeAudioBeat.t);
    if (
      activeAudioBeat.audioDurationSec !== undefined &&
      offset >= activeAudioBeat.audioDurationSec - 0.05
    ) {
      if (!audio.paused) audio.pause();
      return;
    }

    const resolvedSrc = assetUrl(activeAudioBeat.audioSrc);
    if (audio.dataset.srcKey !== resolvedSrc) {
      audio.dataset.srcKey = resolvedSrc;
      audio.src = resolvedSrc;
      audio.currentTime = offset;
      audio.playbackRate = speed;
      audio
        .play()
        .then(() => setAudioBlocked(false))
        .catch((err) => {
          if (err && (err as DOMException).name === 'NotAllowedError') {
            setAudioBlocked(true);
          }
        });
    } else if (!audio.ended) {
      if (Math.abs(audio.currentTime - offset) > 0.35) {
        audio.currentTime = offset;
      }
      if (audio.paused) {
        audio.playbackRate = speed;
        audio
          .play()
          .then(() => setAudioBlocked(false))
          .catch((err) => {
            if (err && (err as DOMException).name === 'NotAllowedError') {
              setAudioBlocked(true);
            }
          });
      }
    }
  }, [
    shouldPlayAudio,
    activeAudioBeat?.audioSrc,
    activeAudioBeat?.t,
    activeAudioBeat?.audioDurationSec,
    chapterSlug,
    speed,
  ]);

  // Preload the next beat's MP3 silently
  useEffect(() => {
    const preloader = preloadAudioRef.current;
    if (!preloader || currentBeatIdx < 0) return;
    const nextAudioSrc = beatList[currentBeatIdx + 1]?.audioSrc;
    if (!nextAudioSrc) return;
    const resolvedNext = assetUrl(nextAudioSrc);
    if (preloader.dataset.srcKey !== resolvedNext) {
      preloader.dataset.srcKey = resolvedNext;
      preloader.src = resolvedNext;
      preloader.load();
    }
  }, [chapterSlug, currentBeatIdx, beatList]);

  const prevSlugTimeRef = useRef({ chapterSlug, initialTimeSec });
  useEffect(() => {
    const slugOrTimeChanged =
      prevSlugTimeRef.current.chapterSlug !== chapterSlug ||
      prevSlugTimeRef.current.initialTimeSec !== initialTimeSec;
    prevSlugTimeRef.current = { chapterSlug, initialTimeSec };
    if (slugOrTimeChanged) {
      setCurrentTime(
        typeof initialTimeSec === 'number' && initialTimeSec >= 0 && initialTimeSec <= duration
          ? initialTimeSec
          : 0,
      );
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
    if (!playing || modalOpen || hasWelcome || activeCheckpointId) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const prevTime = timeRef.current;
      const dtNext = Math.min(duration, prevTime + dt * speedRef.current);
      let next = dtNext;

      // Zero-drift clock: lock timeline progression to active audio element when playing
      const audio = audioRef.current;
      const curBeat = findBeatAtTime(beatListRef.current, prevTime, duration);
      if (
        shouldPlayAudioRef.current &&
        audio &&
        curBeat?.audioSrc &&
        audio.dataset.srcKey === assetUrl(curBeat.audioSrc) &&
        !audio.paused &&
        !audio.ended &&
        audio.readyState >= 2
      ) {
        const audioPos = curBeat.t + audio.currentTime;
        const beatEnd = curBeat.end ?? duration;
        next = Math.max(prevTime, Math.min(beatEnd, audioPos));
      }

      // Pause at unanswered Predict-Observe-Explain checkpoint when crossing its timestamp
      const cpList = checkpointsRef.current;
      if (next > prevTime && cpList && cpList.length > 0) {
        const hit = cpList.find(
          (cp) => !checkpointPicksRef.current[cp.id] && prevTime < cp.at && next >= cp.at,
        );
        if (hit) {
          audio?.pause();
          timeRef.current = hit.at;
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
          audio?.pause();
          timeRef.current = nextBeat.t;
          setCurrentTime(nextBeat.t);
          setPlaying(false);
          return;
        }
      }

      timeRef.current = next;
      setCurrentTime(next);
      if (!readMarkedRef.current && next >= duration * 0.85) {
        readMarkedRef.current = true;
        onMarkChapterRead(chapterSlug);
      }
      if (next >= duration) {
        audio?.pause();
        setPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, modalOpen, hasWelcome, activeCheckpointId, duration, chapterSlug, onMarkChapterRead]);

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
    const nextT = Math.min(duration, timeRef.current + 0.15);
    timeRef.current = nextT;
    setCurrentTime(nextT);
    setPlaying(true);
  }, [duration]);

  const handleDismissWelcome = useCallback(() => {
    setWelcomeDismissed(true);
    onDismissWelcome?.();
    theaterEntry.startTheater();
    setPlaying(true);
  }, [onDismissWelcome, theaterEntry]);

  const seek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(duration, sec));
      setActiveCheckpointId(null);
      timeRef.current = clamped;
      setCurrentTime(clamped);

      const audio = audioRef.current;
      if (audio) {
        const targetBeat = findBeatAtTime(beatListRef.current, clamped, duration);
        const expectedSrc = targetBeat?.audioSrc ? assetUrl(targetBeat.audioSrc) : '';
        if (!targetBeat || !expectedSrc || audio.dataset.srcKey !== expectedSrc) {
          audio.pause();
        } else {
          const offset = Math.max(0, clamped - targetBeat.t);
          if (
            targetBeat.audioDurationSec !== undefined &&
            offset >= targetBeat.audioDurationSec - 0.05
          ) {
            audio.pause();
          } else if (audio.readyState >= 1) {
            audio.currentTime = offset;
          }
        }
      }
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
          timeRef.current = 0;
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
      if (hasWelcome) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (activeCheckpoint) {
          if (activeCheckpointPick && activeCheckpointPick !== '__skipped__') {
            continueFromCheckpoint();
          }
          return;
        }
        if (playing) {
          setPlaying(false);
        } else {
          if (timeRef.current >= duration - 0.15) {
            timeRef.current = 0;
            setCurrentTime(0);
          }
          setPlaying(true);
        }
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    modalOpen,
    hasWelcome,
    activeCheckpoint,
    activeCheckpointPick,
    continueFromCheckpoint,
    playing,
    duration,
    seek,
    openModal,
    toggleMute,
  ]);

  const handleSelectQuizOption = (qId: string, optIdx: number) => {
    const nextAnswers = { ...quizAnswers, [qId]: optIdx };
    setQuizAnswers(nextAnswers);
    const allAnswered = quizItems.length > 0 && quizItems.every((q) => nextAnswers[q.id] !== undefined);
    const allCorrect = allAnswered && quizItems.every((q) => nextAnswers[q.id] === q.correctIdx);
    if (allCorrect) {
      setQuizDoneMap(markQuizDoneSlug(chapterSlug));
      onMarkChapterRead(chapterSlug);
    }
  };

  const caption = getCaption(currentTime);
  const activeLabCta =
    !activeCheckpoint && !resolvedWelcome ? (stageLabCta?.(currentTime) ?? null) : null;
  const renderedControls =
    !activeCheckpoint && !resolvedWelcome && renderControls
      ? renderControls(currentTime, overrideProg, helpers)
      : null;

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
  const stepBeatRef = useRef(handleStepBeat);
  stepBeatRef.current = handleStepBeat;

  return (
    <div className="relative flex flex-col h-[calc(100dvh-56px)] min-h-[560px] bg-stone-100 select-none">
      {isNarrowViewport && !mobileHintDismissed && (
        <div className="flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-950 shrink-0">
          <span className="leading-snug">
            手机竖屏看 16:9 剧场画布偏小，建议横屏观看，或切换为手机友好的参考手册模式。
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHandbook}
              className="rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-stone-800 cursor-pointer"
            >
              切到手册
            </button>
            <button
              type="button"
              onClick={() => setMobileHintDismissed(true)}
              aria-label="关闭提示"
              className="rounded-md p-1 text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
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

            {/* Floating On-Canvas Variable Control Pill + Contextual Stage Lab CTA */}
            {(renderedControls || activeLabCta) && (
              <div className="absolute bottom-[94px] left-1/2 -translate-x-1/2 z-20 flex flex-nowrap items-center justify-center gap-2 max-w-[1160px]">
                {renderedControls}
                {activeLabCta && (
                  <button
                    type="button"
                    onClick={() => openModal(activeLabCta.tabId)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/90 bg-amber-50/95 hover:bg-amber-100 px-3.5 py-1.5 text-[12px] font-bold text-amber-950 shadow-sm backdrop-blur transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>{activeLabCta.label}</span>
                  </button>
                )}
              </div>
            )}

            {/* Predict-Observe-Explain Checkpoint Overlay */}
            {activeCheckpoint && !resolvedWelcome && (
              <div className="absolute inset-x-10 bottom-[104px] z-30 flex justify-center">
                <div className="max-w-2xl w-full rounded-2xl border border-stone-200/95 bg-white/97 backdrop-blur-sm shadow-xl px-5 py-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-900 font-mono text-[11px] font-bold shrink-0">
                        <Sparkles className="w-3 h-3 text-amber-600" />
                        停顿猜一猜
                      </span>
                      <span className="text-[12px] font-medium text-stone-500 truncate">
                        {activeCheckpoint.eyebrow}
                      </span>
                    </div>
                    {!activeCheckpointOption && (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckpointPicks((prev) => ({
                            ...prev,
                            [activeCheckpoint.id]: '__skipped__',
                          }));
                          continueFromCheckpoint();
                        }}
                        className="text-[11.5px] font-medium text-stone-400 hover:text-stone-700 transition-colors shrink-0 cursor-pointer"
                      >
                        跳过，直接看结果
                      </button>
                    )}
                  </div>

                  <p className="text-[15px] font-bold leading-snug text-stone-900">
                    {activeCheckpoint.question}
                  </p>

                  <div
                    className={`grid gap-2 ${
                      activeCheckpoint.options.length === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {activeCheckpoint.options.map((opt) => {
                      const picked = activeCheckpointPick === opt.id;
                      const isLocked = Boolean(activeCheckpointOption);
                      const isRight = picked && Boolean(opt.isExpected);
                      const isWrong = picked && !opt.isExpected;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setCheckpointPicks((prev) => ({
                              ...prev,
                              [activeCheckpoint.id]: opt.id,
                            }))
                          }
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-[13px] leading-snug transition-colors cursor-pointer ${
                            isRight
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold'
                              : isWrong
                                ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
                                : isLocked
                                  ? 'bg-stone-50 border-stone-200 text-stone-500'
                                  : 'bg-white hover:bg-stone-50 border-stone-200 hover:border-stone-300 text-stone-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeCheckpointOption && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div
                        className={`flex-1 rounded-xl border px-3.5 py-2 text-[12.5px] leading-relaxed ${
                          activeCheckpointOption.isExpected
                            ? 'bg-emerald-50/85 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50/90 border-amber-200 text-amber-950'
                        }`}
                      >
                        <span className="font-bold mr-1">
                          {activeCheckpointOption.isExpected ? '猜中方向：' : '提示：'}
                        </span>
                        {activeCheckpointOption.feedback}
                      </div>
                      <button
                        type="button"
                        onClick={continueFromCheckpoint}
                        className="inline-flex shrink-0 items-center justify-center gap-1 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[12.5px] font-bold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        继续看揭晓 →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Theater Welcome Curtain */}
            {resolvedWelcome && !modalOpen && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#FBFAF7]/92 backdrop-blur-sm px-10">
                <div className="max-w-2xl w-full rounded-3xl border border-stone-200/90 bg-white px-10 py-9 shadow-xl text-center space-y-5">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-100 border border-stone-200 text-stone-700 font-mono text-[11.5px] font-bold">
                    <span>{chapterCode}</span>
                    <span className="text-stone-300">·</span>
                    <span>互动实录剧场</span>
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="text-[30px] font-extrabold tracking-tight text-stone-900 leading-tight">
                      {resolvedWelcome.title}
                    </h2>
                    <p className="text-[15px] leading-relaxed text-stone-600 max-w-xl mx-auto">
                      {resolvedWelcome.subtitle}
                    </p>
                  </div>

                  {resolvedWelcome.bullets.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {resolvedWelcome.bullets.map((b) => (
                        <span
                          key={b}
                          className="px-3 py-1 rounded-lg bg-amber-50/80 border border-amber-200/80 text-[12.5px] font-medium text-amber-950"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={handleDismissWelcome}
                      className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-[14.5px] font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      {resolvedWelcome.ctaLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWelcomeDismissed(true);
                        theaterEntry.startTheater();
                        onOpenHandbook();
                      }}
                      className="text-[12.5px] font-medium text-stone-500 hover:text-stone-900 underline underline-offset-4 transition-colors cursor-pointer"
                    >
                      改用参考手册阅读
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Spoken-Style Lower-Third Narration Bar */}
            {caption !== null && (
              <footer className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[1160px] w-fit">
                <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/95 backdrop-blur border border-stone-200/90 shadow-sm text-[14px] leading-snug text-stone-800 font-medium text-left">
                  {typeof caption !== 'string' && caption.tag && (
                    <span className="shrink-0 rounded-lg bg-stone-900 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
                      {caption.tag}
                    </span>
                  )}
                  <span className="line-clamp-3">
                    {typeof caption === 'string' ? caption : caption.main}
                  </span>
                </div>
              </footer>
            )}
          </div>
        </div>
      </div>

      {/* Autoplay-blocked audio unlock pill */}
      {audioBlocked && !muted && playing && !hasWelcome && !modalOpen && (
        <button
          type="button"
          onClick={() => {
            const audio = audioRef.current;
            if (!audio) return;
            audio
              .play()
              .then(() => setAudioBlocked(false))
              .catch(() => {});
          }}
          className="absolute bottom-[64px] right-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50/95 hover:bg-amber-100 px-3.5 py-1.5 text-[12px] font-bold text-amber-950 shadow-md backdrop-blur transition-colors cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5 text-amber-700" />
          点击开启配音
        </button>
      )}

      {/* Bottom Transport & Act Scrubber */}
      <div className="h-[54px] shrink-0 bg-white border-t border-stone-200 px-4 flex items-center gap-3 z-20">
        <button
          type="button"
          onClick={() => {
            if (hasWelcome) {
              handleDismissWelcome();
              return;
            }
            if (playing) {
              setPlaying(false);
            } else {
              if (currentTime >= duration - 0.15) {
                timeRef.current = 0;
                setCurrentTime(0);
              }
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

        {/* Voiceover Mute Toggle */}
        <button
          type="button"
          onClick={toggleMute}
          title="切换配音静音 (M)"
          aria-label={muted ? '开启配音' : '静音配音'}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            muted
              ? 'border-stone-200 bg-stone-100 text-stone-500 hover:bg-stone-200'
              : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
          }`}
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          )}
          <span className="hidden sm:inline">{muted ? '静音' : '配音'}</span>
        </button>

        {/* Auto-advance vs Pause-per-beat toggle */}
        {beatList.length > 0 && (
          <button
            type="button"
            onClick={() => setPausePerBeat((v) => !v)}
            title="开启后每播完一拍会自动停顿，方便无声阅读（按空格或 → 继续）"
            className={`hidden sm:inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              pausePerBeat
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
            }`}
          >
            {pausePerBeat ? '逐拍停顿' : '连续播放'}
          </button>
        )}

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
