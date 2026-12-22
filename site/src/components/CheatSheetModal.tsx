import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileSpreadsheet, Printer } from 'lucide-react';
import { CHEAT_SHEET_MARKDOWN, CHEAT_SHEET_SECTIONS } from '../data/courseCatalog.ts';
import { CompareModal } from './CompareModal.tsx';
import { InlineCodeText } from './InlineCodeText.tsx';

interface CheatSheetModalProps {
  open: boolean;
  onClose: () => void;
}

export function CheatSheetModal({ open, onClose }: CheatSheetModalProps) {
  const [copied, setCopied] = useState(false);
  const cleanupPrintModeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupPrintModeRef.current?.();
      cleanupPrintModeRef.current = null;
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(CHEAT_SHEET_MARKDOWN);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePrint = () => {
    cleanupPrintModeRef.current?.();
    document.body.dataset.printMode = 'cheat-sheet';
    const onAfterPrint = () => {
      delete document.body.dataset.printMode;
      window.removeEventListener('afterprint', onAfterPrint);
      cleanupPrintModeRef.current = null;
    };
    window.addEventListener('afterprint', onAfterPrint);
    cleanupPrintModeRef.current = onAfterPrint;
    window.print();
  };

  return (
    <CompareModal
      open={open}
      onClose={onClose}
      title="AI 工程实战 · 一页速查卡 (Cheat-Sheet)"
      subtitle="统一浓缩 EP 01–EP 07 的三层坐标系、核心公式、工具阶梯、模型路由与 30 秒 Diff 安全红线"
      portalClassName="cheat-sheet-print-portal"
      dialogClassName="cheat-sheet-print-dialog"
      toolbar={
        <div className="flex items-center gap-2" data-print-hide="true">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
              copied
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? '已复制 Markdown' : '复制速查卡'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100"
          >
            <Printer className="h-3.5 w-3.5" />
            打印 / 存 PDF
          </button>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {CHEAT_SHEET_SECTIONS.map((sec) => (
          <section
            key={sec.id}
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs"
          >
            <div className="mb-3 flex items-center justify-between border-b border-stone-100 pb-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                <h4 className="text-sm font-black text-stone-900">{sec.title}</h4>
              </div>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-bold text-stone-600">
                {sec.badge}
              </span>
            </div>

            <div className="space-y-2.5">
              {sec.items.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-stone-200/80 bg-stone-50/75 px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-extrabold text-stone-900">{item.label}</span>
                    {item.mono && (
                      <code className="rounded bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        {item.mono}
                      </code>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    <InlineCodeText text={item.detail} />
                  </p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </CompareModal>
  );
}
