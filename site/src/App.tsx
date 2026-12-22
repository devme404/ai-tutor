import { MDXProvider } from '@mdx-js/react';
import {
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  BookText,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Compass,
  FileSpreadsheet,
  FlaskConical,
  Menu,
  Terminal,
  Type,
  Wrench,
  X,
} from 'lucide-react';
import {
  isValidElement,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ChapterQuiz, useQuizDoneSlugs } from './components/ChapterQuiz.tsx';
import { CheatSheetModal } from './components/CheatSheetModal.tsx';
import { CodeBlock } from './components/CodeBlock.tsx';
import { shouldAutoOpenModal } from './components/CompareModal.tsx';
import { GuidedTheater } from './components/GuidedTheater.tsx';
import {
  TheaterChromeContext,
  TheaterEntryContext,
} from './components/explainer/InteractiveCanvasShell.tsx';
import { AttentionDilutionStage } from './components/AttentionDilutionStage.tsx';
import { SceneIndexModal } from './components/SceneIndexModal.tsx';
import {
  LazyTokenizerMoeCalc as TokenizerMoeCalc,
  LazyBlindTestArena as BlindTestArena,
  LazyApiMetricsComparator as ApiMetricsComparator,
  LazyTraceViewer as TraceViewer,
  LazyVisionEvalBoard as VisionEvalBoard,
  LazyVibeVsSpecRace as VibeVsSpecRace,
  LazyEffortQuantStage as EffortQuantStage,
  LazyMissionProjectsStage as MissionProjectsStage,
  LazySummaryAchievementStage as SummaryAchievementStage,
  LazyVerifiabilityStage as VerifiabilityStage,
  LazyWeekendMapStage as WeekendMapStage,
  LazyCodeVisualEmbed as CodeVisualEmbed,
  LazyCostSimulator as CostSimulator,
  LazyEcosystemRadar as EcosystemRadar,
  LazyStarterKitPanel as StarterKitPanel,
  LazyLlmEvolutionTimeline as LlmEvolutionTimeline,
  LazyToolLadderInteractive as ToolLadderInteractive,
} from './components/lazyLabs.tsx';
import { EPISODES, type EpisodeCatalogItem } from './data/courseCatalog.ts';
import snapshot from './data/ecosystem-snapshot.json';
import { ALL_LABS, useExploredLabs } from './lib/progress.ts';

const Chapter01 = lazy(() => import('./content/01_landscape.mdx'));
const Chapter02 = lazy(() => import('./content/02_principles.mdx'));
const Chapter03 = lazy(() => import('./content/03_models_eval.mdx'));
const Chapter04 = lazy(() => import('./content/04_context_cache.mdx'));
const Chapter05 = lazy(() => import('./content/05_agent_harness.mdx'));
const Chapter06 = lazy(() => import('./content/06_build_project.mdx'));
const Chapter07 = lazy(() => import('./content/07_extensions.mdx'));

type ChapterComponent = typeof Chapter01;

const MDX_BY_SLUG: Record<string, ChapterComponent> = {
  '01-landscape': Chapter01,
  '02-principles': Chapter02,
  '03-models-eval': Chapter03,
  '04-context-cache': Chapter04,
  '05-agent-harness': Chapter05,
  '06-build-project': Chapter06,
  '07-extensions': Chapter07,
};

interface ChapterItem extends EpisodeCatalogItem {
  Component: ChapterComponent;
}

const CHAPTERS: ChapterItem[] = EPISODES.map((ep) => ({
  ...ep,
  Component: MDX_BY_SLUG[ep.slug] ?? Chapter01,
}));

function extractCodeProps(children: ReactNode): { code: string; language: string } | null {
  if (isValidElement(children)) {
    const props = children.props as { className?: string; children?: ReactNode };
    const langMatch = /language-([\w-]+)/.exec(props.className || '');
    const code = typeof props.children === 'string' ? props.children : String(props.children ?? '');
    return { code, language: langMatch?.[1] || 'text' };
  }
  return null;
}

