import { lazy, Suspense } from 'react';

const Ep01InteractiveCanvas = lazy(() =>
  import('./explainer/Ep01InteractiveCanvas.tsx').then((m) => ({ default: m.Ep01InteractiveCanvas })),
);
const Ep02InteractiveCanvas = lazy(() =>
  import('./explainer/Ep02InteractiveCanvas.tsx').then((m) => ({ default: m.Ep02InteractiveCanvas })),
);
const Ep03InteractiveCanvas = lazy(() =>
  import('./explainer/Ep03InteractiveCanvas.tsx').then((m) => ({ default: m.Ep03InteractiveCanvas })),
);
const Ep04InteractiveCanvas = lazy(() =>
  import('./explainer/Ep04InteractiveCanvas.tsx').then((m) => ({ default: m.Ep04InteractiveCanvas })),
);
const Ep05InteractiveCanvas = lazy(() =>
  import('./explainer/Ep05InteractiveCanvas.tsx').then((m) => ({ default: m.Ep05InteractiveCanvas })),
);
const Ep06InteractiveCanvas = lazy(() =>
  import('./explainer/Ep06InteractiveCanvas.tsx').then((m) => ({ default: m.Ep06InteractiveCanvas })),
);
const Ep07InteractiveCanvas = lazy(() =>
  import('./explainer/Ep07InteractiveCanvas.tsx').then((m) => ({ default: m.Ep07InteractiveCanvas })),
);

function TheaterLoadingFallback() {
  return (
    <div className="flex flex-1 min-h-0 items-center justify-center bg-[#EAE6DF] p-6">
      <div className="flex flex-col items-center gap-3 rounded-[18px] bg-[#FAF9F6] ring-1 ring-stone-900/[0.08] px-8 py-6 text-center shadow-[0_12px_40px_-12px_rgba(28,25,23,0.12)]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800" />
        <p className="text-xs font-medium text-stone-600">正在加载本集剧场与实验组件…</p>
      </div>
    </div>
  );
}

interface GuidedTheaterProps {
  activeSlug: string;
  filmTimeSec?: number;
  filmPaused?: boolean;
  initialLabTabId?: string;
  onNavigate: (slug: string, options?: { timeSec?: number; paused?: boolean; labTabId?: string }) => void;
  onMarkChapterRead: (slug: string) => void;
  onOpenHandbook: () => void;
  onCloseLabModal?: () => void;
}

export function GuidedTheater({
  activeSlug,
  filmTimeSec = 0,
  filmPaused = false,
  initialLabTabId,
  onNavigate,
  onMarkChapterRead,
  onOpenHandbook,
  onCloseLabModal,
}: GuidedTheaterProps) {
  const commonProps = {
    initialTimeSec: filmTimeSec,
    initialPaused: filmPaused,
    initialLabTabId,
    onMarkChapterRead: () => onMarkChapterRead(activeSlug),
    onOpenHandbook,
    onCloseModal: onCloseLabModal,
  };

  let content;
  if (activeSlug === '01-landscape') {
    content = (
      <Ep01InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('02-principles')}
        onJumpChapter={(slug) => onNavigate(slug)}
      />
    );
  } else if (activeSlug === '02-principles') {
    content = (
      <Ep02InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('03-models-eval')}
      />
    );
  } else if (activeSlug === '03-models-eval') {
    content = (
      <Ep03InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('04-context-cache')}
      />
    );
  } else if (activeSlug === '04-context-cache') {
    content = (
      <Ep04InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('05-agent-harness')}
      />
    );
  } else if (activeSlug === '05-agent-harness') {
    content = (
      <Ep05InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('06-build-project')}
      />
    );
  } else if (activeSlug === '06-build-project') {
    content = (
      <Ep06InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('07-extensions')}
        onJumpChapter={(slug) => onNavigate(slug)}
      />
    );
  } else {
    content = (
      <Ep07InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('01-landscape')}
      />
    );
  }

  return <Suspense fallback={<TheaterLoadingFallback />}>{content}</Suspense>;
}
