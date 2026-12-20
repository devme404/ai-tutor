import { useMemo, useState } from 'react';
import { ArrowRight, FlaskConical, Play, Search } from 'lucide-react';
import { EPISODES } from '../data/courseCatalog.ts';
import { CompareModal } from './CompareModal.tsx';
import { InlineCodeText } from './InlineCodeText.tsx';
import { formatTimecode } from './explainer/motion.ts';

interface SceneIndexModalProps {
  open: boolean;
  onClose: () => void;
  activeSlug: string;
  onSelectTimestamp: (slug: string, timeSec: number) => void;
  onSelectLab: (slug: string, labTabId: string) => void;
}

export function SceneIndexModal({
  open,
  onClose,
  activeSlug,
  onSelectTimestamp,
  onSelectLab,
}: SceneIndexModalProps) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const grouped = useMemo(() => {
    return EPISODES.map((ep) => {
      const matched = ep.chapters.filter((ch) => {
        if (!q) return true;
        const haystack = [
          ep.code,
          ep.title,
          ch.label,
          ch.summary,
          ch.labId,
          ...ch.bullets,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
      return { ep, chapters: matched };
    }).filter((g) => g.chapters.length > 0);
  }, [q]);

  const totalChapters = EPISODES.reduce((sum, ep) => sum + ep.chapters.length, 0);
  const totalMatches = grouped.reduce((sum, g) => sum + g.chapters.length, 0);

  return (
    <CompareModal
      open={open}
      onClose={onClose}
      title="全课程章节与实验索引 (⌘K / Ctrl+K)"
      subtitle="按概念、工具或报错关键词检索 EP 01–EP 07 任意片段与对应动手实验室"
      toolbar={
        <span className="rounded-full bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-bold text-stone-600">
          匹配 {totalMatches} / {totalChapters} 节
        </span>
      }
    >
      <div className="space-y-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            placeholder="搜索关键词，如 KV Cache、Prefix、AGENTS.md、OpenCode、OOM、Eval、Blind Test…"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-4 pl-10 text-xs text-stone-900 shadow-2xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 sm:text-sm"
          />
        </div>

        {grouped.length === 0 ? (
          <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-500">
            未找到匹配「{query}」的小节，请换一个关键词（如 cache、token、diff、json）。
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(({ ep, chapters }) => (
              <section key={ep.slug} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      {ep.code}
                    </span>
                    <h4 className="text-sm font-extrabold text-stone-900">{ep.shortTitle}</h4>
                    <span className="text-xs text-stone-500">
                      {ep.day} · {ep.duration}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-stone-500">{ep.mode}</span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {chapters.map((ch) => {
                    const isCurrentEp = ep.slug === activeSlug;
                    return (
                      <div
                        key={`${ep.slug}-${ch.id}`}
                        className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                          isCurrentEp
                            ? 'border-blue-300 bg-blue-50/40'
                            : 'border-stone-200 bg-white hover:border-blue-400 hover:shadow-xs'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="font-mono font-bold text-blue-700">
                              {formatTimecode(ch.start)} – {formatTimecode(ch.end)}
                            </span>
                            {isCurrentEp && (
                              <span className="rounded-full bg-blue-600 px-1.5 py-0.5 font-bold text-white">
                                当前集
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs leading-snug font-bold text-slate-900">
                            {ch.label}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-stone-600">
                            <InlineCodeText text={ch.summary} />
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTimestamp(ep.slug, ch.start);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800"
                          >
                            <Play className="h-3 w-3" />
                            播放此段
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectLab(ep.slug, ch.labId);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[10.5px] font-bold text-stone-700 hover:bg-blue-100 hover:text-blue-800"
                          >
                            <FlaskConical className="h-3 w-3" />
                            直达实验室
                            <ArrowRight className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </CompareModal>
  );
}