const MDX_COMPONENTS = {
  TokenizerMoeCalc,
  BlindTestArena,
  EcosystemRadar,
  ApiMetricsComparator,
  TraceViewer,
  VisionEvalBoard,
  CodeVisualEmbed,
  CostSimulator,
  StarterKitPanel,
  LlmEvolutionTimeline,
  AttentionDilutionStage,
  ToolLadderInteractive,
  VibeVsSpecRace,
  EffortQuantStage,
  MissionProjectsStage,
  SummaryAchievementStage,
  VerifiabilityStage,
  WeekendMapStage,
  pre: ({ children }: { children?: ReactNode }) => {
    const info = extractCodeProps(children);
    if (!info) return <pre>{children}</pre>;
    return <CodeBlock code={info.code} language={info.language} />;
  },
  table: ({ children }: { children?: ReactNode }) => (
    <div className="my-5 overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-2xs">
      <table>{children}</table>
    </div>
  ),
};

function parseRouteFromHash(): {
  slug: string;
  filmTimeSec: number;
  filmPaused: boolean;
  labTabId?: string;
} {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const [pathPart, queryPart] = raw.split('?');
  const slug = pathPart
    ? CHAPTERS.some((c) => c.slug === pathPart)
      ? pathPart
      : CHAPTERS[0].slug
    : CHAPTERS[0].slug;
  let filmTimeSec = 0;
  let filmPaused = false;
  let labTabId: string | undefined;
  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    const t = Number(params.get('t'));
    if (Number.isFinite(t) && t >= 0) filmTimeSec = t;
    filmPaused = params.get('pause') === '1';
    const labParam = params.get('lab');
    if (labParam) labTabId = labParam;
  }
  return { slug, filmTimeSec, filmPaused, labTabId };
}

const READ_STORAGE_KEY = 'ai-weekend-manual:read-chapters:v2';
const MODE_STORAGE_KEY = 'ai-weekend-manual:view-mode:v2';
const SCALE_STORAGE_KEY = 'ai-weekend-manual:reading-scale:v1';

interface TocHeading {
  id: string;
  text: string;
}

