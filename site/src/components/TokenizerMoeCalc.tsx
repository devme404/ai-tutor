import { useEffect, useMemo, useState } from 'react';
import { Cpu, Play, RotateCcw, Scissors } from 'lucide-react';
import fixtureData from '../fixtures/01-tokenizer-moe.json';
import { markLabExplored } from '../lib/progress.ts';

const TOKEN_COLORS = [
  'bg-sky-100 text-sky-900 border-sky-200',
  'bg-amber-100 text-amber-900 border-amber-200',
  'bg-emerald-100 text-emerald-900 border-emerald-200',
  'bg-violet-100 text-violet-900 border-violet-200',
  'bg-rose-100 text-rose-900 border-rose-200',
];

function estimateCustomTokens(text: string): { o200kEst: number; cl100kEst: number } {
  let cjk = 0;
  let asciiWords = 0;
  let digitsOrSym = 0;
  for (const ch of text) {
    if (/[\u4e00-\u9fff]/.test(ch)) cjk++;
    else if (/[A-Za-z]/.test(ch)) asciiWords++;
    else digitsOrSym++;
  }
  const o200kEst = Math.max(
    text.length > 0 ? 1 : 0,
    Math.round(cjk * 0.9 + asciiWords / 4.2 + digitsOrSym * 0.65),
  );
  const cl100kEst = Math.max(
    text.length > 0 ? 1 : 0,
    Math.round(cjk * 1.45 + asciiWords / 4.0 + digitsOrSym * 0.72),
  );
  return { o200kEst, cl100kEst };
}

interface TokenizerMoeCalcProps {
  initialTab?: 'tokenizer' | 'moe';
  autoStartRace?: boolean;
  autoSlideOom?: boolean;
  initialPresetId?: string;
  initialContextTokens?: number;
}

