import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { assetUrl } from '../../lib/assets.ts';
import type { CanvasBeat } from './InteractiveCanvasShell.tsx';
import type { PlaybackSpeed } from './theaterPrefs.ts';

export function findBeatAtTime(list: CanvasBeat[], t: number, duration: number): CanvasBeat | null {
  if (list.length === 0 || t >= duration) return null;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const bEnd = b.end ?? list[i + 1]?.t ?? duration;
    if (t >= b.t && t < bEnd) return b;
  }
  return null;
}

interface UseTheaterAudioParams {
  chapterSlug: string;
  beatList: CanvasBeat[];
  currentTime: number;
  timeRef: RefObject<number>;
  duration: number;
  currentBeatIdx: number;
  shouldPlayAudio: boolean;
  speed: PlaybackSpeed;
  seekSeq: number;
}

export interface UseTheaterAudioResult {
  audioRef: RefObject<HTMLAudioElement | null>;
  audioBlocked: boolean;
  unlockAudio: () => void;
  pauseAudio: () => void;
}

export function useTheaterAudio({
  chapterSlug,
  beatList,
  currentTime,
  timeRef,
  duration,
  currentBeatIdx,
  shouldPlayAudio,
  speed,
  seekSeq,
}: UseTheaterAudioParams): UseTheaterAudioResult {
  const [audioBlocked, setAudioBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);

  const activeAudioBeat = useMemo(
    () => findBeatAtTime(beatList, currentTime, duration),
    [beatList, currentTime, duration],
  );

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

  // Reset audio elements cleanly when switching chapters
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

  // Synchronize current beat audio playback, same-beat seeks & speed
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;

    if (!shouldPlayAudio || !activeAudioBeat?.audioSrc) {
      if (!audio.paused) audio.pause();
      return;
    }

    const offset = Math.max(0, timeRef.current - activeAudioBeat.t);
    const withinAudio = offset < (activeAudioBeat.audioDurationSec ?? Infinity) - 0.05;
    if (!withinAudio) {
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
    } else {
      if (Math.abs(audio.currentTime - offset) > 0.35 || audio.ended) {
        try {
          audio.currentTime = offset;
        } catch {
          // ignore if metadata is not yet ready
        }
      }
      if (audio.paused || audio.ended) {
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
    seekSeq,
    timeRef,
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

  const unlockAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio
      .play()
      .then(() => setAudioBlocked(false))
      .catch(() => {});
  }, []);

  const pauseAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
  }, []);

  return {
    audioRef,
    audioBlocked,
    unlockAudio,
    pauseAudio,
  };
}
