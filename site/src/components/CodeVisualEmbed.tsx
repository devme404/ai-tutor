import { useState } from 'react';
import { Code2, ExternalLink, Maximize2, Minimize2 } from 'lucide-react';
import { assetUrl } from '../lib/assets.ts';

export function CodeVisualEmbed() {
  const [expanded, setExpanded] = useState(false);
  const iframeSrc = assetUrl('/assets/05-code-visual.html');

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-bold text-stone-900">
            单文件代码生成交互演示（Zero-CDN HTML + SVG + JS）
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <a
            href={iframeSrc}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            新标签页打开
          </a>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {expanded ? '收起高度' : '放大画布'}
          </button>
        </div>
      </div>
      <div className="bg-slate-950">
        <iframe
          title="Prompt Cache 前缀命中交互演示"
          src={iframeSrc}
          className={`w-full border-0 transition-all ${expanded ? 'h-[760px]' : 'h-[610px]'}`}
        />
      </div>
      <div className="border-t border-stone-200 bg-stone-50 px-4 py-2.5 text-xs text-stone-600">
        由 <code>deepseek-flash</code> 生成并去除 Markdown 包装后作为静态 HTML 挂载，无任何外部 CDN 依赖；拖动「前缀变更位置」滑块可实时观察绿色 Hit 区与橙色 Miss 区的连锁变化。
      </div>
    </div>
  );
}
