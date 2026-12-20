export {
  compileEpisodeScript,
  type CompiledBeat,
  type CompiledEpisodeScript,
  type EpisodeScriptMeta,
  type ScriptActSpec,
  type ScriptBeatSpec,
} from './engine.ts';

export { EP01_SCRIPT } from './ep01.ts';
export { EP02_PRINCIPLES_SCRIPT } from './ep02Principles.ts';
export { EP02_SCRIPT } from './ep02.ts';
export { EP03_SCRIPT } from './ep03.ts';
export { EP04_SCRIPT } from './ep04.ts';
export { EP05_SCRIPT } from './ep05.ts';
export { EP06_SCRIPT } from './ep06.ts';

import { EP01_SCRIPT } from './ep01.ts';
import { EP02_PRINCIPLES_SCRIPT } from './ep02Principles.ts';
import { EP02_SCRIPT } from './ep02.ts';
import { EP03_SCRIPT } from './ep03.ts';
import { EP04_SCRIPT } from './ep04.ts';
import { EP05_SCRIPT } from './ep05.ts';
import { EP06_SCRIPT } from './ep06.ts';
import type { CompiledEpisodeScript } from './engine.ts';

export const ALL_EPISODE_SCRIPTS: CompiledEpisodeScript[] = [
  EP01_SCRIPT,
  EP02_PRINCIPLES_SCRIPT,
  EP05_SCRIPT,
  EP02_SCRIPT,
  EP03_SCRIPT,
  EP06_SCRIPT,
  EP04_SCRIPT,
];
