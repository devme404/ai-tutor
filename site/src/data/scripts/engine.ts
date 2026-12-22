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

export interface CaptionCue {
  text: string;
  start: number;
  end: number;
}

export type CompiledBeat = ScriptBeatSpec & {
  audioDurationSec?: number;
  start: number;
  end: number;
  cues: CaptionCue[];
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
const round2 = (n: number): number => Math.round(n * 100) / 100;

interface TextSpan {
  start: number;
  end: number;
}

const CUE_HARD_MAX = 46;
const CUE_FALLBACK_MAX = 56;
const CUE_ORPHAN_MIN = 14;
const CUE_MERGE_MAX = 48;

function trimSpan(src: string, start: number, end: number): TextSpan | null {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  return s < e ? { start: s, end: e } : null;
}

function hasEvenUnescapedCount(src: string, start: number, end: number, ch: string): boolean {
  let count = 0;
  for (let i = start; i < end; i++) {
    if (src[i] === ch && src[i - 1] !== '\\') count++;
  }
  return count % 2 === 0;
}

function computeDepthFlags(src: string, start: number, end: number): Uint8Array {
  const len = end - start;
  const inside = new Uint8Array(len);
  const trackStraightQuote = hasEvenUnescapedCount(src, start, end, '"');
  const trackBacktick = hasEvenUnescapedCount(src, start, end, '`');

  let parenCN = 0;
  let parenEN = 0;
  let corner = 0;
  let quoteCN = 0;
  let quoteEN = false;
  let inBacktick = false;

  for (let i = 0; i < len; i++) {
    const ch = src[start + i];
    const prev = start + i > 0 ? src[start + i - 1] : '';
    const isOpening =
      ch === '（' ||
      ch === '(' ||
      ch === '「' ||
      ch === '“' ||
      (trackStraightQuote && ch === '"' && prev !== '\\' && !quoteEN) ||
      (trackBacktick && ch === '`' && !inBacktick);

    const isInsideBefore =
      parenCN > 0 || parenEN > 0 || corner > 0 || quoteCN > 0 || quoteEN || inBacktick;

    if (ch === '（') parenCN++;
    else if (ch === '）') parenCN = Math.max(0, parenCN - 1);
    else if (ch === '(') parenEN++;
    else if (ch === ')') parenEN = Math.max(0, parenEN - 1);
    else if (ch === '「') corner++;
    else if (ch === '」') corner = Math.max(0, corner - 1);
    else if (ch === '“') quoteCN++;
    else if (ch === '”') quoteCN = Math.max(0, quoteCN - 1);
    else if (trackStraightQuote && ch === '"' && prev !== '\\') quoteEN = !quoteEN;
    else if (trackBacktick && ch === '`') inBacktick = !inBacktick;

    const isInsideAfter =
      parenCN > 0 || parenEN > 0 || corner > 0 || quoteCN > 0 || quoteEN || inBacktick;

    inside[i] = isInsideBefore || (isInsideAfter && !isOpening) || isOpening ? 1 : 0;
  }
  return inside;
}

function splitAtStrongPunct(src: string, start: number, end: number): TextSpan[] {
  const len = end - start;
  if (len === 0) return [];
  const inside = computeDepthFlags(src, start, end);
  const out: TextSpan[] = [];
  let segStart = start;

  for (let i = 0; i < len; i++) {
    const absIdx = start + i;
    const ch = src[absIdx];
    if (
      inside[i] === 0 &&
      (ch === '。' || ch === '！' || ch === '？' || ch === '；')
    ) {
      let cut = absIdx + 1;
      while (
        cut < end &&
        inside[cut - start] === 0 &&
        (src[cut] === '。' || src[cut] === '！' || src[cut] === '？' || src[cut] === '；')
      ) {
        cut++;
        i++;
      }
      const sp = trimSpan(src, segStart, cut);
      if (sp) out.push(sp);
      segStart = cut;
    }
  }

  const tail = trimSpan(src, segStart, end);
  if (tail) out.push(tail);
  return out;
}

function pickBestDelimiterSplit(
  src: string,
  start: number,
  end: number,
  delimiters: Array<'——' | '：' | '；' | '，' | ',' | '、' | '）' | ')' | 'ws'>,
  inside: Uint8Array | null,
  minSideLen = 1,
): number | null {
  const mid = (start + end) / 2;
  const len = end - start;

  for (const delim of delimiters) {
    let bestPos: number | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < len; i++) {
      const absIdx = start + i;
      const isClosingParen = delim === '）' || delim === ')';
      if (inside && !isClosingParen && inside[i] !== 0) continue;

      let cut = -1;
      if (delim === '——') {
        if (src[absIdx] === '—' && absIdx + 1 < end && src[absIdx + 1] === '—') {
          if (inside && i + 1 < len && inside[i + 1] !== 0) continue;
          cut = absIdx + 2;
        }
      } else if (delim === 'ws') {
        if (/\s/.test(src[absIdx])) {
          let runEnd = absIdx + 1;
          while (runEnd < end && /\s/.test(src[runEnd])) runEnd++;
          cut = runEnd;
          i = runEnd - start - 1;
        }
      } else if (isClosingParen) {
        if (
          src[absIdx] === delim &&
          (!inside || (i + 1 < len && inside[i + 1] === 0))
        ) {
          cut = absIdx + 1;
        }
      } else if (src[absIdx] === delim) {
        cut = absIdx + 1;
      }

      if (cut <= start || cut >= end) continue;
      const left = trimSpan(src, start, cut);
      const right = trimSpan(src, cut, end);
      if (!left || !right) continue;
      const leftLen = left.end - left.start;
      const rightLen = right.end - right.start;
      if (leftLen >= len || rightLen >= len) continue;
      if (delim === 'ws' && (leftLen < minSideLen || rightLen < minSideLen)) {
        continue;
      }

      const dist = Math.abs(cut - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestPos = cut;
      }
    }

    if (bestPos !== null) return bestPos;
  }

  return null;
}