export function TokenizerMoeCalc({
  initialTab = 'tokenizer',
  autoStartRace = false,
  autoSlideOom = false,
  initialPresetId,
  initialContextTokens,
}: TokenizerMoeCalcProps = {}) {
  const [tab, setTab] = useState<'tokenizer' | 'moe'>(initialTab);
  const [sampleId, setSampleId] = useState(fixtureData.samples[1].id);
  const [customText, setCustomText] = useState('');
  const [raceStep, setRaceStep] = useState<number | null>(autoStartRace ? 0 : null);
  const [racing, setRacing] = useState(autoStartRace);

  const presets = fixtureData.moe_kv_presets;
  const [presetId, setPresetId] = useState(presets[0].id);
  const activePreset = presets.find((p) => p.id === presetId) ?? presets[0];

  const [totalParamsB, setTotalParamsB] = useState(activePreset.total_params_b);
  const [activeParamsB, setActiveParamsB] = useState(activePreset.active_params_b);
  const [bits, setBits] = useState(activePreset.bits_per_param);
  const [contextTokens, setContextTokens] = useState(activePreset.default_context_tokens);
  const [kvBytesPerToken, setKvBytesPerToken] = useState(activePreset.kv_bytes_per_token_fp16);
  const [gpuVramGb, setGpuVramGb] = useState(activePreset.gpu_vram_gb);
  const [gpuBandwidth, setGpuBandwidth] = useState(activePreset.gpu_bandwidth_gb_s);
  const [expertTick, setExpertTick] = useState(0);

  const sample = fixtureData.samples.find((s) => s.id === sampleId) ?? fixtureData.samples[0];
  const maxPieces = Math.max(
    sample.tokenizers.o200k_base.pieces.length,
    sample.tokenizers.cl100k_base.pieces.length,
  );

  // Token-by-token race animation
  useEffect(() => {
    if (!racing) return;
    const cur = raceStep ?? 0;
    if (cur >= maxPieces) {
      setRacing(false);
      return;
    }
    const timer = setTimeout(() => {
      setRaceStep(cur + 1);
    }, 55);
    return () => clearTimeout(timer);
  }, [racing, raceStep, maxPieces]);

  // Subtle MoE expert routing animation when active < total
  useEffect(() => {
    if (tab !== 'moe') return;
    const timer = setInterval(() => {
      setExpertTick((t) => (t + 1) % 8);
    }, 1100);
    return () => clearInterval(timer);
  }, [tab]);

  // Director sync for tab / race / automatic 4K -> 128K KV OOM sweep
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (autoStartRace && initialTab === 'tokenizer') {
      setRaceStep(0);
      setRacing(true);
    }
  }, [autoStartRace, initialTab]);

  useEffect(() => {
    if (!autoSlideOom || initialTab !== 'moe') return;
    applyPreset(presets[0].id);
    let cur = 4096;
    setContextTokens(cur);
    const timer = setInterval(() => {
      cur += 12288;
      if (cur >= 131072) {
        setContextTokens(131072);
        clearInterval(timer);
      } else {
        setContextTokens(cur);
      }
    }, 180);
    return () => clearInterval(timer);
  }, [autoSlideOom, initialTab]);

  useEffect(() => {
    if (initialPresetId) {
      applyPreset(initialPresetId);
    }
    if (initialContextTokens !== undefined) {
      setContextTokens(initialContextTokens);
    }
  }, [initialPresetId, initialContextTokens]);

  const applyPreset = (id: string) => {
    const p = presets.find((item) => item.id === id);
    if (!p) return;
    setPresetId(id);
    setTotalParamsB(p.total_params_b);
    setActiveParamsB(p.active_params_b);
    setBits(p.bits_per_param);
    setContextTokens(p.default_context_tokens);
    setKvBytesPerToken(p.kv_bytes_per_token_fp16);
    setGpuVramGb(p.gpu_vram_gb);
    setGpuBandwidth(p.gpu_bandwidth_gb_s);
    markLabExplored('tokenizer-moe');
  };

  const customEst = useMemo(() => estimateCustomTokens(customText), [customText]);

  const weightGb = (totalParamsB * bits) / 8;
  const kvGb = (contextTokens * kvBytesPerToken) / (1024 * 1024 * 1024);
  const runtimeReserveGb = 1.5;
  const totalVramNeededGb = weightGb + kvGb + runtimeReserveGb;
  const isOom = totalVramNeededGb > gpuVramGb;
  const activeWeightReadGb = (activeParamsB * bits) / 8;
  const theoreticalTps = Math.max(
    1,
    Math.round((gpuBandwidth * 0.72) / Math.max(0.5, activeWeightReadGb + kvGb * 0.08)),
  );

  const o200kPieces =
    raceStep === null
      ? sample.tokenizers.o200k_base.pieces
      : sample.tokenizers.o200k_base.pieces.slice(0, raceStep);
  const cl100kPieces =
    raceStep === null
      ? sample.tokenizers.cl100k_base.pieces
      : sample.tokenizers.cl100k_base.pieces.slice(0, raceStep);

  const isMoe = activeParamsB < totalParamsB * 0.9;
  const activeExpertsCount = isMoe
    ? Math.max(1, Math.min(8, Math.round((activeParamsB / totalParamsB) * 16)))
    : 8;

  // Liquid tank fill heights (percentage of gpuVramGb, capped at 100 visually)
  const weightTankPct = Math.min(100, (weightGb / gpuVramGb) * 100);
  const kvTankPct = Math.min(100 - weightTankPct, (kvGb / gpuVramGb) * 100);

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('tokenizer');
              markLabExplored('tokenizer-moe');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === 'tokenizer'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            双词表切分竞速
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('moe');
              markLabExplored('tokenizer-moe');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === 'moe'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            MoE 路由与 GPU 显存液位槽
          </button>
        </div>
        <span className="text-xs text-stone-500">实测数据源：01-tokenizer-moe.json</span>
      </div>

      {tab === 'tokenizer' ? (
        <div className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {fixtureData.samples.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSampleId(s.id);
                    setRacing(false);
                    setRaceStep(null);
                    markLabExplored('tokenizer-moe');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    sampleId === s.id
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  markLabExplored('tokenizer-moe');
                  setRaceStep(0);
                  setRacing(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
              >
                <Play className="h-3.5 w-3.5" />
                {racing ? '切分竞速中…' : '逐 Token 切分竞速'}
              </button>
              {raceStep !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setRacing(false);
                    setRaceStep(null);
                  }}
                  className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
                  title="显示全部"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-stone-500">
              <span>原始文本（{sample.char_count} 字符）</span>
              <span>语言类型：{sample.language}</span>
            </div>
            <pre className="whitespace-pre-wrap rounded-lg bg-white p-2.5 font-mono text-xs leading-relaxed text-stone-800 ring-1 ring-stone-200">
              {sample.text}
            </pre>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5">
              <div className="text-xs font-medium text-sky-900">o200k_base（现代多语言词表）</div>
              <div className="mt-1 text-2xl font-extrabold text-sky-700">
                {o200kPieces.length}{' '}
                <span className="text-xs font-normal">/ {sample.tokenizers.o200k_base.token_count} tokens</span>
              </div>
              <div className="text-xs text-sky-800/80">
                {(sample.char_count / sample.tokenizers.o200k_base.token_count).toFixed(2)} 字符 / token
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
              <div className="text-xs font-medium text-rose-900">cl100k_base（旧代词表 · 中文较碎）</div>
              <div className="mt-1 text-2xl font-extrabold text-rose-700">
                {cl100kPieces.length}{' '}
                <span className="text-xs font-normal">/ {sample.tokenizers.cl100k_base.token_count} tokens</span>
              </div>
              <div className="text-xs text-rose-800/80">
                相比 o200k 多消耗{' '}
                {Math.round(
                  ((sample.tokenizers.cl100k_base.token_count - sample.tokenizers.o200k_base.token_count) /
                    sample.tokenizers.o200k_base.token_count) *
                    100,
                )}
                %
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="text-xs font-medium text-emerald-900">DeepSeek-V4.1-Flash 实测净增量</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                {sample.tokenizers.deepseek_flash_measured.token_count}{' '}
                <span className="text-xs font-normal">tokens</span>
              </div>
              <div className="text-xs text-emerald-800/80">
                含消息模板包裹共 {sample.tokenizers.deepseek_flash_measured.raw_prompt_tokens_with_wrapper} tokens
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                <span>o200k_base 切分块（{o200kPieces.length} 块）</span>
                {raceStep !== null && o200kPieces.length >= sample.tokenizers.o200k_base.pieces.length && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800">
                    ✓ 先撞线
                  </span>
                )}
              </div>
              <div className="flex min-h-[112px] flex-wrap content-start gap-1 rounded-xl border border-stone-200 bg-white p-3">
                {o200kPieces.map((piece, idx) => (
                  <span
                    key={idx}
                    className={`anim-pop-in rounded border px-1.5 py-0.5 font-mono text-xs whitespace-pre ${
                      TOKEN_COLORS[idx % TOKEN_COLORS.length]
                    }`}
                  >
                    {piece === '\n' ? '↵' : piece}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-stone-700">
                cl100k_base 切分块（{cl100kPieces.length} 块，注意字节碎片）
              </div>
              <div className="flex min-h-[112px] flex-wrap content-start gap-1 rounded-xl border border-stone-200 bg-white p-3">
                {cl100kPieces.map((piece, idx) => (
                  <span
                    key={idx}
                    className={`anim-pop-in rounded border px-1.5 py-0.5 font-mono text-xs whitespace-pre ${
                      TOKEN_COLORS[idx % TOKEN_COLORS.length]
                    }`}
                  >
                    {piece === '\n' ? '↵' : piece}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <label className="mb-1.5 block text-xs font-bold text-stone-700">
              自由输入估算（观察中英文与数字对不同词表倍率的直观差异）：
            </label>
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="试试输入：帮我把这段 TypeScript 接口改写成 Zod Schema，req_id=981273"
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-blue-500 focus:outline-none"
            />
            {customText && (
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-stone-700">
                <span>字符数：{customText.length}</span>
                <span>
                  现代多语言词表估算：<strong>~{customEst.o200kEst}</strong> tokens
                </span>
                <span>
                  旧代 BPE 词表估算：<strong>~{customEst.cl100kEst}</strong> tokens
                </span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  presetId === p.id
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <p className="mb-4 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
            预设说明：{activePreset.notes}
          </p>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Sliders & MoE Expert Visualizer */}
            <div className="space-y-4 lg:col-span-8">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block rounded-xl border border-stone-200 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-stone-800">
                    <span>总参数量（决定显存底线）</span>
                    <span>{totalParamsB} B</span>
                  </div>
                  <input
                    type="range"
                    min={7}
                    max={671}
                    step={1}
                    value={totalParamsB}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTotalParamsB(v);
                      if (activeParamsB > v) setActiveParamsB(v);
                      markLabExplored('tokenizer-moe');
                    }}
                    className="mt-2 w-full accent-stone-900"
                  />
                </label>

                <label className="block rounded-xl border border-stone-200 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-stone-800">
                    <span>激活参数（决定解码速度）</span>
                    <span>{activeParamsB} B</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={totalParamsB}
                    step={1}
                    value={activeParamsB}
                    onChange={(e) => {
                      setActiveParamsB(Number(e.target.value));
                      markLabExplored('tokenizer-moe');
                    }}
                    className="mt-2 w-full accent-stone-900"
                  />
                </label>

                <label className="block rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs">
                  <div className="flex justify-between font-bold text-amber-950">
                    <span>Context Length（拉高 KV 液位）</span>
                    <span>{(contextTokens / 1024).toFixed(0)}K</span>
                  </div>
                  <input
                    type="range"
                    min={4096}
                    max={131072}
                    step={4096}
                    value={contextTokens}
                    onChange={(e) => {
                      setContextTokens(Number(e.target.value));
                      markLabExplored('tokenizer-moe');
                    }}
                    className="mt-2 w-full accent-amber-600"
                  />
                </label>

                <label className="block rounded-xl border border-stone-200 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-stone-800">
                    <span>量化位宽 / 显卡显存</span>
                    <span>
                      {bits === 16 ? 'FP16' : bits === 8.5 ? 'Q8' : 'Q4'} · {gpuVramGb}GB
                    </span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <select
                      value={bits}
                      onChange={(e) => setBits(Number(e.target.value))}
                      className="w-1/2 rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value={16}>FP16 (16b)</option>
                      <option value={8.5}>Q8_0 (8.5b)</option>
                      <option value={4.5}>Q4_K_M (4.5b)</option>
                    </select>
                    <input
                      type="range"
                      min={16}
                      max={512}
                      step={8}
                      value={gpuVramGb}
                      onChange={(e) => setGpuVramGb(Number(e.target.value))}
                      className="w-1/2 accent-stone-900"
                    />
                  </div>
                </label>
              </div>

              {/* 8-Expert MoE Live Routing Panel */}
              <div className="rounded-xl border border-stone-200 bg-zinc-950 p-4 text-zinc-100">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {isMoe
                      ? `MoE 稀疏路由演示（总 ${totalParamsB}B 住满显存，每 Token 仅唤醒 ${activeParamsB}B 专家）`
                      : `Dense 稠密模型（每生成 1 个 Token 都要把全部 ${totalParamsB}B 权重搬一遍）`}
                  </span>
                  <span className="font-mono text-emerald-400">~{theoreticalTps} tok/s</span>
                </div>
                <div className="grid grid-cols-8 gap-2">
                  {Array.from({ length: 8 }, (_, idx) => {
                    const active = !isMoe || ((idx + expertTick) % 8) < activeExpertsCount;
                    return (
                      <div
                        key={idx}
                        className={`rounded-lg border py-2.5 text-center font-mono text-[10px] font-bold transition-all duration-300 ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-xs'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-600'
                        }`}
                      >
                        E{idx + 1}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Animated GPU VRAM Liquid Tank */}
            <div
              className={`flex flex-col justify-between rounded-xl border p-4 lg:col-span-4 ${
                isOom
                  ? 'anim-oom-shake border-rose-400 bg-rose-50/60'
                  : 'border-stone-200 bg-stone-50'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-stone-900">GPU 显存液位槽</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    isOom ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isOom ? '显存溢出 (OOM)' : `${totalVramNeededGb.toFixed(1)} / ${gpuVramGb} GB`}
                </span>
              </div>

              <div className="my-3 overflow-hidden rounded-xl border-2 border-stone-300 bg-white">
                {isOom && (
                  <div className="bg-rose-600 py-1 text-center text-[10px] font-extrabold text-white">
                    ▲ 超出硬件显存 +{(totalVramNeededGb - gpuVramGb).toFixed(1)} GB
                  </div>
                )}
                <div
                  className={`relative flex w-full flex-col-reverse overflow-hidden ${
                    isOom ? 'h-[152px]' : 'h-44'
                  }`}
                >
                  {/* Weights Layer */}
                  <div
                    style={{ height: `${weightTankPct}%` }}
                    className="flex w-full items-center justify-center bg-sky-600 text-[10px] font-bold text-white transition-all duration-300"
                  >
                    {weightTankPct > 12 ? `权重 ${weightGb.toFixed(1)}G` : ''}
                  </div>
                  {/* KV Cache Layer */}
                  <div
                    style={{ height: `${kvTankPct}%` }}
                    className="flex w-full items-center justify-center bg-amber-500 text-[10px] font-bold text-white transition-all duration-300"
                  >
                    {kvTankPct > 12 ? `KV ${kvGb.toFixed(1)}G` : ''}
                  </div>
                </div>
              </div>

              <div className="space-y-1 text-[11px] text-stone-600">
                <div className="flex justify-between">
                  <span>模型权重</span>
                  <strong className="text-sky-700">{weightGb.toFixed(1)} GB</strong>
                </div>
                <div className="flex justify-between">
                  <span>KV Cache ({(contextTokens / 1024).toFixed(0)}K)</span>
                  <strong className="text-amber-700">{kvGb.toFixed(1)} GB</strong>
                </div>
                <div className="flex justify-between">
                  <span>推理显存带宽</span>
                  <strong>{gpuBandwidth} GB/s</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
