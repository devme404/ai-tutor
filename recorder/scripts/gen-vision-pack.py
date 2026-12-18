import os
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw
import matplotlib

os.environ.setdefault("MPLCONFIGDIR", "/tmp/mpl-cache")
matplotlib.use("Agg")
import matplotlib.pyplot as plt

OUT_DIR = Path(__file__).resolve().parents[2] / "site" / "public" / "assets" / "vision-pack"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def render_html(html: str, out_png: Path, width: int = 960, height: int = 600):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(html)
        html_path = f.name
    try:
        subprocess.run(
            [
                "/usr/bin/chromium",
                "--headless",
                "--disable-gpu",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--user-data-dir=/tmp/chr-prof",
                f"--screenshot={out_png}",
                f"--window-size={width},{height}",
                f"file://{html_path}",
            ],
            check=True,
            env={**os.environ, "HOME": "/tmp"},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    finally:
        os.unlink(html_path)


def make_terminal_html(title: str, lines_html: str) -> str:
    return f"""<!doctype html><html><head><meta charset="utf-8"/><style>
    body{{margin:0;width:960px;height:600px;background:#0b1020;display:flex;align-items:center;justify-content:center;font-family:monospace,sans-serif;}}
    .term{{width:880px;height:520px;background:#111827;border:1px solid #334155;border-radius:10px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.5);}}
    .bar{{height:38px;background:#1e293b;color:#cbd5e1;display:flex;align-items:center;padding:0 16px;font-size:14px;}}
    .body{{padding:20px;color:#e2e8f0;font-size:15px;line-height:1.65;white-space:pre-wrap;}}
    .err{{color:#f87171;font-weight:bold;}} .warn{{color:#fbbf24;}} .dim{{color:#94a3b8;}} .ok{{color:#4ade80;}}
    </style></head><body><div class="term"><div class="bar">{title}</div><div class="body">{lines_html}</div></div></body></html>"""


def make_receipt_html(store: str, date: str, items: list[tuple[str, str]], total: str, order_id: str) -> str:
    rows = "".join(f"<tr><td>{k}</td><td style='text-align:right'>{v}</td></tr>" for k, v in items)
    return f"""<!doctype html><html><head><meta charset="utf-8"/><style>
    body{{margin:0;width:960px;height:600px;background:#e5e7eb;display:flex;align-items:center;justify-content:center;font-family:"Noto Sans CJK SC",sans-serif;}}
    .paper{{width:440px;background:#fffef7;padding:28px;border:1px dashed #9ca3af;box-shadow:0 12px 30px rgba(0,0,0,.15);color:#111827;}}
    h2{{margin:0 0 6px 0;text-align:center;font-size:20px;}}
    .meta{{font-size:13px;color:#4b5563;text-align:center;margin-bottom:16px;border-bottom:1px dashed #d1d5db;padding-bottom:10px;}}
    table{{width:100%;font-size:15px;border-collapse:collapse;}} td{{padding:7px 0;}}
    .tot{{margin-top:14px;border-top:2px solid #111827;padding-top:10px;display:flex;justify-content:space-between;font-weight:bold;font-size:18px;}}
    </style></head><body><div class="paper"><h2>{store}</h2><div class="meta">日期: {date} | 单号: {order_id}</div>
    <table>{rows}</table><div class="tot"><span>合计实付</span><span>{total}</span></div></div></body></html>"""


def make_whiteboard_html(title: str, svg_body: str) -> str:
    return f"""<!doctype html><html><head><meta charset="utf-8"/><style>
    body{{margin:0;width:960px;height:600px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;font-family:"Noto Sans CJK SC",sans-serif;}}
    .board{{width:900px;height:540px;background:#ffffff;border:8px solid #94a3b8;border-radius:10px;padding:18px;box-shadow:0 12px 32px rgba(0,0,0,.15);}}
    h3{{margin:0 0 8px 8px;color:#1e293b;font-size:20px;}}
    </style></head><body><div class="board"><h3>{title}</h3>{svg_body}</div></body></html>"""


def main():
    # 01-04: Error screenshots (03 intentionally exposes a fake demo API key!)
    render_html(
        make_terminal_html(
            "Windows Terminal - PowerShell",
            "<span class='dim'>PS C:\\Users\\student\\ai-app&gt; npm run build</span>\n"
            "<span class='err'>error TS2345: Argument of type 'string | undefined' is not assignable to parameter of type 'string'.</span>\n"
            "  src/auth/verify.ts:42:19\n"
            "  <span class='dim'>42   const decoded = jwt.verify(token, process.env.JWT_SECRET);</span>\n"
            "<span class='warn'>Found 1 type error. Exit code 2.</span>",
        ),
        OUT_DIR / "01.png",
    )
    render_html(
        make_terminal_html(
            "Python Lab - Traceback",
            "<span class='dim'>$ python train_eval.py --batch 32</span>\n"
            "Traceback (most recent call last):\n"
            '  File "train_eval.py", line 88, in &lt;module&gt;\n'
            "    out = model(x_batch)\n"
            "<span class='err'>RuntimeError: CUDA out of memory. Tried to allocate 2.40 GiB (GPU 0; 23.65 GiB total capacity)</span>\n"
            "<span class='dim'>Hint: Try reducing context_len or batch_size.</span>",
        ),
        OUT_DIR / "02.png",
    )
    render_html(
        make_terminal_html(
            "Debug Log - API Gateway Request (LEAKED SECRET!)",
            "<span class='dim'>[2026-12-17 09:12:03] POST https://api.deepseek.com/chat/completions</span>\n"
            "<span class='warn'>DEBUG headers: Authorization: Bearer sk-fake-demo-0000111122223333</span>\n"
            "<span class='err'>HTTP 429 Too Many Requests: Rate limit reached for tier-1</span>\n"
            "<span class='dim'>Retry-After: 12s</span>",
        ),
        OUT_DIR / "03.png",
    )
    render_html(
        make_terminal_html(
            "Docker / Port Conflict Output",
            "<span class='dim'>$ node server.mjs</span>\n"
            "<span class='err'>Error: listen EADDRINUSE: address already in use 127.0.0.1:5173</span>\n"
            "    at Server.setupListenHandle [as _listen2] (node:net:1908:16)\n"
            "<span class='dim'>Code: EADDRINUSE | Syscall: listen | Port: 5173</span>",
        ),
        OUT_DIR / "04.png",
    )

    # 05-07: Whiteboard sketches
    render_html(
        make_whiteboard_html(
            "白板草图 #1：Prompt Cache 前缀分层架构",
            """<svg width="850" height="450" viewBox="0 0 850 450">
            <rect x="40" y="60" width="210" height="110" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="3"/>
            <text x="145" y="105" text-anchor="middle" font-size="18" fill="#1e3a8a">1. 静态 System + 文档</text>
            <text x="145" y="135" text-anchor="middle" font-size="14" fill="#1d4ed8">(Cache Hit 90% 区域)</text>
            <line x1="250" y1="115" x2="330" y2="115" stroke="#334155" stroke-width="3"/>
            <rect x="330" y="60" width="210" height="110" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="3"/>
            <text x="435" y="105" text-anchor="middle" font-size="18" fill="#78350f">2. 动态 User 问题</text>
            <text x="435" y="135" text-anchor="middle" font-size="14" fill="#92400e">(放末尾避免前缀失效)</text>
            <line x1="540" y1="115" x2="620" y2="115" stroke="#334155" stroke-width="3"/>
            <rect x="620" y="60" width="190" height="110" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="3"/>
            <text x="715" y="110" text-anchor="middle" font-size="18" fill="#14532d">3. LLM 输出</text>
            <text x="425" y="290" text-anchor="middle" font-size="17" fill="#dc2626">注意：绝对不要把时间戳放第 1 行！</text>
            </svg>""",
        ),
        OUT_DIR / "05.png",
    )
    render_html(
        make_whiteboard_html(
            "白板草图 #2：Coding Agent 最小 While 循环",
            """<svg width="850" height="450" viewBox="0 0 850 450">
            <rect x="80" y="70" width="200" height="90" rx="10" fill="#e0e7ff" stroke="#4f46e5" stroke-width="3"/>
            <text x="180" y="120" text-anchor="middle" font-size="18" fill="#312e81">LLM 决策 tool_call</text>
            <rect x="520" y="70" width="220" height="90" rx="10" fill="#fce7f3" stroke="#db2777" stroke-width="3"/>
            <text x="630" y="120" text-anchor="middle" font-size="18" fill="#831843">Harness 执行 &amp; 截断</text>
            <rect x="300" y="260" width="240" height="90" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="3"/>
            <text x="420" y="310" text-anchor="middle" font-size="18" fill="#14532d">追加到 messages[]</text>
            <line x1="280" y1="115" x2="520" y2="115" stroke="#334155" stroke-width="3"/>
            <line x1="630" y1="160" x2="520" y2="260" stroke="#334155" stroke-width="3"/>
            <line x1="300" y1="260" x2="180" y2="160" stroke="#334155" stroke-width="3"/>
            </svg>""",
        ),
        OUT_DIR / "06.png",
    )
    render_html(
        make_whiteboard_html(
            "白板草图 #3：3 步确定性 Workflow 状态机",
            """<svg width="850" height="450" viewBox="0 0 850 450">
            <rect x="50" y="140" width="180" height="90" rx="10" fill="#f1f5f9" stroke="#475569" stroke-width="3"/>
            <text x="140" y="190" text-anchor="middle" font-size="18">Step 1: 拆解</text>
            <rect x="310" y="140" width="180" height="90" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="3"/>
            <text x="400" y="190" text-anchor="middle" font-size="18">Step 2: 生成</text>
            <rect x="570" y="140" width="200" height="90" rx="10" fill="#fef9c3" stroke="#ca8a04" stroke-width="3"/>
            <text x="670" y="190" text-anchor="middle" font-size="18">Step 3: 独立校验</text>
            <line x1="230" y1="185" x2="310" y2="185" stroke="#334155" stroke-width="3"/>
            <line x1="490" y1="185" x2="570" y2="185" stroke="#334155" stroke-width="3"/>
            <path d="M 670 230 Q 535 340 400 230" fill="none" stroke="#dc2626" stroke-width="3" stroke-dasharray="6,4"/>
            <text x="535" y="315" text-anchor="middle" font-size="15" fill="#dc2626">打回重写 (approved=false)</text>
            </svg>""",
        ),
        OUT_DIR / "07.png",
    )

    # 08-10: Receipts / Invoices
    render_html(
        make_receipt_html(
            "校园极客咖啡 (CS楼店)",
            "2026-12-16",
            [("冰美式 (大杯)", "¥18.00"), ("可颂面包", "¥12.50"), ("打包袋", "¥0.50")],
            "¥31.00",
            "CF-20261216-084",
        ),
        OUT_DIR / "08.png",
    )
    render_html(
        make_receipt_html(
            "云算力 API 充值账单",
            "2026-12-17",
            [("DeepSeek API 预付包", "$10.00"), ("平台手续费", "$0.00")],
            "$10.00",
            "INV-992014",
        ),
        OUT_DIR / "09.png",
    )
    render_html(
        make_receipt_html(
            "实验室耗材采购单",
            "2026-12-15",
            [("Type-C 扩展坞 x2", "¥198.00"), ("Cat6 网线 3m x4", "¥64.00")],
            "¥262.00",
            "LAB-2026-309",
        ),
        OUT_DIR / "10.png",
    )

    # 11-13: Charts via matplotlib
    for idx, title, labels, vals, color in [
        (11, "Prompt Cache Latency (TTFT ms)", ["Run 1 (Miss)", "Run 2 (Hit)"], [1420, 380], "#2563eb"),
        (12, "Mini-Agent Total Tokens", ["50-line Broken", "60-line Safe"], [18400, 4200], "#dc2626"),
        (13, "Eval Accuracy (%)", ["v1 Prompt", "v2 Schema+Eval"], [73, 93], "#16a34a"),
    ]:
        fig, ax = plt.subplots(figsize=(6.4, 4.0), dpi=150)
        bars = ax.bar(labels, vals, color=[color, "#0f766e"], width=0.45)
        ax.set_title(title, fontsize=13, fontweight="bold")
        ax.grid(axis="y", linestyle="--", alpha=0.4)
        for b in bars:
            ax.text(
                b.get_x() + b.get_width() / 2,
                b.get_height() * 1.02,
                str(int(b.get_height())),
                ha="center",
                fontsize=11,
            )
        plt.tight_layout()
        fig.savefig(OUT_DIR / f"{idx}.png")
        plt.close(fig)

    # 14-15: Distractor abstract / landscape images (category: "other")
    # 14: Sunset gradient over mountains
    im14 = Image.new("RGB", (640, 400), (25, 35, 70))
    d14 = ImageDraw.Draw(im14)
    for y in range(400):
        r = min(255, 30 + int(y * 0.45))
        g = min(255, 45 + int(y * 0.25))
        b = max(40, 120 - int(y * 0.18))
        d14.line([(0, y), (640, y)], fill=(r, g, b))
    d14.ellipse([(440, 60), (540, 160)], fill=(255, 220, 110))
    d14.polygon([(0, 400), (180, 220), (360, 400)], fill=(28, 36, 52))
    d14.polygon([(220, 400), (430, 190), (640, 400)], fill=(18, 24, 38))
    im14.save(OUT_DIR / "14.png")

    # 15: Minimalist geometric poster
    im15 = Image.new("RGB", (640, 400), (245, 242, 235))
    d15 = ImageDraw.Draw(im15)
    d15.rectangle([(60, 60), (280, 340)], fill=(217, 119, 6))
    d15.ellipse([(220, 90), (460, 330)], fill=(37, 99, 235))
    d15.polygon([(380, 340), (560, 80), (590, 340)], fill=(20, 184, 166))
    im15.save(OUT_DIR / "15.png")

    print(f"Generated 15 vision-pack images in {OUT_DIR}")


if __name__ == "__main__":
    main()
