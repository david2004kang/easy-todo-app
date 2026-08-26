import { escapeHtml } from "../lib/http";
import { fontLinks, sharedStyles } from "./shared";

export function welcomePage(options: {
	error?: string;
	configured: boolean;
}): string {
	const errorBlock = options.error
		? `<p class="error" role="alert">${escapeHtml(options.error)}</p>`
		: "";
	const cta = options.configured
		? `<a class="btn primary" href="/auth/google">使用 Google 登入</a>`
		: `<button class="btn primary" type="button" disabled title="請先設定 GOOGLE_CLIENT_ID 與 GOOGLE_CLIENT_SECRET">Google 登入尚未設定</button>
		   <p class="hint">在 <code>.dev.vars</code> 填入 Google OAuth 憑證後重新啟動 <code>wrangler dev</code>。</p>`;

	return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Verdant — 歡迎</title>
  ${fontLinks}
  <style>
    ${sharedStyles}

    .hero {
      min-height: 100vh;
      display: grid;
      align-items: end;
      padding: 2rem 0 3rem;
    }

    .hero-panel {
      display: grid;
      gap: 1.25rem;
      max-width: 36rem;
      animation: rise-in 700ms ease both;
    }

    .brand {
      font-family: var(--font-display);
      font-size: clamp(3.4rem, 9vw, 5.8rem);
      line-height: 0.92;
      letter-spacing: -0.03em;
      margin: 0;
    }

    .headline {
      margin: 0;
      font-size: clamp(1.15rem, 2.4vw, 1.45rem);
      font-weight: 500;
      max-width: 28ch;
    }

    .lede {
      margin: 0;
      color: rgba(20, 32, 26, 0.72);
      line-height: 1.55;
      max-width: 34ch;
    }

    .cta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.85rem;
      align-items: center;
      margin-top: 0.5rem;
      animation: rise-in 900ms ease both;
    }

    .btn.primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 3rem;
      padding: 0.85rem 1.25rem;
      border-radius: 0.65rem;
      background: var(--ink);
      color: var(--paper);
      text-decoration: none;
      font-weight: 600;
      transition: transform 180ms ease, background 180ms ease;
    }

    .btn.primary:hover:not(:disabled) {
      background: var(--moss);
      transform: translateY(-2px);
    }

    .btn.primary:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .hint, .error {
      margin: 0;
      font-size: 0.92rem;
      line-height: 1.45;
    }

    .hint { color: rgba(20, 32, 26, 0.65); max-width: 40ch; }
    .error {
      color: var(--warn);
      background: rgba(154, 52, 18, 0.08);
      border: 1px solid rgba(154, 52, 18, 0.2);
      border-radius: 0.55rem;
      padding: 0.75rem 0.9rem;
      max-width: 40ch;
    }

    .orb {
      position: fixed;
      right: -8vw;
      top: 8vh;
      width: min(52vw, 480px);
      aspect-ratio: 1;
      border-radius: 42% 58% 55% 45%;
      background:
        linear-gradient(145deg, rgba(47, 158, 111, 0.55), rgba(20, 32, 26, 0.55)),
        radial-gradient(circle at 30% 30%, rgba(255,255,255,0.35), transparent 45%);
      filter: blur(0.2px);
      animation: drift 8s ease-in-out infinite alternate;
      z-index: 0;
    }

    @media (max-width: 720px) {
      .orb { opacity: 0.55; top: auto; bottom: 8vh; }
    }
  </style>
</head>
<body>
  <div class="orb" aria-hidden="true"></div>
  <main class="shell hero">
    <section class="hero-panel">
      <p class="brand">Verdant</p>
      <h1 class="headline">把待辦收斂成一條清楚的路徑。</h1>
      <p class="lede">用 Google 帳號登入後，每位用戶都會有自己的待辦資料庫。</p>
      ${errorBlock}
      <div class="cta-row">${cta}</div>
    </section>
  </main>
</body>
</html>`;
}
