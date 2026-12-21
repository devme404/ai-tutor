import type {
  CanvasAct,
  CanvasBeat,
  CanvasCaption,
} from '../../components/explainer/InteractiveCanvasShell.tsx';
import voiceoverManifest from './voiceoverManifest.generated.json' with { type: 'json' };

interface VoiceoverManifestEntry {
  audioSrc: string;
  audioDurationSec: number;
  durationSec: number;
  textHash: string;
}

interface VoiceoverManifest {
  episodes?: Record<string, Record<string, VoiceoverManifestEntry>>;
}

const manifestEpisodes = (voiceoverManifest as VoiceoverManifest).episodes;

export interface ScriptActSpec {
  id: string;
  label: string;
  badge: string;
  modalTabId?: string;
  jumpOffset?: number;
}

export interface ScriptBeatSpec {
  id: string;
  actId: string;
  label: string;
  tag: string;
  text: string;
  durationSec: number;
  audioSrc?: string;
}

export type CompiledBeat = ScriptBeatSpec & {
  audioDurationSec?: number;
  start: number;
  end: number;
};

export interface EpisodeScriptMeta {
  code: string;
  slug: string;
  title: string;
}

export interface CompiledEpisodeScript {
  code: string;
  slug: string;
  title: string;
  duration: number;
  acts: CanvasAct[];
  beats: CanvasBeat[];
  compiledBeats: CompiledBeat[];
  beatMap: Record<string, { start: number; end: number }>;
  actMap: Record<string, { start: number; end: number }>;
  getCaption: (t: number) => CanvasCaption;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function compileEpisodeScript(
  meta: EpisodeScriptMeta,
  actSpecs: ScriptActSpec[],
  beatSpecs: ScriptBeatSpec[],
): CompiledEpisodeScript {
  const compiledBeats: CompiledBeat[] = [];
  const beatMap: Record<string, { start: number; end: number }> = {};

  let cursor = 0;
  for (const spec of beatSpecs) {
    const entry = manifestEpisodes?.[meta.slug]?.[spec.id];
    const durationSec = entry ? entry.durationSec : spec.durationSec;
    const audioSrc = entry ? entry.audioSrc : spec.audioSrc;
    const audioDurationSec = entry ? entry.audioDurationSec : undefined;
    const start = round1(cursor);
    cursor += durationSec;
    const end = round1(cursor);
    const compiled: CompiledBeat = {
      ...spec,
      durationSec,
      ...(audioSrc ? { audioSrc } : {}),
      ...(audioDurationSec !== undefined ? { audioDurationSec } : {}),
      start,
      end,
    };
    compiledBeats.push(compiled);
    beatMap[spec.id] = { start, end };
  }

  const duration = round1(cursor);

  const acts: CanvasAct[] = [];
  const actMap: Record<string, { start: number; end: number }> = {};

  for (const actSpec of actSpecs) {
    const actBeats = compiledBeats.filter((b) => b.actId === actSpec.id);
    if (actBeats.length === 0) {
      throw new Error(
        `compileEpisodeScript(${meta.code} / ${meta.slug}): act "${actSpec.id}" (${actSpec.label}) has no beats.`,
      );
    }
    const first = actBeats[0];
    const last = actBeats[actBeats.length - 1];
    const start = first.start;
    const end = last.end;
    const jumpTime = round1(
      start + (actSpec.jumpOffset ?? (start === 0 ? 0.2 : 0.5)),
    );

    const act: CanvasAct = {
      id: actSpec.id,
      label: actSpec.label,
      badge: actSpec.badge,
      start,
      end,
      jumpTime,
      ...(actSpec.modalTabId !== undefined
        ? { modalTabId: actSpec.modalTabId }
        : {}),
    };

    acts.push(act);
    actMap[actSpec.id] = { start, end };
  }

  const beats: CanvasBeat[] = compiledBeats.map((b) => ({
    t: b.start,
    end: b.end,
    label: b.label,
    ...(b.audioSrc ? { audioSrc: b.audioSrc } : {}),
    ...(b.audioDurationSec !== undefined
      ? { audioDurationSec: b.audioDurationSec }
      : {}),
  }));

  const getCaption = (t: number): CanvasCaption => {
    if (compiledBeats.length === 0) {
      return null;
    }
    if (t <= 0) {
      const first = compiledBeats[0];
      return { tag: first.tag, main: first.text };
    }
    if (t >= duration) {
      const last = compiledBeats[compiledBeats.length - 1];
      return { tag: last.tag, main: last.text };
    }
    const active =
      compiledBeats.find((b) => t >= b.start && t < b.end) ??
      compiledBeats[compiledBeats.length - 1];
    return { tag: active.tag, main: active.text };
  };

  return {
    code: meta.code,
    slug: meta.slug,
    title: meta.title,
    duration,
    acts,
    beats,
    compiledBeats,
    beatMap,
    actMap,
    getCaption,
  };
}