function recursivelySplitSpan(src: string, span: TextSpan): TextSpan[] {
  const len = span.end - span.start;
  if (len <= CUE_HARD_MAX) return [span];

  const inside = computeDepthFlags(src, span.start, span.end);
  let cut = pickBestDelimiterSplit(
    src,
    span.start,
    span.end,
    ['——', '：', '，', '、', 'ws'],
    inside,
    CUE_ORPHAN_MIN,
  );

  if (cut === null && len > CUE_FALLBACK_MAX) {
    cut = pickBestDelimiterSplit(
      src,
      span.start,
      span.end,
      ['）', ')', 'ws'],
      inside,
      6,
    );
  }

  if (cut === null && len > CUE_FALLBACK_MAX) {
    cut = pickBestDelimiterSplit(
      src,
      span.start,
      span.end,
      ['——', '：', '；', '，', ',', '、', 'ws'],
      null,
      1,
    );
  }

  if (cut === null) return [span];

  const left = trimSpan(src, span.start, cut);
  const right = trimSpan(src, cut, span.end);
  if (!left || !right) return [span];

  return [...recursivelySplitSpan(src, left), ...recursivelySplitSpan(src, right)];
}

function mergeTinyOrphans(spans: TextSpan[]): TextSpan[] {
  const list = [...spans];
  while (list.length > 1) {
    let merged = false;
    for (let i = 0; i < list.length; i++) {
      const len = list[i].end - list[i].start;
      if (len >= CUE_ORPHAN_MIN) continue;

      const canLeft = i > 0 && list[i].end - list[i - 1].start <= CUE_MERGE_MAX;
      const canRight = i < list.length - 1 && list[i + 1].end - list[i].start <= CUE_MERGE_MAX;
      if (!canLeft && !canRight) continue;

      let mergeWithLeft: boolean;
      if (canLeft && canRight) {
        const leftLen = list[i - 1].end - list[i - 1].start;
        const rightLen = list[i + 1].end - list[i + 1].start;
        mergeWithLeft = leftLen <= rightLen;
      } else {
        mergeWithLeft = canLeft;
      }

      if (mergeWithLeft) {
        list.splice(i - 1, 2, { start: list[i - 1].start, end: list[i].end });
      } else {
        list.splice(i, 2, { start: list[i].start, end: list[i + 1].end });
      }
      merged = true;
      break;
    }
    if (!merged) break;
  }
  return list;
}

