import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(SCRIPT_DIR, '..');
const TMP_DIR = '/tmp/qwen-tts-work';
const TARGET_CPS = 4.8;
const MIN_HEALTHY_DURATION = 1.2;
const MAX_HEALTHY_DURATION = 45.0;
const MIN_HEALTHY_CPS = 2.2;
const MAX_HEALTHY_CPS = 10.0;
const MIN_VALID_MP3_BYTES = 1024;
const MODEL_NAME = 'qwen-talker-0.6b-customvoice-Q8_0.gguf';
const CODEC_NAME = 'qwen-tokenizer-12hz-Q8_0.gguf';

const round1 = (n) => Math.round(n * 10) / 10;

function trimTrailingDecimalZeros(numStr) {
  if (!numStr.includes('.')) return numStr;
  return numStr.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
}

/**
 * Converts technical notation into natural spoken Mandarin ONLY for TTS input.
 * Display subtitles in script files remain untouched.
 */
export function normalizeForTts(text) {
  let out = String(text ?? '');

  // 1. Code fences & backticks
  out = out.replace(/```json(?=\s*代码块)/gi, '三个反引号 JSON');
  out = out.replace(/```json\b/gi, '三个反引号 JSON 代码块');
  out = out.replace(/```([a-zA-Z0-9_-]*)(?=\s*代码块)/g, (_, lang) =>
    lang ? `三个反引号 ${lang}` : '三个反引号',
  );
  out = out.replace(/```([a-zA-Z0-9_-]*)/g, (_, lang) =>
    lang ? `三个反引号 ${lang} 代码块` : '三个反引号代码块',
  );
  out = out.replace(/`/g, '');

  // 2. Specific arrow chains & remaining arrows
  out = out.replace(/1→2→4→5→6→3:Y/g, '1、2、4、5、6、3冒号Y');
  out = out.replace(/6→3:Y/g, '6到3冒号Y');
  out = out.replace(/3:Y→6/g, '3冒号Y到6');
  out = out.replace(/\s*→\s*/g, '，到 ');

  // 3. Math, dimensions, multipliers, exponents
  out = out.replace(/1280\s*×\s*720/g, '1280乘720');
  out = out.replace(/(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)/g, '$1乘以$2');
  out = out.replace(/(\d+(?:\.\d+)?)×/g, '$1倍');
  out = out.replace(/≈/g, '约等于');
  out = out.replace(/≠/g, '不等于');
  out = out.replace(/÷/g, '除以');
  out = out.replace(/(\d+(?:\.\d+)?)\^([A-Za-z0-9]+)/g, '$1的$2次方');

  // 4. Double-comma anomaly, thousands separators, and currency
  out = out.replace(/\$1,,000/g, '带双逗号的1000美元');
  // Strip commas inside multi-digit numbers (e.g., 4,525,053 -> 4525053)
  let prev;
  do {
    prev = out;
    out = out.replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
  } while (out !== prev);

  out = out.replace(/\$(\d+(?:\.\d+)?)\/月/g, (_, n) => `每月${trimTrailingDecimalZeros(n)}美元`);
  out = out.replace(
    /\$(\d+(?:\.\d+)?)/g,
    (_, n) => `${trimTrailingDecimalZeros(n)}美元`,
  );

  // 5. Token shorthand
  out = out.replace(/(\d+)t\b/g, '$1个Token');

  // 6. Ratios, fractions, slashes, slash-commands
  out = out.replace(/80%\s*\/\s*15%\s*\/\s*5%/g, '80%、15%、5%');
  out = out.replace(/\b2\/15\b/g, '15张过2张');
  out = out.replace(/\b15\/15\b/g, '15张全过');
  out = out.replace(/\b3\/3\s*通过/g, '3项全通过');
  out = out.replace(/\b3\/3\b/g, '3项全过');
  out = out.replace(/\b348\s*\/\s*350\b/g, '350里的348');
  out = out.replace(/\b1\/8\.6\b/g, '8.6分之一');
  out = out.replace(/\/compact\b/g, '斜杠 compact');
  out = out.replace(/\/clear\b/g, '斜杠 clear');
  out = out.replace(/\s+\/\s+/g, '、');

  // 7. Code syntax & CLI flags
  out = out.replace(/messages\[\]\s*数组/g, 'messages数组');
  out = out.replace(/messages\[\]/g, 'messages数组');
  out = out.replace(/content:\s*""/g, 'content为空字符串');
  out = out.replace(/finish_reason:\s*"length"/g, 'finish reason 等于 length');
  out = out.replace(/approved:\s*false/g, 'approved等于false');
  out = out.replace(/approved:\s*true/g, 'approved等于true');
  out = out.replace(/git checkout \./g, 'git checkout 点');
  out = out.replace(/node --test\b/g, 'node test');
  out = out.replace(/--json\b/g, 'json参数');
  out = out.replace(/---/g, '三条横线');
  out = out.replace(/\((\d{2,4}),\s*(\d{2,4})\)/g, '坐标$1、$2');
  out = out.replace(/~(\d)/g, '大约$1');
  out = out.replace(/(\d+)–(\d+)/g, '$1到$2');

  // 8. Corner brackets & circled numbers & step hashes
  out = out.replace(/「/g, '“').replace(/」/g, '”');
  out = out.replace(/①/g, '第一，').replace(/②/g, '第二，').replace(/③/g, '第三，');
  out = out.replace(/第\s*#(\d+)\s*步/g, '第$1步');
  out = out.replace(/#LLM\b/g, '井号LLM');

  // 9. Clean redundant punctuation/whitespace
  out = out.replace(/，\s*，+/g, '，');
  out = out.replace(/([，。！？；：])\s*，/g, '$1');
  out = out.replace(/\s+/g, ' ').trim();

  return out;
}

function parseArgs(argv) {
  const opts = {
    url: 'http://127.0.0.1:4455',
    voice: 'serena',
    lang: 'auto',
    seed: 42,
    only: '',
    limit: Infinity,
    dryRun: false,
    force: false,
    outManifest: path.join(SITE_DIR, 'src/data/scripts/voiceoverManifest.generated.json'),
    outDir: path.join(SITE_DIR, 'public/assets/audio'),
  };

  for (const arg of argv) {
    if (arg.startsWith('--url=')) {
      opts.url = arg.slice('--url='.length).trim().replace(/\/+$/, '');
    } else if (arg.startsWith('--voice=')) {
      opts.voice = arg.slice('--voice='.length).trim();
    } else if (arg.startsWith('--lang=')) {
      opts.lang = arg.slice('--lang='.length).trim();
    } else if (arg.startsWith('--seed=')) {
      const parsed = Number.parseInt(arg.slice('--seed='.length), 10);
      if (!Number.isFinite(parsed)) throw new Error(`Invalid --seed: ${arg}`);
      opts.seed = parsed;
    } else if (arg.startsWith('--only=')) {
      opts.only = arg.slice('--only='.length).trim();
    } else if (arg.startsWith('--limit=')) {
      const parsed = Number.parseInt(arg.slice('--limit='.length), 10);
      if (!Number.isFinite(parsed) || parsed < 1) {
        throw new Error(`Invalid --limit: ${arg}`);
      }
      opts.limit = parsed;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--force') {
      opts.force = true;
    } else if (arg.startsWith('--out-manifest=')) {
      opts.outManifest = path.resolve(process.cwd(), arg.slice('--out-manifest='.length).trim());
    } else if (arg.startsWith('--out-dir=')) {
      opts.outDir = path.resolve(process.cwd(), arg.slice('--out-dir='.length).trim());
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return opts;
}

function computeTextHash(voice, lang, seed, ttsText) {
  return createHash('sha256')
    .update(`${voice}|${lang}|${seed}|${ttsText}`, 'utf8')
    .digest('hex');
}

function loadManifest(manifestPath, opts) {
  if (existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.episodes && typeof parsed.episodes === 'object') {
        return {
          voice: opts.voice,
          model: MODEL_NAME,
          codec: CODEC_NAME,
          language: opts.lang,
          episodes: parsed.episodes,
        };
      }
    } catch (err) {
      console.warn(`Warning: failed to parse existing manifest at ${manifestPath}, starting fresh: ${err.message}`);
    }
  }
  return {
    voice: opts.voice,
    model: MODEL_NAME,
    codec: CODEC_NAME,
    language: opts.lang,
    episodes: {},
  };
}

function saveManifestAtomic(manifestPath, manifest, scripts) {
  mkdirSync(path.dirname(manifestPath), { recursive: true });
  const orderedEpisodes = {};
  const epOrder = new Map(scripts.map((ep, idx) => [ep.slug, idx]));
  const epSlugs = Object.keys(manifest.episodes).sort((a, b) => {
    const ia = epOrder.has(a) ? epOrder.get(a) : 9999;
    const ib = epOrder.has(b) ? epOrder.get(b) : 9999;
    return ia !== ib ? ia - ib : a.localeCompare(b);
  });

  for (const slug of epSlugs) {
    const epObj = manifest.episodes[slug];
    if (!epObj || typeof epObj !== 'object') continue;
    const epScript = scripts.find((s) => s.slug === slug);
    const beatOrder = new Map(
      (epScript?.compiledBeats ?? []).map((b, idx) => [b.id, idx]),
    );
    const beatIds = Object.keys(epObj).sort((a, b) => {
      const ia = beatOrder.has(a) ? beatOrder.get(a) : 9999;
      const ib = beatOrder.has(b) ? beatOrder.get(b) : 9999;
      return ia !== ib ? ia - ib : a.localeCompare(b);
    });
    const sortedBeats = {};
    for (const beatId of beatIds) {
      sortedBeats[beatId] = epObj[beatId];
    }
    orderedEpisodes[slug] = sortedBeats;
  }

  const payload = {
    voice: manifest.voice,
    model: manifest.model,
    codec: manifest.codec,
    language: manifest.language,
    episodes: orderedEpisodes,
  };

  const tmpPath = `${manifestPath}.tmp-${process.pid}`;
  writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  renameSync(tmpPath, manifestPath);
}

function moveFileAtomic(srcPath, destPath) {
  try {
    renameSync(srcPath, destPath);
  } catch (err) {
    if (err && err.code === 'EXDEV') {
      const sameFsTmp = `${destPath}.tmp-${process.pid}`;
      copyFileSync(srcPath, sameFsTmp);
      renameSync(sameFsTmp, destPath);
      rmSync(srcPath, { force: true });
    } else {
      throw err;
    }
  }
}

function isHealthyAttempt(audioDurationSec, cps) {
  return (
    audioDurationSec >= MIN_HEALTHY_DURATION &&
    audioDurationSec <= MAX_HEALTHY_DURATION &&
    cps >= MIN_HEALTHY_CPS &&
    cps <= MAX_HEALTHY_CPS
  );
}

function probeDurationSec(mp3Path) {
  const out = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      mp3Path,
    ],
    { encoding: 'utf8' },
  ).trim();
  const dur = Number.parseFloat(out);
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error(`Invalid duration probed from ${mp3Path}: "${out}"`);
  }
  return dur;
}

function convertWavToMp3(wavPath, mp3Path) {
  const af = [
    'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.08',
    'areverse',
    'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.12',
    'areverse',
    'loudnorm=I=-16:TP=-1.5:LRA=11',
  ].join(',');

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', wavPath,
      '-af', af,
      '-ac', '1',
      '-ar', '24000',
      '-c:a', 'libmp3lame',
      '-b:a', '48k',
      mp3Path,
    ],
    { stdio: 'pipe' },
  );
}

async function synthesizeWav({ url, ttsText, voice, lang, seed }) {
  const maxNewTokens = ttsText.length > 120 ? 1536 : 1024;
  const res = await fetch(`${url}/v1/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: ttsText,
      voice,
      language: lang,
      response_format: 'wav',
      seed,
      max_new_tokens: maxNewTokens,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`TTS HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const arrayBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  if (buf.length < 256) {
    throw new Error(`TTS returned suspiciously tiny WAV (${buf.length} bytes)`);
  }
  return buf;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { ALL_EPISODE_SCRIPTS } = await import('../src/data/scripts/index.ts');

  const targetEpisodes = opts.only
    ? ALL_EPISODE_SCRIPTS.filter((ep) => ep.slug === opts.only)
    : ALL_EPISODE_SCRIPTS;

  if (opts.only && targetEpisodes.length === 0) {
    const known = ALL_EPISODE_SCRIPTS.map((e) => e.slug).join(', ');
    throw new Error(`Unknown --only slug "${opts.only}". Known: ${known}`);
  }

  const workItems = [];
  for (const ep of targetEpisodes) {
    for (const beat of ep.compiledBeats) {
      if (workItems.length >= opts.limit) break;
      workItems.push({ ep, beat, ttsText: normalizeForTts(beat.text) });
    }
    if (workItems.length >= opts.limit) break;
  }

  if (opts.dryRun) {
    console.log(
      `DRY RUN: ${workItems.length} beat(s) (voice=${opts.voice}, lang=${opts.lang}, seed=${opts.seed})`,
    );
    for (const { ep, beat, ttsText } of workItems) {
      const changed = ttsText !== beat.text;
      console.log(`\n[${ep.slug}/${beat.id}] (${ttsText.replace(/\s+/g, '').length} chars)${changed ? ' *NORMALIZED*' : ''}`);
      if (changed) {
        console.log(`  RAW: ${beat.text}`);
      }
      console.log(`  TTS: ${ttsText}`);
    }
    return;
  }

  mkdirSync(TMP_DIR, { recursive: true });
  mkdirSync(opts.outDir, { recursive: true });

  const manifest = loadManifest(opts.outManifest, opts);
  const manifestVoiceMismatch =
    manifest.voice !== opts.voice || manifest.language !== opts.lang;
  void manifestVoiceMismatch;

  const startAll = Date.now();
  let synthesizedCount = 0;
  let skippedCount = 0;
  let retriedBeats = [];
  let flaggedBeats = [];

  console.log(
    `Starting voiceover generation: ${workItems.length} beat(s) -> ${opts.url} (voice=${opts.voice}, lang=${opts.lang}, seed=${opts.seed})`,
  );

  for (let i = 0; i < workItems.length; i++) {
    const { ep, beat, ttsText } = workItems[i];
    const epDir = path.join(opts.outDir, ep.slug);
    mkdirSync(epDir, { recursive: true });
    const mp3Path = path.join(epDir, `${beat.id}.mp3`);
    const audioSrc = `/assets/audio/${ep.slug}/${beat.id}.mp3`;
    const textHash = computeTextHash(opts.voice, opts.lang, opts.seed, ttsText);
    const charCount = ttsText.replace(/\s+/g, '').length;

    const existing = manifest.episodes[ep.slug]?.[beat.id];
    const fileOk =
      existsSync(mp3Path) && statSync(mp3Path).size > MIN_VALID_MP3_BYTES;

    if (!opts.force && existing?.textHash === textHash && fileOk) {
      skippedCount++;
      console.log(
        `[${i + 1}/${workItems.length}] SKIP ${ep.slug}/${beat.id} (cached ${existing.audioDurationSec.toFixed(1)}s)`,
      );
      continue;
    }

    const attemptSeeds = [opts.seed, opts.seed + 101, opts.seed + 202];
    const candidates = [];
    const beatStart = Date.now();

    try {
      for (let attemptIdx = 0; attemptIdx < attemptSeeds.length; attemptIdx++) {
        const attemptSeed = attemptSeeds[attemptIdx];
        const wavTmp = path.join(
          TMP_DIR,
          `${ep.slug}-${beat.id}-a${attemptIdx}.wav`,
        );
        const mp3Tmp = path.join(
          TMP_DIR,
          `${ep.slug}-${beat.id}-a${attemptIdx}.mp3`,
        );

        try {
          const wavBuf = await synthesizeWav({
            url: opts.url,
            ttsText,
            voice: opts.voice,
            lang: opts.lang,
            seed: attemptSeed,
          });
          writeFileSync(wavTmp, wavBuf);
          convertWavToMp3(wavTmp, mp3Tmp);
          const rawDur = probeDurationSec(mp3Tmp);
          const cps = charCount / rawDur;
          const bytes = statSync(mp3Tmp).size;
          const healthy = isHealthyAttempt(rawDur, cps);
          const dist = Math.abs(cps - TARGET_CPS);

          candidates.push({
            attemptIdx,
            attemptSeed,
            mp3Tmp,
            rawDur,
            cps,
            bytes,
            healthy,
            dist,
          });

          if (healthy) {
            break;
          }
          console.warn(
            `  WARN ${ep.slug}/${beat.id} attempt ${attemptIdx + 1} (seed=${attemptSeed}) out of band: dur=${rawDur.toFixed(2)}s, cps=${cps.toFixed(2)}`,
          );
        } finally {
          if (existsSync(wavTmp)) {
            rmSync(wavTmp, { force: true });
          }
        }
      }

      if (candidates.length === 0) {
        throw new Error(`No synthesis candidates produced for ${ep.slug}/${beat.id}`);
      }

      candidates.sort((a, b) => a.dist - b.dist);
      const best = candidates[0];

      for (const c of candidates) {
        if (c !== best && existsSync(c.mp3Tmp)) {
          rmSync(c.mp3Tmp, { force: true });
        }
      }

      moveFileAtomic(best.mp3Tmp, mp3Path);

      const audioDurationSec = round1(best.rawDur);
      const durationSec = round1(Math.max(3.5, best.rawDur + 0.4));

      if (!manifest.episodes[ep.slug]) {
        manifest.episodes[ep.slug] = {};
      }
      manifest.episodes[ep.slug][beat.id] = {
        audioSrc,
        audioDurationSec,
        durationSec,
        textHash,
      };
      manifest.voice = opts.voice;
      manifest.language = opts.lang;
      saveManifestAtomic(opts.outManifest, manifest, ALL_EPISODE_SCRIPTS);

      synthesizedCount++;
      const elapsedSec = ((Date.now() - beatStart) / 1000).toFixed(2);
      const retryNote =
        candidates.length > 1
          ? ` [retried x${candidates.length}, picked seed=${best.attemptSeed}]`
          : '';
      const flagNote = !best.healthy ? ' [FLAGGED]' : '';
      console.log(
        `[${i + 1}/${workItems.length}] OK ${ep.slug}/${beat.id} dur=${audioDurationSec.toFixed(1)}s cps=${best.cps.toFixed(2)} size=${best.bytes}B elapsed=${elapsedSec}s${retryNote}${flagNote}`,
      );

      if (candidates.length > 1) {
        retriedBeats.push({
          key: `${ep.slug}/${beat.id}`,
          attempts: candidates.length,
          pickedSeed: best.attemptSeed,
          dur: audioDurationSec,
          cps: Number(best.cps.toFixed(2)),
          healthy: best.healthy,
        });
      }
      if (!best.healthy) {
        flaggedBeats.push({
          key: `${ep.slug}/${beat.id}`,
          dur: audioDurationSec,
          cps: Number(best.cps.toFixed(2)),
          text: ttsText,
        });
      }
    } catch (err) {
      for (const c of candidates) {
        if (existsSync(c.mp3Tmp)) rmSync(c.mp3Tmp, { force: true });
      }
      saveManifestAtomic(opts.outManifest, manifest, ALL_EPISODE_SCRIPTS);
      throw new Error(
        `Failed at ${ep.slug}/${beat.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const totalElapsed = ((Date.now() - startAll) / 1000).toFixed(1);
  console.log(
    `\nDONE in ${totalElapsed}s: synthesized=${synthesizedCount}, skipped=${skippedCount}, retried=${retriedBeats.length}, flagged=${flaggedBeats.length}`,
  );
  if (retriedBeats.length > 0) {
    console.log('Retried beats:');
    for (const r of retriedBeats) {
      console.log(
        `  - ${r.key}: attempts=${r.attempts}, pickedSeed=${r.pickedSeed}, dur=${r.dur}s, cps=${r.cps}, healthy=${r.healthy}`,
      );
    }
  }
  if (flaggedBeats.length > 0) {
    console.log('Flagged beats (still outside healthy band):');
    for (const f of flaggedBeats) {
      console.log(`  - ${f.key}: dur=${f.dur}s, cps=${f.cps} | ${f.text}`);
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
