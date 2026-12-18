import snapshot from '../data/ecosystem-snapshot.json';

export function EcosystemRadar() {
  return (
    <div className="not-prose my-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
        <div>
          <h4 className="text-base font-bold text-stone-900">生态现状快照（解耦数据文件）</h4>
          <p className="text-xs text-stone-500">
            数据源：<code className="text-stone-700">src/data/ecosystem-snapshot.json</code> · 实测校准日期：
            <span className="font-semibold text-stone-800"> {snapshot.recorded_at}</span>
          </p>
        </div>
        <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">
          浏览器直连 CORS：{snapshot.cors_browser_direct_supported ? '支持' : '不支持（走全量 Replay）'}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {snapshot.models.map((m) => (
          <div key={m.id} className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-stone-900">{m.display_name}</span>
              <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-xs text-stone-700">{m.id}</code>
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
            <div className="mt-2.5 text-xs text-stone-600">
              参考单价（$/1M）：输入 ${m.pricing_usd_per_1m.input} · 缓存命中 ${m.pricing_usd_per_1m.cached_input} · 输出 ${m.pricing_usd_per_1m.output}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-700">{m.strengths}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {snapshot.harnesses.map((h) => (
          <div key={h.id} className="rounded-xl border border-stone-200/80 bg-white p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-900">{h.name}</span>
              <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
                {h.style}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{h.notes}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
