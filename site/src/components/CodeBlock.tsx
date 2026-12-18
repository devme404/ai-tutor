import { Check, Copy, Terminal } from 'lucide-react';
import { useState } from 'react';

interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
  compact?: boolean;
  maxHeightClass?: string;
  wrap?: boolean;
  tone?: 'dark' | 'light';
  showLineNumbers?: boolean;
}

export function CodeBlock({
  code,
  language = 'text',
  title,
  compact = false,
  maxHeightClass,
  wrap = false,
  tone = 'dark',
  showLineNumbers = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions in headless/non-https
    }
  };

  const isDiff = language === 'diff';
  const isLight = tone === 'light';
  const cleanCode = code.replace(/\n$/, '');
  const lines = cleanCode.split('\n');

  return (
    <div
      className={`not-prose my-3 min-w-0 overflow-hidden rounded-xl border shadow-xs ${
        isLight ? 'border-stone-200 bg-stone-50/90' : 'border-zinc-800 bg-zinc-950'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-3 py-1.5 text-[11px] ${
          isLight
            ? 'border-stone-200 bg-stone-100/90 text-stone-600'
            : 'border-zinc-800/90 bg-zinc-900/90 text-zinc-400'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5 font-mono">
          <Terminal className={`h-3 w-3 shrink-0 ${isLight ? 'text-stone-400' : 'text-zinc-500'}`} />
          <span className={`truncate ${title ? 'font-semibold' : 'uppercase tracking-wider'}`}>
            {title || language || 'code'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition ${
            isLight
              ? 'text-stone-600 hover:bg-stone-200/80 hover:text-stone-900'
              : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
          }`}
        >
          {copied ? (
            <>
              <Check className={`h-3 w-3 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
              <span className={isLight ? 'text-emerald-700' : 'text-emerald-400'}>已复制</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>复制</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={`overflow-x-auto font-mono leading-relaxed ${
          isLight ? 'text-stone-800' : 'text-zinc-100'
        } ${wrap ? 'whitespace-pre-wrap break-words' : ''} ${
          compact ? 'p-3 text-[11.5px]' : 'p-3.5 text-[12.5px]'
        } ${maxHeightClass ?? ''}`}
      >
        <code>
          {isDiff
            ? lines.map((line, i) => {
                const cls = line.startsWith('+')
                  ? isLight
                    ? 'block border-l-2 border-emerald-500 bg-emerald-50 text-emerald-950 -mx-3 px-2.5'
                    : 'block bg-emerald-500/15 text-emerald-300 -mx-3.5 px-3.5'
                  : line.startsWith('-')
                    ? isLight
                      ? 'block border-l-2 border-rose-400 bg-rose-50 text-rose-900 -mx-3 px-2.5'
                      : 'block bg-rose-500/15 text-rose-300 -mx-3.5 px-3.5'
                    : line.startsWith('@@')
                      ? isLight
                        ? 'block text-sky-700 font-semibold'
                        : 'block text-sky-300'
                      : 'block';
                return (
                  <span key={i} className={cls}>
                    {showLineNumbers && (
                      <span
                        className={`mr-3 inline-block w-6 select-none text-right text-[10px] ${
                          isLight ? 'text-stone-400' : 'text-zinc-600'
                        }`}
                      >
                        {i + 1}
                      </span>
                    )}
                    {line || ' '}
                  </span>
                );
              })
            : showLineNumbers
              ? lines.map((line, i) => (
                  <span key={i} className="block">
                    <span
                      className={`mr-3 inline-block w-7 select-none text-right text-[10px] ${
                        isLight ? 'text-stone-400' : 'text-zinc-600'
                      }`}
                    >
                      {i + 1}
                    </span>
                    {line || ' '}
                  </span>
                ))
              : cleanCode}
        </code>
      </pre>
    </div>
  );
}
