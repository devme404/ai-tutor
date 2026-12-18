import { Fragment } from 'react';

interface InlineCodeTextProps {
  text: string;
  codeClassName?: string;
}

export function InlineCodeText({
  text,
  codeClassName = 'rounded border border-stone-200 bg-stone-100 px-1 py-0.5 font-mono text-[0.88em] text-amber-800',
}: InlineCodeTextProps) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
          return (
            <code key={idx} className={codeClassName}>
              {part.slice(1, -1)}
            </code>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </>
  );
}
