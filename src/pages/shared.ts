export const sharedStyles = `
:root {
  --ink: #14201a;
  --moss: #1f6b4a;
  --leaf: #2f9e6f;
  --mist: #e8f2ec;
  --paper: #f7faf8;
  --sand: #d7e4dc;
  --warn: #9a3412;
  --shadow: rgba(20, 32, 26, 0.18);
  --font-display: "Fraunces", "Iowan Old Style", Georgia, serif;
  --font-body: "Sora", "Avenir Next", "Segoe UI", sans-serif;
}

* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; }
body {
  color: var(--ink);
  font-family: var(--font-body);
  background:
    radial-gradient(1200px 700px at 12% -10%, rgba(47, 158, 111, 0.28), transparent 55%),
    radial-gradient(900px 600px at 100% 0%, rgba(20, 32, 26, 0.16), transparent 50%),
    linear-gradient(160deg, #f4faf6 0%, #e7f0ea 42%, #dfeae3 100%);
  background-attachment: fixed;
}

body::before {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  opacity: 0.35;
  background-image:
    linear-gradient(rgba(20, 32, 26, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(20, 32, 26, 0.035) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: radial-gradient(circle at center, black 35%, transparent 85%);
}

a { color: inherit; }
button, .btn {
  font: inherit;
  cursor: pointer;
  border: 0;
}

.shell {
  position: relative;
  z-index: 1;
  width: min(1080px, calc(100% - 2rem));
  margin: 0 auto;
}

@keyframes rise-in {
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes drift {
  from { transform: translate3d(0, 0, 0) scale(1); }
  to { transform: translate3d(12px, -10px, 0) scale(1.04); }
}
`;

export const fontLinks = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Sora:wght@400;500;600&display=swap" rel="stylesheet" />
`;
