import { useState, type PointerEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { InlineCodeText } from '../InlineCodeText.tsx';
import type { CanvasAct, CanvasBeat, CanvasCaption } from './InteractiveCanvasShell.tsx';
import { formatTimecode } from './motion.ts';
import type { PlaybackSpeed } from './theaterPrefs.ts';

interface TheaterTransportBarProps {
  acts: CanvasAct[];
  activeAct: CanvasAct | undefined;
  beatList: CanvasBeat[];
  currentBeatIdx: number;
  currentTime: number;
  duration: number;
  playing: boolean;
  speed: PlaybackSpeed;
  muted: boolean;
  pausePerBeat: boolean;
  caption: CanvasCaption;
  focusMode: boolean;
  onTogglePlay: () => void;
  onStepBeat: (dir: -1 | 1) => void;
  onJumpAct: (act: CanvasAct) => void;
  onSeek: (sec: number) => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onToggleMute: () => void;
  onTogglePausePerBeat: () => void;
  onToggleFocusMode: () => void;
}

function nextCycleSpeed(current: PlaybackSpeed): PlaybackSpeed {
  if (current === 1) return 1.5;
  if (current === 1.5) return 0.75;
  return 1;
}

export function TheaterTransportBar({
  acts,
  activeAct,
  beatList,
  currentBeatIdx,
  currentTime,
  duration,
  playing,
  speed,
  muted,
  pausePerBeat,
  caption,
  focusMode,
  onTogglePlay,
  onStepBeat,
  onJumpAct,
  onSeek,
  onChangeSpeed,
  onToggleMute,
  onTogglePausePerBeat,
  onToggleFocusMode,
}: TheaterTransportBarProps) {
  const progressPct =
    duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;

  const captionTag = caption && typeof caption !== 'string' ? caption.tag : undefined;
  const captionMain =
    caption === null ? '' : typeof caption === 'string' ? caption : caption.main;
  const cueKey = caption && typeof caption !== 'string' ? caption.cueKey : undefined;
  const cueIndex = caption && typeof caption !== 'string' ? caption.cueIndex : undefined;
  const cueCount = caption && typeof caption !== 'string' ? caption.cueCount : undefined;

  const [hoverPos, setHoverPos] = useState<{
    pct: number;
    sec: number;
    label: string;
  } | null>(null);

  const handleTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const sec = ratio * duration;
    const hoveredAct = acts.find((a) => sec >= a.start && sec < a.end) ?? acts[acts.length - 1];
    setHoverPos({
      pct: ratio * 100,
      sec,
      label: hoveredAct ? `${hoveredAct.badge} · ${hoveredAct.label}` : '',
    });
  };

  return (
    <div className="z-20 flex h-[108px] shrink-0 flex-col justify-between border-t border-stone-900/[0.08] bg-[#F4F1EA]/95 backdrop-blur-md sm:h-[104px]">
      {/* Slot 1: Fixed-Height Frameless Subtitle Band */}
      <div className="flex h-[50px] shrink-0 items-center justify-center px-4 sm:h-[48px] sm:px-8">
        {caption !== null && (
          <div className="flex max-w-5xl items-center justify-center gap-2.5">
            {captionTag && (
              <span className="shrink-0 rounded bg-amber-900/[0.08] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-wide text-amber-900">
                {captionTag}
              </span>
            )}
            <span
              key={cueKey ?? captionMain}
              className="anim-caption-in theater-caption-text min-w-0 select-text text-[13px] font-medium leading-[1.42] text-stone-800 sm:text-[13.5px]"
            >
              <InlineCodeText text={captionMain} />
            </span>
            {cueCount !== undefined && cueCount > 1 && (
              <span
                aria-hidden="true"
                className="flex shrink-0 items-center gap-1"
              >
                {Array.from({ length: cueCount }).map((_, idx) => (
                  <span
                    key={idx}
                    className={
                      idx === (cueIndex ?? 0)
                        ? 'h-1 w-3 rounded-full bg-stone-700 transition-all duration-200'
                        : 'h-1 w-1 rounded-full bg-stone-400/50'
                    }
                  />
                ))}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Slot 2: Precision Cinema Scrubber Track */}
      <div
        className="group relative mx-3 flex h-[14px] shrink-0 select-none items-center sm:mx-5"
        onPointerMove={handleTrackPointerMove}
        onPointerLeave={() => setHoverPos(null)}
      >
        {hoverPos && (
          <div
            style={{ left: `${Math.max(8, Math.min(92, hoverPos.pct))}%` }}
            className="pointer-events-none absolute -top-7 -translate-x-1/2 whitespace-nowrap rounded-md bg-stone-900 px-2 py-0.5 font-mono text-[10.5px] text-stone-50 shadow-sm"
          >
            {formatTimecode(hoverPos.sec)}
            {hoverPos.label ? ` · ${hoverPos.label}` : ''}
          </div>
        )}

        {/* Visual track & progress fill */}
        <div className="pointer-events-none absolute inset-x-0 h-[3px] overflow-hidden rounded-full bg-stone-900/[0.12] transition-all duration-150 group-hover:h-[5px]">
          <div
            className="h-full bg-stone-900"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Act boundary hairline notches */}
        {duration > 0 && (
          <div className="pointer-events-none absolute inset-x-0 h-[5px]">
            {acts.map((act) => {
              if (act.start <= 0) return null;
              const leftPct = Math.max(0, Math.min(100, (act.start / duration) * 100));
              return (
                <span
                  key={act.id}
                  style={{ left: `${leftPct}%` }}
                  className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-[#F4F1EA]"
                />
              );
            })}
          </div>
        )}

        {/* Accessible range scrubber */}
        <input
          type="range"
          min={0}
          max={duration}
          step={0.05}
          value={currentTime}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="课程进度条"
          className="relative z-10 h-full w-full cursor-pointer appearance-none bg-transparent focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:-mt-[3px] [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[1.5px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-stone-900 [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-all [&::-webkit-slider-thumb]:duration-150 group-hover:[&::-webkit-slider-thumb]:-mt-[5px] group-hover:[&::-webkit-slider-thumb]:h-3.5 group-hover:[&::-webkit-slider-thumb]:w-3.5 [&::-moz-range-track]:h-1 [&::-moz-range-track]:bg-transparent [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[1.5px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-stone-900 [&::-moz-range-thumb]:shadow-sm [&::-moz-range-thumb]:transition-all [&::-moz-range-thumb]:duration-150 group-hover:[&::-moz-range-thumb]:h-3.5 group-hover:[&::-moz-range-thumb]:w-3.5"
        />
      </div>

      {/* Slot 3: Low-Noise Ghost Control Row */}
      <div className="flex h-[40px] shrink-0 select-none items-center justify-between gap-2 px-3 pb-1 sm:px-5">
        {/* Left group */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? '暂停播放' : '继续播放'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-900 text-white transition-colors hover:bg-stone-700"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
          </button>

          {beatList.length > 0 && (
            <div className="inline-flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onStepBeat(-1)}
                disabled={currentBeatIdx <= 0 && currentTime < 0.6}
                title="回到上一步讲解"
                aria-label="上一步讲解"
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900 disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-0.5 font-mono text-[11px] text-stone-500 tabular-nums">
                {currentBeatIdx + 1}/{beatList.length}
              </span>
              <button
                type="button"
                onClick={() => onStepBeat(1)}
                disabled={currentBeatIdx >= beatList.length - 1}
                title="前进到下一步讲解"
                aria-label="下一步讲解"
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900 disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <span className="ml-1 shrink-0 font-mono text-[11px] text-stone-500 tabular-nums">
            {formatTimecode(currentTime)} / {formatTimecode(duration)}
          </span>
        </div>

        {/* Center group: quiet borderless Act tabs */}
        <div className="hidden min-w-0 items-center gap-0.5 overflow-x-auto px-2 md:flex">
          {acts.map((act) => {
            const isActive = activeAct?.id === act.id;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onJumpAct(act)}
                title={`${act.badge} · ${act.label}`}
                className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] transition-colors ${
                  isActive
                    ? 'bg-stone-900/[0.08] font-semibold text-stone-900'
                    : 'text-stone-500 hover:bg-stone-900/[0.04] hover:text-stone-800'
                }`}
              >
                {act.label}
              </button>
            );
          })}
        </div>

        {/* Right group */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeSpeed(nextCycleSpeed(speed))}
            title={`切换播放速度（当前 ${speed}x）`}
            className="rounded-md px-2 py-1 font-mono text-[11.5px] font-semibold text-stone-600 tabular-nums transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900"
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title="静音/开启配音 (M)"
            aria-label={muted ? '开启配音' : '静音配音'}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-stone-900/[0.06] ${
              muted ? 'text-stone-400 hover:text-stone-700' : 'text-amber-700 hover:text-amber-800'
            }`}
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
            )}
          </button>

          {beatList.length > 0 && (
            <button
              type="button"
              onClick={onTogglePausePerBeat}
              title="开启后每播完一拍会自动停顿，方便无声阅读（按空格或 → 继续）"
              className={`hidden whitespace-nowrap rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors sm:inline-flex ${
                pausePerBeat
                  ? 'bg-amber-900/[0.1] text-amber-900'
                  : 'text-stone-500 hover:bg-stone-900/[0.06] hover:text-stone-900'
              }`}
            >
              {pausePerBeat ? '逐拍' : '连续'}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFocusMode}
            title="专注全屏 (F)"
            aria-label={focusMode ? '退出专注模式' : '专注全屏'}
            className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-900/[0.06] hover:text-stone-900"
          >
            {focusMode ? (
              <Minimize2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
