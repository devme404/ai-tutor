import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

function formatMMSS(sec) {
  const total = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function isCompiledScript(val) {
  return (
    val !== null &&
    typeof val === 'object' &&
    typeof val.code === 'string' &&
    typeof val.title === 'string' &&
    typeof val.duration === 'number' &&
    Array.isArray(val.acts) &&
    Array.isArray(val.compiledBeats)
  );
}

function extractScripts(mod) {
  const candidate =
    mod.ALL_EPISODE_SCRIPTS ??
    mod.EPISODE_SCRIPTS ??
    mod.SCRIPTS ??
    mod.default;

  if (Array.isArray(candidate)) {
    return candidate.filter(isCompiledScript);
  }

  const seen = new Set();
  const collected = [];
  for (const val of Object.values(mod)) {
    if (isCompiledScript(val)) {
      const key = val.slug || val.code;
      if (!seen.has(key)) {
        seen.add(key);
        collected.push(val);
      }
    }
  }
  return collected;
}

function formatCueSheet(scripts) {
  const lines = ['# 配音脚本总表', ''];

  let totalBeats = 0;
  let totalDurationSec = 0;

  for (const script of scripts) {
    totalBeats += script.compiledBeats.length;
    totalDurationSec += script.duration;

    lines.push(
      `## ${script.code} · ${script.title} (${script.duration.toFixed(1)}s / ${script.compiledBeats.length} 拍)`,
    );
    lines.push('');

    for (const act of script.acts) {
      lines.push(
        `### ${act.label} [${formatMMSS(act.start)} – ${formatMMSS(act.end)}]`,
      );
      lines.push('');

      const actBeats = script.compiledBeats.filter((b) => b.actId === act.id);
      for (const beat of actBeats) {
        const audioPart = beat.audioSrc
          ? ` · audio: \`${beat.audioSrc}\``
          : '';
        lines.push(
          `- [${formatMMSS(beat.start)} – ${formatMMSS(beat.end)}] (${beat.durationSec}s) **${beat.tag}** — ${beat.text}${audioPart}`,
        );
      }
      lines.push('');
    }
  }

  const summary = `Total episodes: ${scripts.length} | Total beats: ${totalBeats} | Total duration: ${(totalDurationSec / 60).toFixed(2)} min`;
  lines.push('---');
  lines.push('');
  lines.push(summary);

  return { markdown: lines.join('\n'), summary };
}

async function main() {
  const outArg = process.argv.slice(2).find((arg) => arg.startsWith('--out='));
  const outPath = outArg ? outArg.slice('--out='.length).trim() : '';

  const mod = await import('../src/data/scripts/index.ts');
  const scripts = extractScripts(mod);

  if (scripts.length === 0) {
    throw new Error(
      'No compiled episode scripts found in src/data/scripts/index.ts',
    );
  }

  const { markdown, summary } = formatCueSheet(scripts);

  if (outPath) {
    const resolved = path.resolve(process.cwd(), outPath);
    mkdirSync(path.dirname(resolved), { recursive: true });
    writeFileSync(resolved, `${markdown}\n`, 'utf8');
    console.log(`Exported voiceover cue sheet to ${resolved} (${summary})`);
  } else {
    process.stdout.write(`${markdown}\n`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
