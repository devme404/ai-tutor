export function clamp(v: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, v));
}

export function lerp(a: number, b: number, p: number): number {
  return a + (b - a) * p;
}

export function invLerp(a: number, b: number, v: number): number {
  if (Math.abs(b - a) < 1e-9) return 0;
  return clamp((v - a) / (b - a), 0, 1);
}

/** Clamped 0..1 linear timeline window helper */
export function seg(t: number, start: number, end: number): number {
  if (end <= start) return t >= start ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

export function easeOutCubic(p: number): number {
  const x = clamp(p);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutExpo(p: number): number {
  const x = clamp(p);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeInOutCubic(p: number): number {
  const x = clamp(p);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(p: number): number {
  const x = clamp(p);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export interface SpringOptions {
  duration?: number;
  damping?: number;
  stiffness?: number;
}

/**
 * Deterministic analytical damped spring evaluated purely from time t.
 * Returns 0 before `start` and settles smoothly to 1 after `start + duration`.
 */
export function spring(
  t: number,
  start: number,
  opts: SpringOptions = {},
): number {
  const duration = opts.duration ?? 0.65;
  const damping = opts.damping ?? 7.5;
  const stiffness = opts.stiffness ?? 15.0;
  if (t <= start) return 0;
  const elapsed = t - start;
  if (elapsed >= duration) return 1;
  const u = elapsed / duration;
  const raw = 1 - Math.exp(-damping * u) * Math.cos(stiffness * u);
  // Blend smoothly to exact 1 over the final 12% so there is zero snap at `duration`
  const tailBlend = smoothStep(u, 0.88, 1);
  return lerp(raw, 1, tailBlend);
}

function smoothStep(x: number, edge0: number, edge1: number): number {
  const p = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return p * p * (3 - 2 * p);
}

/**
 * Smooth 0 -> 1 -> 1 -> 0 envelope for scenes, captions, and elements.
 */
export function fadeWindow(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t <= inStart || t >= outEnd) return 0;
  if (t < inEnd) return easeOutCubic(seg(t, inStart, inEnd));
  if (t > outStart) return 1 - easeInOutCubic(seg(t, outStart, outEnd));
  return 1;
}

export function formatTimecode(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
