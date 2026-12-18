import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from './CodeBlock.tsx';

interface RichMarkdownProps {
  content: string;
  compact?: boolean;
}

export function RichMarkdown({ content, compact = true }: RichMarkdownProps) {
  return (
    <div
      className={`not-prose text-stone-800 ${
        compact ? 'text-xs leading-relaxed' : 'text-sm leading-relaxed'
      }`}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h4 className="mt-2 mb-1.5 text-sm font-extrabold text-stone-900">{children}</h4>
          ),
          h2: ({ children }) => (
            <h4 className="mt-2.5 mb-1.5 text-xs font-extrabold text-stone-900">{children}</h4>
          ),
          h3: ({ children }) => (
            <h5 className="mt-2 mb-1 text-xs font-bold text-stone-900">{children}</h5>
          ),
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-4">{children}</ul>,
          ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-4">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-bold text-stone-950">{children}</strong>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-sky-400 bg-sky-50/70 px-2.5 py-1 text-sky-950">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-stone-200">
              <table className="w-full border-collapse text-left text-[11px]">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-stone-200 bg-stone-100 px-2 py-1 font-bold text-stone-900">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-stone-100 px-2 py-1 text-stone-700">{children}</td>
          ),
          code: ({ className, children, ...rest }) => {
            const raw = String(children ?? '');
            const match = /language-(\w+)/.exec(className || '');
            const isBlock = Boolean(match) || raw.includes('\n');
            if (isBlock) {
              return <CodeBlock code={raw} language={match?.[1] || 'text'} compact />;
            }
            return (
              <code
                {...rest}
                className="rounded border border-stone-200 bg-stone-100 px-1 py-0.5 font-mono text-[11px] text-amber-800"
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
