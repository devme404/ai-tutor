import { Ep01InteractiveCanvas } from './explainer/Ep01InteractiveCanvas.tsx';
import { Ep02InteractiveCanvas } from './explainer/Ep02InteractiveCanvas.tsx';
import { Ep03InteractiveCanvas } from './explainer/Ep03InteractiveCanvas.tsx';
import { Ep04InteractiveCanvas } from './explainer/Ep04InteractiveCanvas.tsx';
import { Ep05InteractiveCanvas } from './explainer/Ep05InteractiveCanvas.tsx';
import { Ep06InteractiveCanvas } from './explainer/Ep06InteractiveCanvas.tsx';

interface GuidedTheaterProps {
  activeSlug: string;
  filmTimeSec?: number;
  filmPaused?: boolean;
  initialLabTabId?: string;
  onNavigate: (slug: string, options?: { timeSec?: number; paused?: boolean; labTabId?: string }) => void;
  onMarkChapterRead: (slug: string) => void;
  onOpenHandbook: () => void;
}

export function GuidedTheater({
  activeSlug,
  filmTimeSec = 0,
  filmPaused = false,
  initialLabTabId,
  onNavigate,
  onMarkChapterRead,
  onOpenHandbook,
}: GuidedTheaterProps) {
  const commonProps = {
    initialTimeSec: filmTimeSec,
    initialPaused: filmPaused,
    initialLabTabId,
    onMarkChapterRead: () => onMarkChapterRead(activeSlug),
    onOpenHandbook,
  };

  if (activeSlug === '00-setup') {
    return (
      <Ep01InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('02-context-cache')}
        onJumpChapter={(slug) => onNavigate(slug)}
      />
    );
  }
  if (activeSlug === '02-context-cache') {
    return (
      <Ep02InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('03-agent-harness')}
      />
    );
  }
  if (activeSlug === '03-agent-harness') {
    return (
      <Ep03InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('05-extensions')}
      />
    );
  }
  if (activeSlug === '05-extensions') {
    return (
      <Ep04InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('01-llm-basics')}
      />
    );
  }
  if (activeSlug === '01-llm-basics') {
    return (
      <Ep05InteractiveCanvas
        {...commonProps}
        onNextChapter={() => onNavigate('04-build-with-agent')}
      />
    );
  }
  return (
    <Ep06InteractiveCanvas
      {...commonProps}
      onJumpChapter={(slug) => onNavigate(slug)}
    />
  );
}
