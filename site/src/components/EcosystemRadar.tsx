import { useState } from 'react';
import { CheckCircle2, Cpu, Layers, Sparkles, Terminal } from 'lucide-react';
import snapshot from '../data/ecosystem-snapshot.json';

type RadarTab = 'models' | 'tools' | 'benchmark';

export function EcosystemRadar() {
  const [tab, setTab] = useState<RadarTab>('models');

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/90 px-5 py-3.5">
        <div>
          <h4 className="text-base font-extrabold text-stone-900">
            AI 生态全景快照（主流阵营与工具谱系）
          </h4>
          <p className="mt-0.5 text-xs text-stone-500">
            数据源：<code className="text-stone-700">src/data/ecosystem-snapshot.json</code> · 校准日期：
            <span className="font-semibold text-stone-800"> {snapshot.recorded_at}</span>
            （参考定位，非实时精确报价）
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('models')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              tab === 'models'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            主流大模型阵营
          </button>
          <button
            type="button"
            onClick={() => setTab('tools')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              tab === 'tools'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            工具 3 大形态
          </button>
          <button
            type="button"
            onClick={() => setTab('benchmark')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              tab === 'benchmark'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            本站实录基准
          </button>
        </div>
      </div>

      <div className="p-5">
        {tab === 'models' && (
          <div className="space-y-5">
            {/* Closed-source camps */}
            <div>
              <div className="mb-2.5 flex items-center gap-2">
                <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  主流闭源阵营
                </span>
                <span className="text-xs text-stone-500">
                  前沿综合能力与原生多模态标杆，主要通过订阅或按量 API 使用
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {snapshot.closed_source_camps.map((camp) => (
                  <div
                    key={camp.id}
                    className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-stone-900">{camp.vendor}</span>
                        <span className="rounded bg-white px-2 py-0.5 text-[10.5px] font-bold text-stone-600 ring-1 ring-stone-200">
                          {camp.family}
                        </span>
                      </div>
                      <div className="mt-2.5 space-y-1 text-xs">
                        <div>
                          <span className="text-stone-500">旗舰：</span>
                          <code className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-bold text-blue-800">
                            {camp.flagship}
                          </code>
                        </div>
                        <div>
                          <span className="text-stone-500">主力：</span>
                          <span className="font-semibold text-stone-800">{camp.workhorse}</span>
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                          上下文 {camp.context_label}
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                          {camp.modalities}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-stone-600">
                        {camp.positioning}
                      </p>
                    </div>
                    <div className="mt-3 border-t border-stone-200/80 pt-2 text-[11px] font-medium text-stone-500">
                      {camp.price_tier}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Open-weight camps */}
            <div>
              <div className="mb-2.5 flex items-center gap-2">
                <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  主流开源权重阵营
                </span>
                <span className="text-xs text-stone-500">
                  权重开放可私有化/本地部署，API 价格显著低于闭源旗舰
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {snapshot.open_weight_camps.map((camp) => (
                  <div
                    key={camp.id}
                    className={`rounded-xl border p-4 ${
                      camp.is_benchmark
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-stone-200 bg-stone-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-stone-900">{camp.vendor}</span>
                        {camp.is_benchmark && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <CheckCircle2 className="h-3 w-3" />
                            本站实录基准
                          </span>
                        )}
                      </div>
                      <span className="rounded bg-white px-2 py-0.5 text-[10.5px] font-bold text-stone-600 ring-1 ring-stone-200">
                        {camp.family}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span>
                        <span className="text-stone-500">旗舰：</span>
                        <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-emerald-800 ring-1 ring-emerald-200">
                          {camp.flagship}
                        </code>
                      </span>
                      <span>
                        <span className="text-stone-500">主力/轻量：</span>
                        <span className="font-semibold text-stone-800">{camp.workhorse}</span>
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                        上下文 {camp.context_label}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                        {camp.modalities}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                        {camp.billing_modes}
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-stone-600">
                      {camp.positioning}
                    </p>
                    <div className="mt-2.5 border-t border-stone-200/80 pt-2 text-[11px] font-semibold text-stone-700">
                      {camp.price_tier}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Subscription vs API bar */}
            <div className="grid gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs md:grid-cols-2">
              <div>
                <div className="font-extrabold text-amber-950">包月订阅（如 $20/月）怎么理解？</div>
                <p className="mt-1 leading-relaxed text-amber-900/90">
                  本质是「平台补贴 + 滑动时间窗口限额」（例如每 5 小时重置一次额度），适合日常聊天和轻中度使用，用完等冷却或升档。
                </p>
              </div>
              <div>
                <div className="font-extrabold text-amber-950">按量 API（按 Token 计费）怎么理解？</div>
                <p className="mt-1 leading-relaxed text-amber-900/90">
                  无月租、用多少付多少，可自由接入 OpenCode / Pi 或自己写脚本。但多轮 Agent 循环会反复重发历史，所以<strong>缓存与上下文管理直接决定钱包厚度</strong>。
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === 'tools' && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              {snapshot.tool_spectrum.map((item) => (
                <div
                  key={item.level}
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                          {item.level}
                        </span>
                        <h5 className="text-sm font-extrabold text-stone-900">{item.kind}</h5>
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-blue-700 ring-1 ring-blue-200">
                        {item.autonomy}
                      </span>
                    </div>
                    <div className="mt-2.5 text-xs">
                      <span className="font-bold text-stone-700">代表工具：</span>
                      <span className="text-stone-800">{item.examples}</span>
                    </div>
                    <div className="mt-1 text-xs">
                      <span className="font-bold text-stone-700">模型绑定：</span>
                      <span className="text-stone-600">{item.model_binding}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-stone-700">
                      <span className="font-bold text-emerald-700">最适合：</span>
                      {item.best_for}
                    </p>
                  </div>
                  <p className="mt-2 border-t border-stone-200/70 pt-2 text-[11.5px] leading-relaxed text-stone-500">
                    <span className="font-bold text-stone-600">局限：</span>
                    {item.limitation}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                <Layers className="h-3.5 w-3.5 text-blue-600" />
                主流 Coding Harness 快速速览
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {snapshot.harnesses.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5 text-[11.5px]"
                  >
                    <div className="font-bold text-stone-900">{h.name}</div>
                    <div className="mt-0.5 inline-block rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                      {h.style}
                    </div>
                    <p className="mt-1.5 leading-snug text-stone-600">{h.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'benchmark' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs text-stone-600">
              <span>
                本课程全部实验轨迹与 API 账单统一在 <strong>{snapshot.api_gateway.provider}</strong>（
                <code>{snapshot.api_gateway.base_url}</code>）真实录制并脱敏。
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-stone-700 ring-1 ring-stone-200">
                浏览器直连 CORS：{snapshot.cors_browser_direct_supported ? '支持' : '不支持（走离线 Replay）'}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.models.map((m) => (
                <div key={m.id} className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-stone-900">{m.display_name}</span>
                    <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-xs text-stone-700">
                      {m.id}
                    </code>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                      上下文 {(m.context_window / 1024).toFixed(0)}K
                    </span>
                    <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                      模态 {m.input_modalities.join(' + ')}
                    </span>
                    <span className="rounded bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                      思考档 {m.effort_levels.join(' / ')}
                    </span>
                  </div>
                  <div className="mt-2.5 text-xs text-stone-700">
                    实录单价（$/1M）：输入 <strong>${m.pricing_usd_per_1m.input}</strong> · 缓存命中{' '}
                    <strong>${m.pricing_usd_per_1m.cached_input}</strong> · 输出{' '}
                    <strong>${m.pricing_usd_per_1m.output}</strong>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">{m.strengths}</p>
                </div>
              ))}
            </div>
            <p className="text-[11.5px] text-stone-500">{snapshot.snapshot_disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}