export function App() {
  const initialRoute = parseRouteFromHash();
  const [activeSlug, setActiveSlug] = useState<string>(initialRoute.slug);
  const [filmTimeSec, setFilmTimeSec] = useState<number>(initialRoute.filmTimeSec);
  const [filmPaused, setFilmPaused] = useState<boolean>(initialRoute.filmPaused);
  const [labTabId, setLabTabId] = useState<string | undefined>(initialRoute.labTabId);
  const [viewMode, setViewMode] = useState<'theater' | 'handbook'>(() => {
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      return saved === 'handbook' ? 'handbook' : 'theater';
    } catch {
      return 'theater';
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sceneIndexOpen, setSceneIndexOpen] = useState(() => shouldAutoOpenModal('scenes'));
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);
  const [labsPopoverOpen, setLabsPopoverOpen] = useState(false);
  const [activeActLabel, setActiveActLabel] = useState<string | null>(null);
  const [openModalNonce, setOpenModalNonce] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [epMenuOpen, setEpMenuOpen] = useState(false);
  const [largeText, setLargeText] = useState(() => {
    try {
      return localStorage.getItem(SCALE_STORAGE_KEY) === 'large';
    } catch {
      return false;
    }
  });
  const [scrollPct, setScrollPct] = useState(0);
  const [tocHeadings, setTocHeadings] = useState<TocHeading[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [hasLabWidget, setHasLabWidget] = useState(false);
  const articleRef = useRef<HTMLDivElement>(null);
  const labsPopoverRef = useRef<HTMLDivElement>(null);
  const epMenuRef = useRef<HTMLDivElement>(null);
  const exploredLabs = useExploredLabs();
  const quizDoneMap = useQuizDoneSlugs();

  const toggleFocusMode = useCallback(() => setFocusMode((v) => !v), []);

  const theaterChromeValue = useMemo(
    () => ({
      activeActLabel,
      setActiveActLabel,
      openModalNonce,
      focusMode,
      toggleFocusMode,
    }),
    [activeActLabel, openModalNonce, focusMode, toggleFocusMode],
  );

  const [readSlugs, setReadSlugs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(READ_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [hasStartedTheater, setHasStartedTheater] = useState<boolean>(() =>
    Boolean(initialRoute.filmTimeSec > 0 || initialRoute.labTabId || readSlugs.length > 0),
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!sceneIndexOpen && document.body.dataset.modalOpen === 'true') {
          return;
        }
        e.preventDefault();
        setSceneIndexOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sceneIndexOpen]);

  useEffect(() => {
    if (!labsPopoverOpen) return;
    const onClickOutside = (ev: MouseEvent) => {
      if (labsPopoverRef.current && !labsPopoverRef.current.contains(ev.target as Node)) {
        setLabsPopoverOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setLabsPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [labsPopoverOpen]);

  useEffect(() => {
    if (!epMenuOpen) return;
    const onClickOutside = (ev: MouseEvent) => {
      if (epMenuRef.current && !epMenuRef.current.contains(ev.target as Node)) {
        setEpMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setEpMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [epMenuOpen]);

  useEffect(() => {
    const onHashChange = () => {
      const r = parseRouteFromHash();
      setActiveSlug(r.slug);
      setFilmTimeSec(r.filmTimeSec);
      setFilmPaused(r.filmPaused);
      setLabTabId(r.labTabId);
      if (!r.labTabId) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Build right-side On-This-Page TOC in handbook mode
  useEffect(() => {
    if (viewMode !== 'handbook') {
      setScrollPct(0);
      return;
    }
    const root = articleRef.current;
    if (!root) return;

    let h2List: HTMLHeadingElement[] = [];
    let headings: TocHeading[] = [];
    let rafId: number | null = null;

    const updateScroll = () => {
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      setScrollPct(Math.min(100, Math.max(0, Math.round((window.scrollY / maxScroll) * 100))));

      let currentId = headings[0]?.id ?? '';
      for (const h of h2List) {
        if (h.getBoundingClientRect().top <= 130) {
          currentId = h.id;
        }
      }
      setActiveHeadingId(currentId);
    };

    const scanHeadings = () => {
      h2List = Array.from(root.querySelectorAll('h2'));
      headings = h2List.map((el, i) => {
        const id = el.id || `sec-${activeSlug}-${i}`;
        el.id = id;
        return { id, text: el.textContent?.trim() || `小节 ${i + 1}` };
      });
      setTocHeadings(headings);
      setActiveHeadingId((prev) =>
        prev && headings.some((h) => h.id === prev) ? prev : (headings[0]?.id ?? ''),
      );
      setHasLabWidget(Boolean(root.querySelector('.not-prose')));
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      setScrollPct(Math.min(100, Math.max(0, Math.round((window.scrollY / maxScroll) * 100))));
    };

    scanHeadings();

    const observer = new MutationObserver(() => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        scanHeadings();
      });
    });
    observer.observe(root, { childList: true, subtree: true });

    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('scroll', updateScroll);
    };
  }, [activeSlug, viewMode]);

  const currentIdx = Math.max(
    0,
    CHAPTERS.findIndex((c) => c.slug === activeSlug),
  );
  const current = CHAPTERS[currentIdx];
  const prevChapter = currentIdx > 0 ? CHAPTERS[currentIdx - 1] : null;
  const nextChapter = currentIdx < CHAPTERS.length - 1 ? CHAPTERS[currentIdx + 1] : null;
  const ActiveComponent = current.Component;

  const navigate = (
    slug: string,
    options?: { timeSec?: number; paused?: boolean; labTabId?: string },
  ) => {
    const t = options?.timeSec ?? 0;
    const paused = options?.paused ?? false;
    const nextLab = options?.labTabId;
    const params = new URLSearchParams();
    if (t > 0) params.set('t', String(Number(t.toFixed(1))));
    if (paused) params.set('pause', '1');
    if (nextLab) params.set('lab', nextLab);
    const qs = params.toString();
    window.location.hash = qs ? `#/${slug}?${qs}` : `#/${slug}`;

    setActiveSlug(slug);
    setFilmTimeSec(t);
    setFilmPaused(paused);
    setLabTabId(nextLab);
    setMobileOpen(false);
    setLabsPopoverOpen(false);
    setEpMenuOpen(false);
    if (!nextLab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCloseLabModal = () => {
    setLabTabId(undefined);
    const raw = window.location.hash.replace(/^#\/?/, '').trim();
    const [pathPart, queryPart] = raw.split('?');
    if (!queryPart) return;
    const params = new URLSearchParams(queryPart);
    if (!params.has('lab')) return;
    params.delete('lab');
    const qs = params.toString();
    const slug = pathPart || activeSlug;
    const nextHash = qs ? `#/${slug}?${qs}` : `#/${slug}`;
    window.history.replaceState(null, '', nextHash);
  };

  const switchMode = (nextMode: 'theater' | 'handbook') => {
    setViewMode(nextMode);
    setEpMenuOpen(false);
    if (nextMode === 'handbook') {
      setFocusMode(false);
    }
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const markRead = (slug: string) => {
    setReadSlugs((prev) => {
      if (prev.includes(slug)) return prev;
      const next = [...prev, slug];
      try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const toggleRead = (slug: string) => {
    setReadSlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const jumpToFirstWidget = () => {
    const first = articleRef.current?.querySelector('.not-prose');
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isDone = readSlugs.includes(current.slug);
  const completionPct = Math.round((readSlugs.length / CHAPTERS.length) * 100);
  const groups = Array.from(new Set(CHAPTERS.map((c) => c.group)));

  return (
    <div
      className={`${
        viewMode === 'theater'
          ? 'flex h-dvh flex-col overflow-hidden bg-[#F6F4EF] text-stone-900'
          : 'min-h-screen bg-[#F6F4EF] text-stone-900'
      } ${largeText ? 'reading-large' : ''}`}
    >
      {/* Top Continuous Scroll Progress Bar (Handbook mode) */}
      {viewMode === 'handbook' && (
        <div className="fixed inset-x-0 top-0 z-40 h-0.5 bg-stone-200/70">
          <div
            style={{ width: `${scrollPct}%` }}
            className="h-full bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 transition-[width] duration-150"
          />
        </div>
      )}

      {/* Top Navigation Bar */}
      {viewMode === 'theater' ? (
        !focusMode && (
          <header className="shrink-0 z-30 h-11 border-b border-stone-900/[0.08] bg-[#F4F1EA]/92 backdrop-blur-md">
            <div className="mx-auto flex h-full max-w-[1680px] flex-nowrap items-center justify-between gap-1 px-2 sm:gap-2 sm:px-4">
              {/* Left: Brand mark + Episode Selector Dropdown + Prev/Next */}
              <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-stone-900 text-amber-400 shadow-2xs">
                  <BookOpen className="h-3.5 w-3.5" />
                </div>

                <div ref={epMenuRef} className="relative min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEpMenuOpen((v) => {
                        const next = !v;
                        if (next) setLabsPopoverOpen(false);
                        return next;
                      })
                    }
                    aria-expanded={epMenuOpen}
                    aria-haspopup="menu"
                    className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-lg px-1.5 py-1 text-[12.5px] font-bold text-stone-900 transition-colors hover:bg-stone-900/[0.06] sm:gap-1.5 sm:px-2"
                    title="切换剧集"
                  >
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-stone-500">
                      {current.code}
                    </span>
                    <span className="truncate max-w-[130px] sm:max-w-[230px] md:max-w-[280px]">
                      {current.shortTitle}
                    </span>
                    {isDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                  </button>

                  {epMenuOpen && (
                    <div
                      role="menu"
                      className="absolute left-0 mt-2 w-80 sm:w-96 max-h-[70vh] overflow-y-auto rounded-2xl bg-[#FAF9F6] p-2 ring-1 ring-stone-900/[0.1] shadow-[0_18px_48px_-12px_rgba(28,25,23,0.22)] z-50"
                    >
                      {groups.map((grp, grpIdx) => (
                        <div key={grp} className={grpIdx > 0 ? 'mt-2 pt-2 border-t border-stone-900/[0.06]' : ''}>
                          <div className="px-2.5 pb-1 pt-0.5 text-[10.5px] font-bold tracking-wider text-stone-400 uppercase">
                            {grp}
                          </div>
                          <div className="space-y-0.5">
                            {CHAPTERS.filter((c) => c.group === grp).map((ch) => {
                              const active = ch.slug === current.slug;
                              const checked = readSlugs.includes(ch.slug);
                              return (
                                <button
                                  key={ch.slug}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => navigate(ch.slug)}
                                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                                    active
                                      ? 'bg-stone-900/[0.07] text-stone-900'
                                      : 'text-stone-700 hover:bg-stone-900/[0.04] hover:text-stone-900'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="shrink-0 font-mono text-[10.5px] font-bold text-stone-500">
                                        {ch.code}
                                      </span>
                                      <span className="truncate text-[12.5px] font-bold text-stone-900">
                                        {ch.shortTitle}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-stone-500">
                                      <span>{ch.duration}</span>
                                      <span>·</span>
                                      <span>{ch.mode}</span>
                                    </div>
                                  </div>
                                  {checked && (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="hidden sm:inline-flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={!prevChapter}
                    onClick={() => prevChapter && navigate(prevChapter.slug)}
                    title={prevChapter ? `上一集：${prevChapter.title}` : '已是第一集'}
                    aria-label={prevChapter ? `上一集：${prevChapter.title}` : '已是第一集'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900 disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!nextChapter}
                    onClick={() => {
                      if (!nextChapter) return;
                      markRead(current.slug);
                      navigate(nextChapter.slug);
                    }}
                    title={nextChapter ? `下一集：${nextChapter.title}` : '已是最后一集'}
                    aria-label={nextChapter ? `下一集：${nextChapter.title}` : '已是最后一集'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900 disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Center: Active Act Label */}
              <div className="hidden lg:flex min-w-0 flex-1 justify-center px-3">
                {activeActLabel && (
                  <span className="truncate text-[11.5px] font-medium text-stone-500">
                    {activeActLabel}
                  </span>
                )}
              </div>

              {/* Right: Lab/Quiz trigger + Mode Switcher + Toolbox Popover */}
              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpenModalNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold whitespace-nowrap text-stone-700 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900 sm:px-2.5"
                  title="打开实录与自测"
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span className="hidden sm:inline">实录与自测</span>
                  {Boolean(quizDoneMap[current.slug]) && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  )}
                </button>

                <div className="inline-flex rounded-lg bg-stone-900/[0.06] p-0.5 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => switchMode('theater')}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-bold whitespace-nowrap text-stone-900 shadow-2xs transition-colors"
                  >
                    <Clapperboard className="h-3.5 w-3.5" />
                    <span className="sm:hidden">剧场</span>
                    <span className="hidden sm:inline">动画剧场</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('handbook')}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold whitespace-nowrap text-stone-600 transition-colors hover:text-stone-900"
                  >
                    <BookText className="h-3.5 w-3.5" />
                    <span className="sm:hidden">手册</span>
                    <span className="hidden sm:inline">参考手册</span>
                  </button>
                </div>

                <div ref={labsPopoverRef} className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setLabsPopoverOpen((v) => {
                        const next = !v;
                        if (next) setEpMenuOpen(false);
                        return next;
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[12px] font-semibold whitespace-nowrap text-stone-700 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900 sm:gap-1.5 sm:px-2"
                    title={`打开工具箱：课程索引、速查卡与 ${ALL_LABS.length} 组交互实验`}
                  >
                    <Wrench className="h-3.5 w-3.5 text-stone-500" />
                    <span className="hidden sm:inline">工具箱</span>
                    <span className="font-mono text-[11px] font-bold text-stone-500">
                      {exploredLabs.length}/{ALL_LABS.length}
                    </span>
                    <ChevronDown className="h-3 w-3 text-stone-400" />
                  </button>

                  {labsPopoverOpen && (
                    <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl bg-[#FAF9F6] ring-1 ring-stone-900/[0.1] shadow-[0_18px_48px_-12px_rgba(28,25,23,0.22)] z-50">
                      <div className="grid grid-cols-2 gap-1.5 border-b border-stone-900/[0.07] bg-[#F4F1EA]/70 p-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLabsPopoverOpen(false);
                            setSceneIndexOpen(true);
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-stone-800 ring-1 ring-stone-900/[0.08] transition hover:bg-stone-100"
                        >
                          <Compass className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          <span>课程索引</span>
                          <kbd className="rounded border border-stone-200 bg-stone-50 px-1 font-mono text-[10px] text-stone-500">
                            ⌘K
                          </kbd>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLabsPopoverOpen(false);
                            setCheatSheetOpen(true);
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-stone-800 ring-1 ring-stone-900/[0.08] transition hover:bg-stone-100"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>一页工程速查卡</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between border-b border-stone-900/[0.06] bg-[#F4F1EA]/40 px-4 py-2.5">
                        <span className="text-xs font-extrabold text-stone-900">
                          {ALL_LABS.length} 组核心交互实验（点击直达）
                        </span>
                        <span className="font-mono text-[11px] font-bold text-amber-800">
                          {exploredLabs.length}/{ALL_LABS.length}
                        </span>
                      </div>
                      <div className="max-h-96 divide-y divide-stone-900/[0.05] overflow-y-auto p-1.5">
                        {ALL_LABS.map((lab) => {
                          const done = exploredLabs.includes(lab.id);
                          return (
                            <button
                              key={lab.id}
                              type="button"
                              onClick={() => {
                                setHasStartedTheater(true);
                                switchMode('theater');
                                navigate(lab.slug, { paused: true, labTabId: lab.labTabId });
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-stone-900/[0.05]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                    {lab.epCode}
                                  </span>
                                  <span className="truncate font-bold text-stone-800">{lab.label}</span>
                                </div>
                              </div>
                              {done ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
        )
      ) : (
        <header className="sticky top-0 z-30 border-b border-stone-900/[0.08] bg-[#FAF9F6]/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 xl:flex-nowrap">
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100 lg:hidden"
                aria-label="切换目录"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-stone-900 to-stone-700 text-white shadow-xs">
                  <BookOpen className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold tracking-tight whitespace-nowrap text-stone-900">
                    AI 时代入门与实战指南
                  </div>
                  <div className="hidden text-[10px] text-stone-500 2xl:block">
                    看懂底层原理 · 认清主流模型与工具 · 亲手驾驭 Coding Agent · 快照 {snapshot.recorded_at}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSceneIndexOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold whitespace-nowrap text-stone-700 transition hover:bg-stone-100"
                title="搜索与快捷跳转全课程章节与实验 (⌘K / Ctrl+K)"
              >
                <Compass className="h-3.5 w-3.5 text-blue-600" />
                <span className="hidden sm:inline">课程索引</span>
                <kbd className="hidden rounded border border-stone-200 bg-stone-50 px-1 font-mono text-[10px] text-stone-500 2xl:inline">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setCheatSheetOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold whitespace-nowrap text-stone-700 transition hover:bg-stone-100"
                title="打开全课程一页工程速查卡"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                <span className="hidden sm:inline">速查卡</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLargeText((v) => {
                    const next = !v;
                    try {
                      localStorage.setItem(SCALE_STORAGE_KEY, next ? 'large' : 'standard');
                    } catch {}
                    return next;
                  });
                }}
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold transition ${
                  largeText
                    ? 'border-blue-300 bg-blue-50 text-blue-700'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
                }`}
                title="切换参考手册正文字号（标准 / 舒展）"
              >
                <Type className="h-3.5 w-3.5" />
                <span>{largeText ? 'A+' : 'A'}</span>
              </button>

              {/* Dual Mode Switcher */}
              <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => switchMode('theater')}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold whitespace-nowrap text-stone-600 transition hover:text-stone-900"
                >
                  <Clapperboard className="h-3.5 w-3.5" />
                  <span>动画剧场</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('handbook')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 font-bold whitespace-nowrap text-stone-900 shadow-2xs transition"
                >
                  <BookText className="h-3.5 w-3.5" />
                  <span>参考手册</span>
                </button>
              </div>

              {/* Explored Labs Popover (Handbook) */}
              <div ref={labsPopoverRef} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setLabsPopoverOpen((v) => {
                      const next = !v;
                      if (next) setEpMenuOpen(false);
                      return next;
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/90 px-2.5 py-1 text-xs whitespace-nowrap text-blue-900 transition hover:bg-blue-100"
                  title={`点击查看 ${ALL_LABS.length} 组交互实验清单并直达`}
                >
                  <FlaskConical className="h-3 w-3 text-blue-700" />
                  <span className="hidden sm:inline">实验</span>
                  <span className="font-mono font-extrabold text-blue-700">
                    {exploredLabs.length}/{ALL_LABS.length}
                  </span>
                  <ChevronDown className="h-3 w-3 text-stone-500" />
                </button>

                {labsPopoverOpen && (
                  <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl z-50">
                    <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-4 py-2.5">
                      <span className="text-xs font-extrabold text-stone-900">
                        {ALL_LABS.length} 组核心交互实验（点击直达）
                      </span>
                      <span className="font-mono text-[11px] font-bold text-blue-700">
                        {exploredLabs.length}/{ALL_LABS.length}
                      </span>
                    </div>
                    <div className="max-h-96 divide-y divide-stone-100 overflow-y-auto p-1.5">
                      {ALL_LABS.map((lab) => {
                        const done = exploredLabs.includes(lab.id);
                        return (
                          <button
                            key={lab.id}
                            type="button"
                            onClick={() => {
                              setHasStartedTheater(true);
                              switchMode('theater');
                              navigate(lab.slug, { paused: true, labTabId: lab.labTabId });
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-blue-50/70"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                  {lab.epCode}
                                </span>
                                <span className="truncate font-bold text-stone-800">{lab.label}</span>
                              </div>
                            </div>
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs text-stone-600 md:inline-flex">
                <div className="h-1.5 w-10 overflow-hidden rounded-full bg-stone-200">
                  <div
                    style={{ width: `${completionPct}%` }}
                    className="h-full bg-stone-900 transition-all"
                  />
                </div>
                <span className="font-mono font-bold text-stone-900">
                  {readSlugs.length}/{CHAPTERS.length}
                </span>
              </div>
            </div>
          </div>
        </header>
      )}

      {viewMode === 'theater' ? (
        <TheaterEntryContext.Provider
          value={{
            showWelcomeCurtain: !hasStartedTheater,
            startTheater: () => setHasStartedTheater(true),
          }}
        >
          <TheaterChromeContext.Provider value={theaterChromeValue}>
            <GuidedTheater
              activeSlug={activeSlug}
              filmTimeSec={filmTimeSec}
              filmPaused={!hasStartedTheater || filmPaused}
              initialLabTabId={labTabId}
              onNavigate={navigate}
              onMarkChapterRead={markRead}
              onOpenHandbook={() => switchMode('handbook')}
              onCloseLabModal={handleCloseLabModal}
            />
          </TheaterChromeContext.Provider>
        </TheaterEntryContext.Provider>
      ) : (
        <div className="mx-auto flex max-w-[1400px] gap-6 px-4 py-6 sm:px-6 lg:gap-8 lg:py-8">
          {/* Left Sidebar Navigation */}
          <aside
            className={`${
              mobileOpen ? 'fixed inset-0 top-[53px] z-20 block overflow-y-auto bg-[#F6F4EF] p-4' : 'hidden'
            } w-full shrink-0 lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-6rem)] lg:w-64 lg:overflow-y-auto`}
          >
            <div className="space-y-5">
              {groups.map((grp) => (
                <div key={grp}>
                  <div className="mb-2 px-2 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                    {grp}
                  </div>
                  <nav className="space-y-1">
                    {CHAPTERS.filter((c) => c.group === grp).map((ch) => {
                      const active = ch.slug === current.slug;
                      const checked = readSlugs.includes(ch.slug);
                      return (
                        <button
                          key={ch.slug}
                          type="button"
                          onClick={() => navigate(ch.slug)}
                          className={`relative flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                            active
                              ? 'bg-blue-50/90 text-blue-950 ring-1 ring-blue-200/80'
                              : 'text-stone-700 hover:bg-white hover:ring-1 hover:ring-stone-200'
                          }`}
                        >
                          {active && (
                            <span className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r bg-blue-600" />
                          )}
                          <div className="mt-0.5 shrink-0">
                            {checked ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : ch.mode === '本地终端' ? (
                              <Terminal className="h-4 w-4 text-amber-600" />
                            ) : (
                              <Clock
                                className={`h-4 w-4 ${active ? 'text-blue-600' : 'text-stone-400'}`}
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1 text-[10px]">
                              <span
                                className={`font-mono font-bold ${
                                  active ? 'text-blue-700' : 'text-stone-400'
                                }`}
                              >
                                {ch.code} · {ch.day}
                              </span>
                              <span className="text-stone-400">{ch.duration}</span>
                            </div>
                            <div
                              className={`mt-0.5 text-xs leading-snug ${
                                active ? 'font-extrabold text-stone-900' : 'font-semibold'
                              }`}
                            >
                              {ch.title}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </nav>
                </div>
              ))}
            </div>
          </aside>

          {/* Main Reading Surface */}
          <main className="min-w-0 flex-1">
            <article className="overflow-hidden rounded-2xl bg-white ring-1 ring-stone-900/[0.07] shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
              <div className="bg-editorial-grid border-b border-stone-200/80 bg-stone-50/70 px-6 py-6 sm:px-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-stone-900 px-2 py-0.5 font-mono font-bold text-white">
                      {current.code}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-stone-700 ring-1 ring-stone-200">
                      {current.day} · {current.duration}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        current.mode === '本地终端'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-blue-50 text-blue-800 ring-1 ring-blue-200/70'
                      }`}
                    >
                      {current.mode}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => switchMode('theater')}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100"
                    >
                      <Clapperboard className="h-3.5 w-3.5 text-blue-600" />
                      回动画剧场
                    </button>
                    {hasLabWidget && (
                      <button
                        type="button"
                        onClick={jumpToFirstWidget}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        跳到交互实验
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleRead(current.slug)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold transition ${
                        isDone
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isDone ? '已完成打卡' : '标记已学完'}
                    </button>
                  </div>
                </div>
                <p className="mt-3 max-w-3xl text-xs leading-relaxed text-stone-600">
                  {current.tagline}
                </p>
              </div>

              <div className="p-6 sm:p-10">
                <div ref={articleRef} className="prose-editorial">
                  <MDXProvider components={MDX_COMPONENTS}>
                    <Suspense
                      fallback={
                        <div className="not-prose flex min-h-[240px] items-center justify-center rounded-xl border border-stone-200 bg-stone-50/60 text-xs font-medium text-stone-500">
                          正在加载本章讲义…
                        </div>
                      }
                    >
                      <ActiveComponent />
                    </Suspense>
                  </MDXProvider>
                </div>

                <ChapterQuiz
                  chapterCode={current.code}
                  chapterTitle={current.title}
                  chapterSlug={current.slug}
                  items={current.quiz}
                  onAllCorrect={() => markRead(current.slug)}
                  variant="inline"
                />

                <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-6">
                  {prevChapter ? (
                    <button
                      type="button"
                      onClick={() => navigate(prevChapter.slug)}
                      className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      上一章：{prevChapter.title}
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextChapter ? (
                    <button
                      type="button"
                      onClick={() => {
                        markRead(current.slug);
                        navigate(nextChapter.slug);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-stone-700"
                    >
                      下一章：{nextChapter.title}
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => markRead(current.slug)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      完成全部周末实战！
                    </button>
                  )}
                </div>
              </div>
            </article>
          </main>

          {/* Right Sticky On-This-Page TOC (xl+) */}
          <aside className="hidden w-52 shrink-0 xl:block">
            <div className="sticky top-20 rounded-xl bg-[#FAF9F6]/85 ring-1 ring-stone-900/[0.07] p-3.5 backdrop-blur-xs">
              <div className="mb-2 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                本章小节
              </div>
              <ul className="space-y-1.5 border-l border-stone-200 pl-3 text-xs">
                {tocHeadings.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => {
                        document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`block w-full text-left leading-snug transition ${
                        activeHeadingId === h.id
                          ? 'font-bold text-blue-600'
                          : 'text-stone-500 hover:text-stone-900'
                      }`}
                    >
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-stone-100 pt-2.5 text-[11px] text-stone-400">
                当前阅读进度：<span className="font-mono font-bold text-stone-700">{scrollPct}%</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      <SceneIndexModal
        open={sceneIndexOpen}
        onClose={() => setSceneIndexOpen(false)}
        activeSlug={activeSlug}
        onSelectTimestamp={(slug, t) => {
          setHasStartedTheater(true);
          switchMode('theater');
          navigate(slug, { timeSec: t });
        }}
        onSelectLab={(slug, nextLab) => {
          setHasStartedTheater(true);
          switchMode('theater');
          navigate(slug, { paused: true, labTabId: nextLab });
        }}
      />

      <CheatSheetModal open={cheatSheetOpen} onClose={() => setCheatSheetOpen(false)} />
    </div>
  );
}

export default App;
