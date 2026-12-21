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
import { isValidElement, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';

import { CheatSheetModal } from './components/CheatSheetModal.tsx';
import { CodeBlock } from './components/CodeBlock.tsx';
import { CodeVisualEmbed } from './components/CodeVisualEmbed.tsx';
import { shouldAutoOpenModal } from './components/CompareModal.tsx';
import { CostSimulator } from './components/CostSimulator.tsx';
import { EcosystemRadar } from './components/EcosystemRadar.tsx';
import { GuidedTheater } from './components/GuidedTheater.tsx';
import {
  markQuizDoneSlug,
  TheaterEntryContext,
} from './components/explainer/InteractiveCanvasShell.tsx';
import { LlmEvolutionTimeline } from './components/LlmEvolutionTimeline.tsx';
import { AttentionDilutionStage } from './components/AttentionDilutionStage.tsx';
import { SceneIndexModal } from './components/SceneIndexModal.tsx';
import { StarterKitPanel } from './components/StarterKitPanel.tsx';
import { ToolLadderInteractive } from './components/ToolLadderInteractive.tsx';
import { EPISODES, type EpisodeCatalogItem } from './data/courseCatalog.ts';
import snapshot from './data/ecosystem-snapshot.json';
import { ALL_LABS, useExploredLabs } from './lib/progress.ts';

function WidgetLoadingFallback() {
  return (
    <div className="not-prose my-4 flex items-center justify-center rounded-xl border border-stone-200 bg-stone-50/80 px-4 py-6 text-xs font-medium text-stone-500">
      正在加载交互实验组件…
    </div>
  );
}

function withWidgetSuspense<P extends object>(LazyComp: LazyExoticComponent<ComponentType<P>>) {
  return function SuspendedWidget(props: P) {
    return (
      <Suspense fallback={<WidgetLoadingFallback />}>
        <LazyComp {...props} />
      </Suspense>
    );
  };
}

const TokenizerMoeCalc = withWidgetSuspense(
  lazy(() => import('./components/TokenizerMoeCalc.tsx').then((m) => ({ default: m.TokenizerMoeCalc }))),
);
const BlindTestArena = withWidgetSuspense(
  lazy(() => import('./components/BlindTestArena.tsx').then((m) => ({ default: m.BlindTestArena }))),
);
const ApiMetricsComparator = withWidgetSuspense(
  lazy(() => import('./components/ApiMetricsComparator.tsx').then((m) => ({ default: m.ApiMetricsComparator }))),
);
const TraceViewer = withWidgetSuspense(
  lazy(() => import('./components/TraceViewer.tsx').then((m) => ({ default: m.TraceViewer }))),
);
const VisionEvalBoard = withWidgetSuspense(
  lazy(() => import('./components/VisionEvalBoard.tsx').then((m) => ({ default: m.VisionEvalBoard }))),
);
const VibeVsSpecRace = withWidgetSuspense(
  lazy(() => import('./components/VibeVsSpecRace.tsx').then((m) => ({ default: m.VibeVsSpecRace }))),
);
const EffortQuantStage = withWidgetSuspense(
  lazy(() => import('./components/stages/ExtraStages.tsx').then((m) => ({ default: m.EffortQuantStage }))),
);
const MissionProjectsStage = withWidgetSuspense(
  lazy(() => import('./components/stages/ExtraStages.tsx').then((m) => ({ default: m.MissionProjectsStage }))),
);
const SummaryAchievementStage = withWidgetSuspense(
  lazy(() => import('./components/stages/ExtraStages.tsx').then((m) => ({ default: m.SummaryAchievementStage }))),
);
const VerifiabilityStage = withWidgetSuspense(
  lazy(() => import('./components/stages/ExtraStages.tsx').then((m) => ({ default: m.VerifiabilityStage }))),
);
const WeekendMapStage = withWidgetSuspense(
  lazy(() => import('./components/stages/ExtraStages.tsx').then((m) => ({ default: m.WeekendMapStage }))),
);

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
  const [handbookQuizAnswers, setHandbookQuizAnswers] = useState<Record<string, number>>({});
  const [handbookQuizPassed, setHandbookQuizPassed] = useState<Record<string, boolean>>({});
  const articleRef = useRef<HTMLDivElement>(null);
  const labsPopoverRef = useRef<HTMLDivElement>(null);
  const exploredLabs = useExploredLabs();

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
        e.preventDefault();
        setSceneIndexOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!labsPopoverOpen) return;
    const onClickOutside = (ev: MouseEvent) => {
      if (labsPopoverRef.current && !labsPopoverRef.current.contains(ev.target as Node)) {
        setLabsPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    return () => window.removeEventListener('mousedown', onClickOutside);
  }, [labsPopoverOpen]);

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

    const h2List = Array.from(root.querySelectorAll('h2'));
    const headings: TocHeading[] = h2List.map((el, i) => {
      const id = el.id || `sec-${activeSlug}-${i}`;
      el.id = id;
      return { id, text: el.textContent?.trim() || `小节 ${i + 1}` };
    });
    setTocHeadings(headings);
    setActiveHeadingId(headings[0]?.id ?? '');
    setHasLabWidget(Boolean(root.querySelector('.not-prose')));

    const onScroll = () => {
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

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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
    if (!nextLab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const switchMode = (nextMode: 'theater' | 'handbook') => {
    setViewMode(nextMode);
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
    <div className={`min-h-screen bg-[#f8f7f4] text-stone-900 ${largeText ? 'reading-large' : ''}`}>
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
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 xl:flex-nowrap">
          <div className="flex shrink-0 items-center gap-2">
            {viewMode === 'handbook' && (
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100 lg:hidden"
                aria-label="切换目录"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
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

          {/* Compact Episode Pill Switcher in Theater Mode */}
          {viewMode === 'theater' && (
            <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-1 xl:order-none xl:w-auto xl:pb-0">
              {CHAPTERS.map((ch) => {
                const active = ch.slug === activeSlug;
                const checked = readSlugs.includes(ch.slug);
                return (
                  <button
                    key={ch.slug}
                    type="button"
                    onClick={() => navigate(ch.slug)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition ${
                      active
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-900'
                    }`}
                  >
                    {checked && (
                      <CheckCircle2
                        className={`h-3 w-3 ${active ? 'text-emerald-400' : 'text-emerald-600'}`}
                      />
                    )}
                    <span className="font-mono text-[10px] opacity-80">{ch.code}</span>
                    <span className="hidden sm:inline">{ch.day}</span>
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            {viewMode === 'handbook' && (
              <>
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
              </>
            )}

            {/* Dual Mode Switcher */}
            <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => switchMode('theater')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold whitespace-nowrap transition ${
                  viewMode === 'theater'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Clapperboard className="h-3.5 w-3.5" />
                <span>动画剧场</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('handbook')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold whitespace-nowrap transition ${
                  viewMode === 'handbook'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <BookText className="h-3.5 w-3.5" />
                <span>参考手册</span>
              </button>
            </div>

            {/* Consolidated Toolbox Popover (Theater) / Explored Labs Popover (Handbook) */}
            <div ref={labsPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => setLabsPopoverOpen((v) => !v)}
                className={
                  viewMode === 'theater'
                    ? 'inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold whitespace-nowrap text-stone-800 shadow-2xs transition hover:bg-stone-50'
                    : 'inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/90 px-2.5 py-1 text-xs whitespace-nowrap text-blue-900 transition hover:bg-blue-100'
                }
                title={
                  viewMode === 'theater'
                    ? '打开工具箱：课程索引、速查卡与 8 组交互实验'
                    : '点击查看 8 组交互实验清单并直达'
                }
              >
                {viewMode === 'theater' ? (
                  <Wrench className="h-3 w-3 text-stone-600" />
                ) : (
                  <FlaskConical className="h-3 w-3 text-blue-700" />
                )}
                <span className="hidden sm:inline">
                  {viewMode === 'theater' ? '工具箱' : '实验'}
                </span>
                <span
                  className={`font-mono font-extrabold ${
                    viewMode === 'theater' ? 'text-blue-700' : 'text-blue-700'
                  }`}
                >
                  {exploredLabs.length}/{ALL_LABS.length}
                </span>
                <ChevronDown className="h-3 w-3 text-stone-500" />
              </button>

              {labsPopoverOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl z-50">
                  {viewMode === 'theater' && (
                    <div className="grid grid-cols-2 gap-1.5 border-b border-stone-200 bg-stone-50/70 p-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLabsPopoverOpen(false);
                          setSceneIndexOpen(true);
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-bold text-stone-800 transition hover:bg-stone-100"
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
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-bold text-stone-800 transition hover:bg-stone-100"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>一页工程速查卡</span>
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-4 py-2.5">
                    <span className="text-xs font-extrabold text-slate-900">
                      8 组核心交互实验（点击直达）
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
                              <span className="truncate font-bold text-slate-800">{lab.label}</span>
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

            {viewMode === 'handbook' && (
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
            )}
          </div>
        </div>
      </header>

      {viewMode === 'theater' ? (
        <TheaterEntryContext.Provider
          value={{
            showWelcomeCurtain: !hasStartedTheater,
            startTheater: () => setHasStartedTheater(true),
          }}
        >
          <GuidedTheater
            activeSlug={activeSlug}
            filmTimeSec={filmTimeSec}
            filmPaused={!hasStartedTheater || filmPaused}
            initialLabTabId={labTabId}
            onNavigate={navigate}
            onMarkChapterRead={markRead}
            onOpenHandbook={() => switchMode('handbook')}
          />
        </TheaterEntryContext.Provider>
      ) : (
        <div className="mx-auto flex max-w-[1400px] gap-6 px-4 py-6 sm:px-6 lg:gap-8 lg:py-8">
          {/* Left Sidebar Navigation */}
          <aside
            className={`${
              mobileOpen ? 'fixed inset-0 top-[53px] z-20 block overflow-y-auto bg-[#f8f7f4] p-4' : 'hidden'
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
            <article className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs">
              <div className="bg-editorial-grid border-b border-stone-200/80 bg-stone-50/70 px-6 py-6 sm:px-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-stone-900 px-2 py-0.5 font-mono font-bold text-white">
                      {current.code}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-stone-700 ring-1 ring-stone-200">
                      {current.day} · 约 {current.duration}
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

                {/* Inline Handbook Quiz (synced with Theater via markQuizDoneSlug) */}
                {current.quiz.length > 0 && (
                  <section className="not-prose mt-10 rounded-2xl border border-stone-200 bg-stone-50/75 p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-stone-900">
                          {current.code} · 本章自测（{current.quiz.length} 题）
                        </h3>
                        <p className="mt-0.5 text-xs text-stone-500">
                          全部答对后自动同步至剧场进度并打卡本章已完成。
                        </p>
                      </div>
                      {handbookQuizPassed[current.slug] && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          已通过本章自测
                        </span>
                      )}
                    </div>

                    <div className="space-y-4">
                      {current.quiz.map((q, qIdx) => {
                        const selected = handbookQuizAnswers[q.id];
                        const answered = selected !== undefined;
                        const isCorrect = selected === q.correctIdx;
                        return (
                          <div
                            key={q.id}
                            className="rounded-xl border border-stone-200 bg-white p-4 space-y-2.5"
                          >
                            <div className="text-xs sm:text-sm font-bold text-stone-900">
                              {qIdx + 1}. {q.question}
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
                                    onClick={() => {
                                      const next = { ...handbookQuizAnswers, [q.id]: optIdx };
                                      setHandbookQuizAnswers(next);
                                      const allAnswered = current.quiz.every(
                                        (item) => next[item.id] !== undefined,
                                      );
                                      const allRight =
                                        allAnswered &&
                                        current.quiz.every(
                                          (item) => next[item.id] === item.correctIdx,
                                        );
                                      if (allRight) {
                                        markQuizDoneSlug(current.slug);
                                        setHandbookQuizPassed((prev) => ({
                                          ...prev,
                                          [current.slug]: true,
                                        }));
                                        markRead(current.slug);
                                      }
                                    }}
                                    className={`rounded-lg border px-3 py-2 text-left text-xs transition cursor-pointer ${
                                      showRight
                                        ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-950'
                                        : showWrong
                                          ? 'border-rose-400 bg-rose-50 text-rose-950'
                                          : picked
                                            ? 'border-stone-900 bg-stone-900 text-white'
                                            : 'border-stone-200 bg-stone-50/70 text-stone-800 hover:bg-stone-100'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <div
                                className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                                  isCorrect
                                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                                    : 'border-amber-200 bg-amber-50 text-amber-950'
                                }`}
                              >
                                <strong className="mr-1">
                                  {isCorrect ? '回答正确：' : '解析：'}
                                </strong>
                                {q.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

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
            <div className="sticky top-20 rounded-xl border border-stone-200/80 bg-white/80 p-3.5 backdrop-blur-xs">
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
