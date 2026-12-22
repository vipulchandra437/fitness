import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const fontBold = readFileSync(
  "/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf",
).toString("base64");
const fontReg = readFileSync(
  "/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Regular.ttf",
).toString("base64");

const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  @font-face {
    font-family: "Brand";
    src: url("data:font/ttf;base64,${fontBold}") format("truetype");
    font-weight: 700;
    font-style: normal;
  }
  @font-face {
    font-family: "Brand";
    src: url("data:font/ttf;base64,${fontReg}") format("truetype");
    font-weight: 400;
    font-style: normal;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0e1210; }
  .card {
    width: 1200px;
    height: 630px;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background:
      radial-gradient(560px 420px at 50% 40%, rgba(214,242,92,0.11), transparent 70%),
      radial-gradient(280px 240px at 50% 38%, rgba(255,122,69,0.20), transparent 68%),
      #0e1210;
  }
  .grain {
    position: absolute;
    inset: 0;
    width: 1200px;
    height: 630px;
    pointer-events: none;
    opacity: 0.18;
    mix-blend-mode: overlay;
  }
  .lockup {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .emblem { width: 228px; height: 228px; }
  .dash {
    width: 36px;
    height: 3px;
    border-radius: 2px;
    background: #d6f25c;
    margin: 6px 0 22px;
  }
  h1 {
    margin: 0;
    font-family: Brand, "Liberation Sans Narrow", sans-serif;
    font-weight: 700;
    font-size: 146px;
    line-height: 0.88;
    letter-spacing: -0.035em;
    color: #f4f6f1;
  }
  .tag {
    margin: 16px 0 0;
    font-family: Brand, "Liberation Sans Narrow", sans-serif;
    font-weight: 400;
    font-size: 26px;
    line-height: 1;
    letter-spacing: 0.22em;
    color: #d6f25c;
  }
</style>
</head>
<body>
  <div class="card">
    <svg class="grain" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <filter id="n">
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" stitchTiles="stitch"/>
      </filter>
      <rect width="100%" height="100%" filter="url(#n)"/>
    </svg>
    <div class="lockup">
      <svg class="emblem" viewBox="0 0 228 228" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="114" cy="114" r="102" fill="none" stroke="#d6f25c" stroke-opacity="0.22" stroke-width="3"/>
        <circle cx="114" cy="114" r="102" fill="none" stroke="#d6f25c" stroke-width="3.5" stroke-linecap="round"
          stroke-dasharray="430 641" transform="rotate(-90 114 114)"/>
        <g transform="translate(114 116) scale(1.42) translate(-48 -62)">
          <path fill="#ff7a45" d="M48 2C54 24 72 38 80 60C88 82 90 98 80 112C70 124 58 124 48 124C38 124 26 124 16 112C6 98 8 82 16 60C24 38 42 24 48 2Z"/>
          <path fill="#d6f25c" d="M48 52C52 68 64 78 66 92C68 106 58 114 48 114C38 114 28 106 30 92C32 78 44 68 48 52Z"/>
        </g>
      </svg>
      <div class="dash"></div>
      <h1 id="title">Consistency</h1>
      <p class="tag" id="tag">Keep the streak</p>
    </div>
  </div>
</body>
</html>`;

writeFileSync("/workspace/.grok/og-card.html", html);

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 2,
});
await page.goto("file:///workspace/.grok/og-card.html", { waitUntil: "networkidle" });
await page.evaluate(async () => { await document.fonts.ready; });
const metrics = await page.evaluate(() => {
  const t = document.getElementById("title").getBoundingClientRect();
  const g = document.getElementById("tag").getBoundingClientRect();
  const card = document.querySelector(".card").getBoundingClientRect();
  return {
    title: { x: t.x, y: t.y, w: t.width, h: t.height, text: document.getElementById("title").textContent },
    tag: { x: g.x, y: g.y, w: g.width, h: g.height, text: document.getElementById("tag").textContent },
    card: { w: card.width, h: card.height },
  };
});
console.log(JSON.stringify(metrics, null, 2));
await page.screenshot({ path: "/workspace/.grok/og-raw.png", type: "png" });

const fav = await browser.newPage({
  viewport: { width: 64, height: 64 },
  deviceScaleFactor: 4,
});
await fav.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#f4f6f1">
<img src="file:///workspace/public/favicon.svg" width="64" height="64"/>
</body></html>`, { waitUntil: "networkidle" });
await fav.screenshot({ path: "/workspace/.grok/favicon-64.png", type: "png" });

const fav16 = await browser.newPage({
  viewport: { width: 16, height: 16 },
  deviceScaleFactor: 8,
});
await fav16.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#fff">
<img src="file:///workspace/public/favicon.svg" width="16" height="16"/>
</body></html>`, { waitUntil: "networkidle" });
await fav16.screenshot({ path: "/workspace/.grok/favicon-16.png", type: "png" });

await browser.close();
