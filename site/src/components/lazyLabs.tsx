import { lazy, Suspense, type ComponentProps, type ComponentType, type LazyExoticComponent, type ReactElement } from 'react';
import type { TokenizerMoeCalc } from './TokenizerMoeCalc.tsx';
import type { BlindTestArena } from './BlindTestArena.tsx';
import type { ApiMetricsComparator } from './ApiMetricsComparator.tsx';
import type { TraceViewer } from './TraceViewer.tsx';
import type { VisionEvalBoard } from './VisionEvalBoard.tsx';
import type { VibeVsSpecRace } from './VibeVsSpecRace.tsx';
import type { CostSimulator } from './CostSimulator.tsx';
import type { StarterKitPanel } from './StarterKitPanel.tsx';
import type { LlmEvolutionTimeline } from './LlmEvolutionTimeline.tsx';
import type {
  EffortQuantStage,
  VerifiabilityStage,
  WeekendMapStage,
} from './stages/ExtraStages.tsx';

export function WidgetLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[180px] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-stone-200 bg-stone-50/70 px-6 py-8 text-center"
    >
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-stone-300 border-t-amber-600" />
      <p className="text-xs font-medium text-stone-500">正在加载互动实验组件…</p>
    </div>
  );
}

function withWidgetSuspense<P extends object>(
  LazyComp: LazyExoticComponent<ComponentType<P>>,
): (props: P) => ReactElement {
  return function SuspendedWidget(props: P) {
    return (
      <Suspense fallback={<WidgetLoadingFallback />}>
        <LazyComp {...props} />
      </Suspense>
    );
  };
}

function withZeroPropWidgetSuspense(
  LazyComp: LazyExoticComponent<ComponentType<Record<string, never>>>,
): () => ReactElement {
  return function SuspendedWidget() {
    return (
      <Suspense fallback={<WidgetLoadingFallback />}>
        <LazyComp />
      </Suspense>
    );
  };
}

const RawLazyTokenizerMoeCalc = lazy(() =>
  import('./TokenizerMoeCalc.tsx').then((m) => ({ default: m.TokenizerMoeCalc })),
);
const RawLazyBlindTestArena = lazy(() =>
  import('./BlindTestArena.tsx').then((m) => ({ default: m.BlindTestArena })),
);
const RawLazyApiMetricsComparator = lazy(() =>
  import('./ApiMetricsComparator.tsx').then((m) => ({ default: m.ApiMetricsComparator })),
);
const RawLazyTraceViewer = lazy(() =>
  import('./TraceViewer.tsx').then((m) => ({ default: m.TraceViewer })),
);
const RawLazyVisionEvalBoard = lazy(() =>
  import('./VisionEvalBoard.tsx').then((m) => ({ default: m.VisionEvalBoard })),
);
const RawLazyVibeVsSpecRace = lazy(() =>
  import('./VibeVsSpecRace.tsx').then((m) => ({ default: m.VibeVsSpecRace })),
);
const RawLazyCodeVisualEmbed = lazy(() =>
  import('./CodeVisualEmbed.tsx').then((m) => ({ default: m.CodeVisualEmbed })),
);
const RawLazyCostSimulator = lazy(() =>
  import('./CostSimulator.tsx').then((m) => ({ default: m.CostSimulator })),
);
const RawLazyEcosystemRadar = lazy(() =>
  import('./EcosystemRadar.tsx').then((m) => ({ default: m.EcosystemRadar })),
);
const RawLazyStarterKitPanel = lazy(() =>
  import('./StarterKitPanel.tsx').then((m) => ({ default: m.StarterKitPanel })),
);
const RawLazyLlmEvolutionTimeline = lazy(() =>
  import('./LlmEvolutionTimeline.tsx').then((m) => ({ default: m.LlmEvolutionTimeline })),
);
const RawLazyToolLadderInteractive = lazy(() =>
  import('./ToolLadderInteractive.tsx').then((m) => ({ default: m.ToolLadderInteractive })),
);
const RawLazyEffortQuantStage = lazy(() =>
  import('./stages/ExtraStages.tsx').then((m) => ({ default: m.EffortQuantStage })),
);
const RawLazyMissionProjectsStage = lazy(() =>
  import('./stages/ExtraStages.tsx').then((m) => ({ default: m.MissionProjectsStage })),
);
const RawLazySummaryAchievementStage = lazy(() =>
  import('./stages/ExtraStages.tsx').then((m) => ({ default: m.SummaryAchievementStage })),
);
const RawLazyVerifiabilityStage = lazy(() =>
  import('./stages/ExtraStages.tsx').then((m) => ({ default: m.VerifiabilityStage })),
);
const RawLazyWeekendMapStage = lazy(() =>
  import('./stages/ExtraStages.tsx').then((m) => ({ default: m.WeekendMapStage })),
);

export const LazyTokenizerMoeCalc = withWidgetSuspense<
  NonNullable<ComponentProps<typeof TokenizerMoeCalc>>
>(RawLazyTokenizerMoeCalc);
export const LazyBlindTestArena = withWidgetSuspense<
  NonNullable<ComponentProps<typeof BlindTestArena>>
>(RawLazyBlindTestArena);
export const LazyApiMetricsComparator = withWidgetSuspense<
  ComponentProps<typeof ApiMetricsComparator>
>(RawLazyApiMetricsComparator);
export const LazyTraceViewer = withWidgetSuspense<ComponentProps<typeof TraceViewer>>(
  RawLazyTraceViewer,
);
export const LazyVisionEvalBoard = withWidgetSuspense<
  NonNullable<ComponentProps<typeof VisionEvalBoard>>
>(RawLazyVisionEvalBoard);
export const LazyVibeVsSpecRace = withWidgetSuspense<
  NonNullable<ComponentProps<typeof VibeVsSpecRace>>
>(RawLazyVibeVsSpecRace);
export const LazyCodeVisualEmbed = withZeroPropWidgetSuspense(RawLazyCodeVisualEmbed);
export const LazyCostSimulator = withWidgetSuspense<
  NonNullable<ComponentProps<typeof CostSimulator>>
>(RawLazyCostSimulator);
export const LazyEcosystemRadar = withZeroPropWidgetSuspense(RawLazyEcosystemRadar);
export const LazyStarterKitPanel = withWidgetSuspense<
  NonNullable<ComponentProps<typeof StarterKitPanel>>
>(RawLazyStarterKitPanel);
export const LazyLlmEvolutionTimeline = withWidgetSuspense<
  NonNullable<ComponentProps<typeof LlmEvolutionTimeline>>
>(RawLazyLlmEvolutionTimeline);
export const LazyToolLadderInteractive = withZeroPropWidgetSuspense(RawLazyToolLadderInteractive);
export const LazyEffortQuantStage = withWidgetSuspense<
  NonNullable<ComponentProps<typeof EffortQuantStage>>
>(RawLazyEffortQuantStage);
export const LazyMissionProjectsStage = withZeroPropWidgetSuspense(RawLazyMissionProjectsStage);
export const LazySummaryAchievementStage = withZeroPropWidgetSuspense(
  RawLazySummaryAchievementStage,
);
export const LazyVerifiabilityStage = withWidgetSuspense<
  NonNullable<ComponentProps<typeof VerifiabilityStage>>
>(RawLazyVerifiabilityStage);
export const LazyWeekendMapStage = withWidgetSuspense<ComponentProps<typeof WeekendMapStage>>(
  RawLazyWeekendMapStage,
);
