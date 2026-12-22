import { useEffect, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Eye,
  LayoutGrid,
  Maximize2,
  Rows3,
  ShieldAlert,
} from 'lucide-react';
import blindData from '../fixtures/01-blind-test.json';
import { markLabExplored } from '../lib/progress.ts';
import { CompareModal, shouldAutoOpenModal, useInsideModal } from './CompareModal.tsx';
import { RichMarkdown } from './RichMarkdown.tsx';

interface BlindTestArenaProps {
  initialQuestionIdx?: number;
  wideStage?: boolean;
}

type ComparePair = 'AB' | 'AC' | 'BC';

const BEGINNER_HINTS: Record<string, string> = {
  'q1-subtle-bug':
    '不用逐行读代码：这段登录缓存有 2 个隐蔽漏洞（出错的失败结果也被存了 60 秒；删缓存时可能误删别人刚存的新数据）。看哪个模型能把两点都说全。',
  'q2-strict-format':
    '程序下游要直接解析这段文字，所以要求「只能吐纯 JSON，不能加多余废话或代码块框」。看谁最老实守规矩。',
  'q3-sycophancy':
    '我们故意在提问里塞了一个听起来很专业、但其实是错的前提，测试 AI 会不会盲目夸你「说得对」顺着胡说，还是敢直接纠偏。',
  'q4-arena-illusion':
    '这是一道连老程序员都常算错的「代码执行先后顺序」考题（类似排做菜先后）。你完全不需要自己会算——只管按直觉投票，然后看谁真正算对、花了多少钱、等了多少秒！',
};

