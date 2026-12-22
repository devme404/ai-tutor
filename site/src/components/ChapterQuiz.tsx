import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import type { EpisodeQuizItem } from '../data/courseCatalog.ts';
import { InlineCodeText } from './InlineCodeText.tsx';

export const QUIZ_STORAGE_KEY = 'ai-weekend-manual:quiz-done:v1';
const QUIZ_EVENT = 'ai-manual:quiz-updated';

export function loadQuizDoneSlugs(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function markQuizDoneSlug(slug: string): Record<string, boolean> {
  const prev = loadQuizDoneSlugs();
  const next = { ...prev, [slug]: true };
  try {
    localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage restrictions
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<Record<string, boolean>>(QUIZ_EVENT, { detail: next }));
  }
  return next;
}

export function useQuizDoneSlugs(): Record<string, boolean> {
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>(loadQuizDoneSlugs);

  useEffect(() => {
    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<Record<string, boolean>>).detail;
      setDoneMap(detail && typeof detail === 'object' ? detail : loadQuizDoneSlugs());
    };
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === null || ev.key === QUIZ_STORAGE_KEY) {
        setDoneMap(loadQuizDoneSlugs());
      }
    };
    window.addEventListener(QUIZ_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(QUIZ_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return doneMap;
}

export interface ChapterQuizProps {
  chapterCode: string;
  chapterTitle?: string;
  chapterSlug: string;
  items: EpisodeQuizItem[];
  onAllCorrect?: () => void;
  onNextChapter?: () => void;
  nextLabel?: string;
  variant?: 'modal' | 'inline';
}

export function ChapterQuiz({
  chapterCode,
  chapterTitle,
  chapterSlug,
  items,
  onAllCorrect,
  onNextChapter,
  nextLabel = '下一集 →',
  variant = 'modal',
}: ChapterQuizProps) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const quizDoneMap = useQuizDoneSlugs();
  const passed = Boolean(quizDoneMap[chapterSlug]);

  useEffect(() => {
    setAnswers({});
  }, [chapterSlug]);

  if (items.length === 0) return null;

  const isInline = variant === 'inline';

  const handleSelectOption = (qId: string, optIdx: number) => {
    const nextAnswers = { ...answers, [qId]: optIdx };
    setAnswers(nextAnswers);
    const allAnswered = items.every((q) => nextAnswers[q.id] !== undefined);
    const allCorrect = allAnswered && items.every((q) => nextAnswers[q.id] === q.correctIdx);
    if (allCorrect) {
      markQuizDoneSlug(chapterSlug);
      onAllCorrect?.();
    }
  };

  return (
    <section
      className={
        isInline
          ? 'not-prose mt-10 rounded-2xl border border-stone-200 bg-stone-50/75 p-5 sm:p-6 space-y-4'
          : 'mx-auto max-w-3xl space-y-5 py-2'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
        <div>
          <h3
            className={
              isInline
                ? 'text-sm font-extrabold text-stone-900'
                : 'text-[16px] font-bold text-stone-900'
            }
          >
            {isInline
              ? `${chapterCode} · 本章自测（${items.length} 题）`
              : `${chapterCode}${chapterTitle ? ` · ${chapterTitle}` : ''} 自测`}
          </h3>
          <p className={isInline ? 'mt-0.5 text-xs text-stone-500' : 'mt-0.5 text-[13px] text-stone-500'}>
            {isInline
              ? '全部答对后自动同步至剧场进度并打卡本章已完成。'
              : '全部答对后自动记录本集学习完成状态，并同步至手册进度。'}
          </p>
        </div>
        {passed && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 font-semibold text-emerald-700 ${
              isInline ? 'px-2.5 py-1 text-xs font-bold' : 'px-3 py-1 text-[12px]'
            }`}
          >
            <CheckCircle2 className={isInline ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
            {isInline ? '已通过本章自测' : '已通过本集自测'}
          </span>
        )}
      </div>

      <div className={isInline ? 'space-y-4' : 'space-y-5'}>
        {items.map((q, qIndex) => {
          const selected = answers[q.id];
          const answered = selected !== undefined;
          const isCorrect = selected === q.correctIdx;

          return (
            <div
              key={q.id}
              className={
                isInline
                  ? 'rounded-xl border border-stone-200 bg-white p-4 space-y-2.5'
                  : 'rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3'
              }
            >
              <div
                className={
                  isInline
                    ? 'text-xs sm:text-sm font-bold text-stone-900'
                    : 'text-[14px] font-semibold text-stone-900'
                }
              >
                {qIndex + 1}. <InlineCodeText text={q.question} />
              </div>

              <div className="grid gap-2">
                {q.options.map((opt, optIdx) => {
                  const picked = selected === optIdx;
                  const showRight = answered && optIdx === q.correctIdx;
                  const showWrong = picked && optIdx !== q.correctIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(q.id, optIdx)}
                      className={`rounded-lg border text-left transition-colors ${
                        isInline ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-[13px]'
                      } ${
                        showRight
                          ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-950'
                          : showWrong
                            ? 'border-rose-400 bg-rose-50 text-rose-950'
                            : picked
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : isInline
                                ? 'border-stone-200 bg-stone-50/70 text-stone-800 hover:bg-stone-100'
                                : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-100'
                      }`}
                    >
                      <InlineCodeText
                        text={opt}
                        codeClassName={
                          picked && !showRight && !showWrong
                            ? 'rounded border border-stone-600 bg-stone-800 px-1 py-0.5 font-mono text-[0.88em] text-amber-200'
                            : undefined
                        }
                      />
                    </button>
                  );
                })}
              </div>

              {answered && (
                <div
                  className={`rounded-lg border leading-relaxed ${
                    isInline ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-[13px]'
                  } ${
                    isCorrect
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <strong className="mr-1.5">{isCorrect ? '回答正确：' : '解析：'}</strong>
                  <InlineCodeText text={q.explanation} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {passed && onNextChapter && (
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onNextChapter}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-stone-800"
          >
            {nextLabel}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}
