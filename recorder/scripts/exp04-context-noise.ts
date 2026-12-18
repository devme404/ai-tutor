import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

const FILE_A = `// src/billing/discount.ts
export interface CartItem {
  sku: string;
  priceCents: number;
  qty: number;
  category: 'book' | 'electronics' | 'course';
}

export function calcDiscountedTotal(items: CartItem[], couponCode?: string): number {
  const subtotal = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
  if (!couponCode) return subtotal;
  if (couponCode === 'STUDENT20') {
    // 仅对 course 类别打 8 折，其余品类不打折
    const discount = items
      .filter((i) => i.category === 'course')
      .reduce((sum, i) => sum + Math.round(i.priceCents * i.qty * 0.2), 0);
    return subtotal - discount;
  }
  return subtotal;
}`;

const FILE_B = `// src/billing/checkout.ts
import { calcDiscountedTotal, type CartItem } from './discount.ts';

export function buildReceipt(items: CartItem[], coupon?: string) {
  const normalized = coupon ? coupon.trim().toLowerCase() : undefined;
  const totalCents = calcDiscountedTotal(items, normalized);
  return {
    itemCount: items.reduce((n, i) => n + i.qty, 0),
    couponApplied: normalized ?? null,
    totalCents,
  };
}`;

const ERROR_LOG = `FAIL tests/checkout.test.ts
AssertionError: expected 10000 to equal 8000
  at buildReceipt (src/billing/checkout.ts:6:22)
输入: [{ sku: "AI-101", priceCents: 10000, qty: 1, category: "course" }], coupon="  STUDENT20 "`;

function buildNoiseBlock(): string {
  const npmWarnings: string[] = [];
  for (let i = 1; i <= 90; i++) {
    npmWarnings.push(
      `npm warn deprecated @legacy/pkg-${i}@1.${i}.4: This package is no longer maintained; please migrate to @modern/core-${i} before Node 24.`,
    );
  }
  const fakeHistory = `
[旧失败尝试 #1] 2026-12-15: 之前怀疑 calcDiscountedTotal 里 Math.round 精度丢失，改为 Math.floor 后依然报错，还把 discount.ts 第 14 行改坏过一次。
[旧失败尝试 #2] 2026-12-16: 团队成员 A 曾建议把 category === 'course' 改成 'books'，并尝试把 couponCode 改成环境变量配置 CURRENCY_COUPON_MODE=STRICT，导致更多单测失败。
[旧失败尝试 #3] 2026-12-16: 怀疑是 CartItem.qty 类型传成了字符串，在 checkout.ts 里加过一次 parseInt 补丁。

// 无关模块 src/legacy/shipping-calculator.ts
${Array.from({ length: 45 }, (_, k) => `export function calcZone${k}Fee(weightGrams: number, express: boolean) { return Math.ceil(weightGrams / 500) * (${12 + k}) + (express ? 1500 : 0); }`).join('\n')}

// 无关模块 src/legacy/tax-table.ts
${Array.from({ length: 45 }, (_, k) => `export const TAX_RATE_REGION_${k} = { code: "R${k}", rate: ${(0.05 + k * 0.001).toFixed(3)}, includesShipping: ${k % 2 === 0} };`).join('\n')}
`;
  return `${npmWarnings.join('\n')}\n${fakeHistory}`;
}

async function main() {
  console.log('Running Exp 04: Context Noise Dilution...');

  const cleanPrompt = `请定位下面报错的精确根因并只给出最小修改补丁（不超过 10 行代码说明）：\n\n${ERROR_LOG}\n\n${FILE_A}\n\n${FILE_B}`;
  const noise = buildNoiseBlock();
  const noisyPrompt = `以下是终端完整构建日志、历史排查备忘录以及项目中的模块代码，请找出最终为什么测试失败并给出修改方案：\n\n${noise}\n\n${ERROR_LOG}\n\n${FILE_A}\n\n${FILE_B}\n\n补充历史日志：\n${noise.slice(0, 4000)}`;

  console.log('  Running Clean group...');
  const cleanRes = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    max_tokens: 4096,
    messages: [{ role: 'user', content: cleanPrompt }],
  });

  console.log('  Running Noisy group...');
  const noisyRes = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    max_tokens: 4096,
    messages: [{ role: 'user', content: noisyPrompt }],
  });

  console.log(
    `  Clean tokens=${cleanRes.normalized_usage.input_tokens}+${cleanRes.normalized_usage.output_tokens}, Noisy tokens=${noisyRes.normalized_usage.input_tokens}+${noisyRes.normalized_usage.output_tokens}`,
  );

  writeFixture('02-context-noise.json', {
    recorded_at: RECORDED_AT,
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    root_cause_truth:
      'checkout.ts 第 5 行将 coupon 转成 toLowerCase()（变成 "student20"），而 discount.ts 第 12 行精确比对全大写的 "STUDENT20"，导致折扣从未生效。',
    clean_group: {
      label: 'Clean 组：仅 2 个核心文件 + 3 行报错',
      prompt_preview: cleanPrompt,
      output: cleanRes.content,
      raw_usage: cleanRes.raw_usage,
      normalized_usage: cleanRes.normalized_usage,
    },
    noisy_group: {
      label: 'Noisy 组：混入 ~6k tokens 无关 npm 警告、失败历史与冗余模块',
      prompt_char_length: noisyPrompt.length,
      prompt_preview_head: noisyPrompt.slice(0, 1200) + '\n... [中间省略数千字符无关警告与冗余模块] ...',
      output: noisyRes.content,
      raw_usage: noisyRes.raw_usage,
      normalized_usage: noisyRes.normalized_usage,
    },
  });
  console.log('Saved site/src/fixtures/02-context-noise.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