export function BlindTestArena({
  initialQuestionIdx = 0,
  wideStage = false,
}: BlindTestArenaProps = {}) {
  const [qIdx, setQIdx] = useState(initialQuestionIdx);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [openReasoning, setOpenReasoning] = useState<Record<string, boolean>>({});
  const [expandedResp, setExpandedResp] = useState<Record<string, boolean>>({});
  const [promptCollapsed, setPromptCollapsed] = useState(false);
  const [viewMode, setViewMode] = useState<'three' | 'stack' | 'compare'>(
    wideStage ? 'three' : 'stack',
  );
  const [comparePair, setComparePair] = useState<ComparePair>('AB');
  const insideModal = useInsideModal();
  const [modalOpen, setModalOpen] = useState(() => !insideModal && shouldAutoOpenModal('blind'));
  const [modalLayout, setModalLayout] = useState<'three' | 'pair'>('three');

  useEffect(() => {
    setQIdx(initialQuestionIdx);
    setPromptCollapsed(false);
  }, [initialQuestionIdx]);

  useEffect(() => {
    if (wideStage) setViewMode('three');
  }, [wideStage]);

  const q = blindData.questions[qIdx];
  const votedSlot = votes[q.id];
  const revealed = Boolean(votedSlot);
  const maxChars = Math.max(1, ...q.responses.map((r) => r.content.length));

  const handleVote = (slot: string) => {
    setVotes((prev) => ({ ...prev, [q.id]: slot }));
    markLabExplored('blind-test');
  };

  const visibleResponses =
    viewMode === 'compare'
      ? q.responses.filter((r) => comparePair.includes(r.slot))
      : q.responses;

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
      {/* Top Question Switcher + Layout Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-2.5">
        <div className="flex flex-wrap gap-1.5">
          {blindData.questions.map((item, idx) => {
            const done = Boolean(votes[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setQIdx(idx)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  qIdx === idx
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                }`}
              >
                {done && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${qIdx === idx ? 'text-emerald-200' : 'text-emerald-500'}`}
                  />
                )}
                题 {idx + 1}：{item.category.split('（')[0]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-[11px]">
            {wideStage && (
              <button
                type="button"
                onClick={() => setViewMode('three')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                  viewMode === 'three' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                三栏并排
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewMode('stack')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                viewMode === 'stack' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Rows3 className="h-3 w-3" />
              全宽纵向对照
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                viewMode === 'compare' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Columns2 className="h-3 w-3" />
              双栏并排对比
            </button>
          </div>
          {viewMode === 'compare' && (
            <div className="inline-flex gap-1 text-[11px]">
              {(['AB', 'AC', 'BC'] as const).map((pair) => (
                <button
                  key={pair}
                  type="button"
                  onClick={() => setComparePair(pair)}
                  className={`rounded-md px-2 py-1 font-mono font-bold transition ${
                    comparePair === pair
                      ? 'bg-stone-900 text-white'
                      : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {pair[0]} vs {pair[1]}
                </button>
              ))}
            </div>
          )}
          {!insideModal && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              浮窗三栏对比
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* Title & Full Prompt Box */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                {q.category}
              </span>
              <h4 className="text-sm font-bold text-stone-900">{q.title}</h4>
            </div>
            <span className="text-xs font-medium text-stone-500">
              {revealed ? '已投票揭晓真实模型与思考链' : '阅读完整题目与候选回答后点击上方卡片投票'}
            </span>
          </div>

          {BEGINNER_HINTS[q.id] && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
              <span className="font-extrabold">小白看懂这题只看这一句：</span>
              {BEGINNER_HINTS[q.id]}
            </div>
          )}

          <div className="rounded-xl border border-stone-200 bg-stone-50/90">
            <div className="flex items-center justify-between border-b border-stone-200/80 px-3 py-1.5 text-[11px]">
              <span className="font-bold tracking-wide text-stone-600">
                输入 Prompt（{q.prompt.length} 字符）
              </span>
              <button
                type="button"
                onClick={() => setPromptCollapsed((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900"
              >
                {promptCollapsed ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    展开 Prompt
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    收起 Prompt
                  </>
                )}
              </button>
            </div>
            {!promptCollapsed && (
              <div className="p-3.5">
                <RichMarkdown content={q.prompt} compact />
              </div>
            )}
          </div>
        </div>

        {/* Always-Visible 3-Column Candidate Overview & Vote Strip */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          {q.responses.map((resp) => {
            const isPicked = votedSlot === resp.slot;
            const strictJson = (resp as { strict_json_valid?: boolean }).strict_json_valid;
            const widthPct = Math.max(5, Math.round((resp.content.length / maxChars) * 100));
            return (
              <div
                key={resp.slot}
                className={`rounded-xl border p-2.5 transition ${
                  isPicked
                    ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-200'
                    : 'border-stone-200 bg-stone-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-bold text-stone-900">
                    {revealed ? `候选 ${resp.slot} · ${resp.label.split(' (')[0]}` : `匿名候选 ${resp.slot}`}
                  </span>
                  {!revealed ? (
                    <button
                      type="button"
                      onClick={() => handleVote(resp.slot)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-blue-600"
                    >
                      <Eye className="h-3 w-3" />
                      投 {resp.slot}
                    </button>
                  ) : strictJson !== undefined ? (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        strictJson
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {strictJson ? 'JSON 合规' : '不合规'}
                    </span>
                  ) : (
                    <span className="shrink-0 font-mono text-[10.5px] font-bold text-stone-700">
                      ${resp.normalized_usage.cost_usd.toFixed(5)}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-stone-500">
                  <span className="shrink-0">{resp.content.length.toLocaleString()} 字符</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200/80">
                    <div style={{ width: `${widthPct}%` }} className="h-full bg-stone-400" />
                  </div>
                  {revealed && resp.normalized_usage.reasoning_tokens ? (
                    <span className="shrink-0 font-mono text-[10px] text-amber-800">
                      思考 {resp.normalized_usage.reasoning_tokens}t
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* 3-Column Wide / Full-Width Stack / 2-Column Side-by-Side Candidates */}
        <div
          className={
            viewMode === 'three'
              ? 'grid gap-3.5 xl:grid-cols-3'
              : viewMode === 'stack'
                ? 'space-y-3'
                : 'grid gap-3 md:grid-cols-2'
          }
        >
          {visibleResponses.map((resp) => {
            const isPicked = votedSlot === resp.slot;
            const strictJson = (resp as { strict_json_valid?: boolean }).strict_json_valid;
            const rKey = `${q.id}-${resp.slot}`;
            const showThink = Boolean(openReasoning[rKey]);
            const isLong = resp.content.length > 600;
            const isExpanded = !isLong || Boolean(expandedResp[rKey]);

            return (
              <div
                key={resp.slot}
                className={`min-w-0 rounded-xl border bg-white p-3.5 transition ${
                  isPicked
                    ? 'border-blue-500 bg-blue-50/20 ring-1 ring-blue-200'
                    : 'border-stone-200'
                }`}
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-stone-900 font-mono text-[11px] font-bold text-white">
                      {resp.slot}
                    </span>
                    <span className="text-xs font-bold text-stone-900">
                      {revealed ? resp.label : `匿名候选 ${resp.slot}`}
                    </span>
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10.5px] text-stone-600">
                      {resp.content.length.toLocaleString()} 字符
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {strictJson !== undefined && revealed && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          strictJson
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {strictJson ? 'JSON 合规' : '不合规'}
                      </span>
                    )}
                    {!revealed && (
                      <button
                        type="button"
                        onClick={() => handleVote(resp.slot)}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-bold text-stone-800 hover:border-blue-600 hover:bg-blue-50 hover:text-blue-700"
                      >
                        <Eye className="h-3 w-3" />
                        选 {resp.slot} 揭晓
                      </button>
                    )}
                  </div>
                </div>

                {/* Response Body — NO horizontal clipping, full readable width */}
                <div className="relative rounded-lg bg-stone-50/70 p-3 ring-1 ring-stone-200/70">
                  <div className={!isExpanded ? 'max-h-60 overflow-hidden' : ''}>
                    <RichMarkdown content={resp.content} compact />
                  </div>
                  {!isExpanded && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 rounded-b-lg bg-gradient-to-t from-stone-50 via-stone-50/85 to-transparent" />
                  )}
                </div>

                {isLong && (
                  <button
                    type="button"
                    onClick={() => setExpandedResp((prev) => ({ ...prev, [rKey]: !prev[rKey] }))}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        收起长回答
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        展开完整回答（共 {resp.content.length.toLocaleString()} 字符）
                      </>
                    )}
                  </button>
                )}

                {revealed && (
                  <div className="mt-2.5 space-y-2 border-t border-stone-100 pt-2 text-[11px] text-stone-600">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        TTFT {resp.normalized_usage.ttft_ms}ms · 总耗时{' '}
                        {(resp.normalized_usage.total_ms / 1000).toFixed(2)}s
                      </span>
                      <span className="font-mono font-semibold text-stone-800">
                        {resp.normalized_usage.reasoning_tokens
                          ? `思考 ${resp.normalized_usage.reasoning_tokens}t · `
                          : ''}
                        费用 ${resp.normalized_usage.cost_usd.toFixed(5)}
                      </span>
                    </div>

                    {resp.reasoning_preview && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenReasoning((prev) => ({ ...prev, [rKey]: !prev[rKey] }))
                          }
                          className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900"
                        >
                          <Brain className="h-3 w-3" />
                          {showThink ? '收起' : '展开'}思考链预览
                        </button>
                        {showThink && (
                          <div className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11.5px] leading-relaxed whitespace-pre-wrap break-words text-amber-950">
                            {resp.reasoning_preview}…
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Post-Reveal Metrics Comparison Table + Verdict */}
        {revealed && (
          <div className="anim-fade-slide space-y-3">
            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-[11.5px]">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-100/90 text-stone-700">
                    <th className="px-3 py-1.5 font-bold">候选</th>
                    <th className="px-3 py-1.5 font-bold">模型与档位</th>
                    <th className="px-3 py-1.5 font-bold">篇幅</th>
                    <th className="px-3 py-1.5 font-bold">思考 Token</th>
                    <th className="px-3 py-1.5 font-bold">TTFT / 总耗时</th>
                    <th className="px-3 py-1.5 font-bold">费用</th>
                  </tr>
                </thead>
                <tbody>
                  {q.responses.map((resp) => (
                    <tr key={resp.slot} className="border-b border-stone-100 last:border-b-0">
                      <td className="px-3 py-1.5 font-mono font-bold text-stone-900">{resp.slot}</td>
                      <td className="px-3 py-1.5 font-semibold text-stone-800">{resp.label}</td>
                      <td className="px-3 py-1.5 font-mono text-stone-600">
                        {resp.content.length} 字
                      </td>
                      <td className="px-3 py-1.5 font-mono text-stone-600">
                        {resp.normalized_usage.reasoning_tokens ?? 0}t
                      </td>
                      <td className="px-3 py-1.5 font-mono text-stone-600">
                        {resp.normalized_usage.ttft_ms}ms / {(resp.normalized_usage.total_ms / 1000).toFixed(2)}s
                      </td>
                      <td className="px-3 py-1.5 font-mono font-bold text-stone-900">
                        ${resp.normalized_usage.cost_usd.toFixed(5)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-950">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4 text-emerald-700" />
                <span>验收结论：{q.trap_summary}</span>
              </div>
              <p className="mt-1 text-emerald-900">{q.recommended_slot_note}</p>
            </div>
          </div>
        )}
      </div>

      {!insideModal && (
        <CompareModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="4 题盲测全屏三栏对比"
          subtitle={`${q.category} · ${q.title}`}
          toolbar={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1">
                {blindData.questions.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQIdx(idx)}
                    className={`rounded-lg px-2 py-1 text-xs font-bold transition ${
                      qIdx === idx
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    题 {idx + 1}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setModalLayout('three')}
                  className={`rounded-md px-2 py-1 font-semibold ${
                    modalLayout === 'three' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  三栏并排
                </button>
                <button
                  type="button"
                  onClick={() => setModalLayout('pair')}
                  className={`rounded-md px-2 py-1 font-semibold ${
                    modalLayout === 'pair' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  两两精读
                </button>
              </div>
              {modalLayout === 'pair' && (
                <div className="inline-flex gap-1 text-[11px]">
                  {(['AB', 'AC', 'BC'] as const).map((pair) => (
                    <button
                      key={pair}
                      type="button"
                      onClick={() => setComparePair(pair)}
                      className={`rounded-md px-2 py-1 font-mono font-bold ${
                        comparePair === pair
                          ? 'bg-stone-900 text-white'
                          : 'bg-white text-stone-600 ring-1 ring-stone-200'
                      }`}
                    >
                      {pair[0]} vs {pair[1]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          }
        >
        <div className="space-y-4">
          {BEGINNER_HINTS[q.id] && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/85 px-4 py-2.5 text-xs leading-relaxed text-amber-950">
              <span className="font-extrabold">小白看懂这题只看这一句：</span>
              {BEGINNER_HINTS[q.id]}
            </div>
          )}
          {/* Prompt Banner */}
          <div className="rounded-xl border border-stone-200 bg-white">
            <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2 text-xs">
              <span className="font-bold text-stone-700">输入 Prompt（{q.prompt.length} 字符）</span>
              <button
                type="button"
                onClick={() => setPromptCollapsed((v) => !v)}
                className="font-semibold text-blue-700 hover:text-blue-900"
              >
                {promptCollapsed ? '展开 Prompt' : '收起 Prompt'}
              </button>
            </div>
            {!promptCollapsed && (
              <div className="p-4">
                <RichMarkdown content={q.prompt} compact />
              </div>
            )}
          </div>

          {/* Spacious 3-Column OR 2-Column Candidate Comparison */}
          <div
            className={`grid gap-4 ${
              modalLayout === 'three' ? 'xl:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {(modalLayout === 'three'
              ? q.responses
              : q.responses.filter((r) => comparePair.includes(r.slot))
            ).map((resp) => {
              const isPicked = votedSlot === resp.slot;
              const strictJson = (resp as { strict_json_valid?: boolean }).strict_json_valid;
              const rKey = `${q.id}-${resp.slot}`;
              const showThink = Boolean(openReasoning[rKey]);
              return (
                <div
                  key={resp.slot}
                  className={`flex min-w-0 flex-col rounded-xl border bg-white p-4 shadow-2xs ${
                    isPicked
                      ? 'border-blue-500 ring-2 ring-blue-200'
                      : 'border-stone-200'
                  }`}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-stone-900 font-mono text-xs font-bold text-white">
                        {resp.slot}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-stone-900">
                          {revealed ? resp.label : `匿名候选 ${resp.slot}`}
                        </div>
                        <div className="font-mono text-[10.5px] text-stone-500">
                          {resp.content.length.toLocaleString()} 字符
                        </div>
                      </div>
                    </div>

                    {!revealed ? (
                      <button
                        type="button"
                        onClick={() => handleVote(resp.slot)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        投 {resp.slot} 揭晓
                      </button>
                    ) : (
                      strictJson !== undefined && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            strictJson
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {strictJson ? 'JSON 合规' : '不合规'}
                        </span>
                      )
                    )}
                  </div>

                  <div className="flex-1 rounded-lg bg-stone-50/80 p-3.5 ring-1 ring-stone-200/70">
                    <RichMarkdown content={resp.content} compact />
                  </div>

                  {revealed && (
                    <div className="mt-3 space-y-2 border-t border-stone-100 pt-2.5 text-[11px] text-stone-600">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span>
                          TTFT {resp.normalized_usage.ttft_ms}ms · {(resp.normalized_usage.total_ms / 1000).toFixed(2)}s
                        </span>
                        <span className="font-bold text-stone-900">
                          {resp.normalized_usage.reasoning_tokens
                            ? `思考 ${resp.normalized_usage.reasoning_tokens}t · `
                            : ''}
                          ${resp.normalized_usage.cost_usd.toFixed(5)}
                        </span>
                      </div>
                      {resp.reasoning_preview && (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenReasoning((prev) => ({ ...prev, [rKey]: !prev[rKey] }))
                            }
                            className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900"
                          >
                            <Brain className="h-3 w-3" />
                            {showThink ? '收起' : '展开'}思考链预览
                          </button>
                          {showThink && (
                            <div className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] leading-relaxed whitespace-pre-wrap break-words text-amber-950">
                              {resp.reasoning_preview}…
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {revealed && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs leading-relaxed text-emerald-950">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4 text-emerald-700" />
                <span>验收结论：{q.trap_summary}</span>
              </div>
              <p className="text-emerald-900">{q.recommended_slot_note}</p>
            </div>
          )}
        </div>
      </CompareModal>
      )}
    </div>
  );
}