function computeCueWeight(text: string): number {
  let weight = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '—' && text[i + 1] === '—') {
      weight += 1.8;
      i++;
    } else if (ch === '。' || ch === '？' || ch === '！' || ch === '；') {
      weight += 1.8;
    } else if (ch === '，' || ch === '、' || ch === '：') {
      weight += 1.2;
    } else if (/[\u4e00-\u9fff]/.test(ch)) {
      weight += 1.0;
    } else if (!/\s/.test(ch)) {
      weight += 0.5;
    }
  }
  return weight > 0 ? weight : 1;
}

export function splitCaptionIntoCues(
  text: string,
  beatStart: number,
  spokenEnd: number,
  beatEnd: number,
): CaptionCue[] {
  const src = text.trim();
  if (!src) {
    return [{ text: '', start: beatStart, end: beatEnd }];
  }

  const sentenceSpans = splitAtStrongPunct(src, 0, src.length);
  const splitSpans = sentenceSpans.flatMap((sp) => recursivelySplitSpan(src, sp));
  const mergedSpans = mergeTinyOrphans(splitSpans);
  const chunks = mergedSpans.map((sp) => src.slice(sp.start, sp.end));

  if (chunks.length <= 1) {
    return [{ text: chunks[0] ?? src, start: beatStart, end: beatEnd }];
  }

  const allocEnd =
    beatEnd <= beatStart + 0.5
      ? beatEnd
      : Math.min(beatEnd, Math.max(beatStart + 0.5, spokenEnd));
  const spanDur = Math.max(0, allocEnd - beatStart);
  const weights = chunks.map(computeCueWeight);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  const cues: CaptionCue[] = [];
  let accWeight = 0;
  let prevEnd = beatStart;

  for (let i = 0; i < chunks.length; i++) {
    const start = i === 0 ? beatStart : prevEnd;
    accWeight += weights[i];
    const isLast = i === chunks.length - 1;
    const rawEnd = isLast ? beatEnd : round2(beatStart + (spanDur * accWeight) / totalWeight);
    const end = isLast ? beatEnd : Math.max(start, Math.min(allocEnd, rawEnd));
    cues.push({ text: chunks[i], start, end });
    prevEnd = end;
  }

  return cues;
}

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
    const spokenEnd =
      audioDurationSec !== undefined ? Math.min(end, start + audioDurationSec) : end;
    const cues = splitCaptionIntoCues(spec.text, start, spokenEnd, end);
    const compiled: CompiledBeat = {
      ...spec,
      durationSec,
      ...(audioSrc ? { audioSrc } : {}),
      ...(audioDurationSec !== undefined ? { audioDurationSec } : {}),
      start,
      end,
      cues,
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
    const jumpTime = round1(start + (actSpec.jumpOffset ?? 0));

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
      const cue = first.cues[0];
      return {
        tag: first.tag,
        main: cue.text,
        cueKey: `${first.id}:0`,
        cueIndex: 0,
        cueCount: first.cues.length,
      };
    }
    if (t >= duration) {
      const last = compiledBeats[compiledBeats.length - 1];
      const cueIdx = Math.max(0, last.cues.length - 1);
      const cue = last.cues[cueIdx];
      return {
        tag: last.tag,
        main: cue.text,
        cueKey: `${last.id}:${cueIdx}`,
        cueIndex: cueIdx,
        cueCount: last.cues.length,
      };
    }
    const active =
      compiledBeats.find((b) => t >= b.start && t < b.end) ??
      compiledBeats[compiledBeats.length - 1];
    let cueIdx = active.cues.findIndex((c) => t >= c.start && t < c.end);
    if (cueIdx === -1) {
      cueIdx = t < active.cues[0].start ? 0 : Math.max(0, active.cues.length - 1);
    }
    const cue = active.cues[cueIdx];
    return {
      tag: active.tag,
      main: cue.text,
      cueKey: `${active.id}:${cueIdx}`,
      cueIndex: cueIdx,
      cueCount: active.cues.length,
    };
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
