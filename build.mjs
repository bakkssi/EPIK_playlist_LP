// EPIK_playlist_LP build: writes index.html, basic.html and aero.html.
//   node build.mjs
// Every page is self-contained (CSS and JS inlined), so it opens from file://
// and serves as-is from GitHub Pages.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SONGS } from "./src/songs.mjs";
import { buildAnatomy, ISO_CSS, kitScript } from "./src/anatomy/figure.mjs";
import { aeroDeckSvg, DECK } from "./src/aero/deck.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const safe = (js) => js.replace(/<\/(script)/gi, "<\\/$1");
const SHARED = `window.EPIK_SONGS = ${JSON.stringify(SONGS)};\n` + read("src/shared.js");

const head = (title, description, fonts, css) => `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap">
<style>${css}</style>`;

const switcher = (here) => `<nav class="switch" aria-label="디자인 스타일">
  <a href="basic.html"${here === "basic" ? ' aria-current="page"' : ""}>Basic</a>
  <a href="aero.html"${here === "aero" ? ' aria-current="page"' : ""}>Frutiger Aero</a>
</nav>`;

const panel = `<div data-epik="filters" id="filters" role="group" aria-label="플레이리스트 필터"></div>
      <div>
        <div class="sides" data-epik="sides" role="tablist" aria-label="플레이리스트 면"></div>
        <div class="crate" data-epik="crate" role="group" aria-label="레코드 진열장"></div>
        <div class="pl-head"><div><h2 data-epik="title"></h2></div><div class="pl-tools"><span class="list-tools" data-epik="list-tools" hidden><button type="button" data-rename>이름 바꾸기</button><button type="button" data-delete>목록 지우기</button></span><span class="count" data-epik="count"></span><button type="button" class="share" data-epik="share" title="지금 필터와 곡을 담은 링크 복사"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg><span>링크 복사</span></button></div></div>
        <ol data-epik="playlist" id="playlist"></ol>
      </div>`;

const DESC = "기분, 날씨, 시간대에 맞춰 에픽하이 플레이리스트를 골라 주는 LP 턴테이블 페이지";

// ---------- Anatomy ----------
function anatomyPage() {
  const { svg, live } = buildAnatomy();
  const plate = `<figure class="iso-figure"><div class="iso-plate"><div class="iso-plate-corners" aria-hidden="true">
    <span class="iso-plate-corner" data-corner="fig">Fig 1</span><span class="iso-plate-corner" data-corner="title">Turntable LP-12</span>
    <span class="iso-plate-corner" data-corner="hint">바늘(톤암)을 눌러 재생 · 정지</span><span class="iso-plate-corner" data-corner="readout" data-readout>0.0 RPM · 0:00 / 0:30</span>
  </div><div class="iso-stage" data-beat>${svg}</div></div>
  <figcaption class="iso-legend"><span class="iso-caption">33⅓ RPM으로 돌아가는 플래터. 바늘은 재생 위치에 맞춰 바깥 홈에서 라벨 쪽으로 들어가고, 아래 재생 바를 옮기면 바늘도 그 홈으로 따라갑니다.</span></figcaption></figure>`;
  return head("EPIK LP · Basic", DESC, "family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+KR:wght@400;500;600", ISO_CSS + read("src/anatomy/style.css")) +
`<script>(function(){var m=matchMedia("(prefers-color-scheme: light)");function s(){if(document.body)document.body.dataset.theme=m.matches?"light":"dark";}m.addEventListener("change",s);document.addEventListener("DOMContentLoaded",s);})();</script>
</head><body class="iso" data-theme="dark">
<canvas class="fx" data-epik="fx" aria-hidden="true"></canvas>
<div class="toast" data-epik="toast" role="status" hidden></div>
<div class="wrap">
  <header class="top">
    <div><div class="eyebrow">Epik High · 오늘의 한 장</div><h1>EPIK LP</h1></div>
    <div class="head-right"><div class="head-tools">${switcher("basic")}<button type="button" class="sfx-toggle" data-epik="sfx" aria-pressed="true" aria-label="효과음"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V6.5l10-2.5v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg><span>효과음 켬</span></button></div><p class="lede">오늘의 기분, 창밖 날씨, 지금 시간대를 고르면 그에 맞는 에픽하이 곡으로 한 면을 채워 드립니다. 곡을 누르면 레코드가 바뀌고, 톤암을 누르면 바늘이 내려갑니다.</p></div>
  </header>
  <div class="grid">
    <section aria-label="턴테이블">${plate}
      <div class="tp" data-epik="transport" role="group" aria-label="재생 컨트롤"></div>
      <div class="media-card"><div class="video" data-epik="video"></div><div class="now" data-epik="now" aria-live="polite"></div></div>
    </section>
    <aside class="panel">${panel}</aside>
  </div>
</div>
<script>${safe(SHARED)}</script>
<script type="module">${safe(kitScript() + "\n" + live)}</script>
</body></html>`;
}

// ---------- Frutiger Aero ----------
function aeroPage() {
  const hills = `<svg viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="hill-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6f07a"/><stop offset="1" stop-color="#3fae2c"/></linearGradient>
    <linearGradient id="hill-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe04f"/><stop offset="1" stop-color="#1f8a22"/></linearGradient>
    <linearGradient id="hill-shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 120C240 40 420 60 640 110S1080 150 1440 70V220H0Z" fill="url(#hill-a)"/>
    <path d="M0 120C240 40 420 60 640 110S1080 150 1440 70V96C1080 172 860 140 640 130S240 70 0 146Z" fill="url(#hill-shine)"/>
    <path d="M0 170C300 110 560 150 820 160S1240 120 1440 140V220H0Z" fill="url(#hill-b)"/>
  </svg>`;
  return head("EPIK LP · Frutiger Aero", DESC, "family=Noto+Sans+KR:wght@400;500;700;800", read("src/aero/style.css")) +
`</head><body>
<div class="ae-sky ae-sky-dusk" aria-hidden="true"></div><div class="ae-sky ae-sky-night" aria-hidden="true"></div><div class="ae-aurora" data-beat aria-hidden="true"></div><div class="ae-overcast" aria-hidden="true"></div>
<div class="ae-moon" aria-hidden="true"></div><div class="ae-sun" aria-hidden="true"></div><div class="ae-flare" aria-hidden="true"></div>
<div class="ae-bubbles" data-beat aria-hidden="true"></div>
<div class="ae-hills" aria-hidden="true">${hills}</div>
<canvas class="fx" data-epik="fx" aria-hidden="true"></canvas>
<div class="toast" data-epik="toast" role="status" hidden></div>
<div class="wrap">
  <header class="top">
    <div><div class="eyebrow">Epik High · 오늘의 한 장</div><h1><span class="glossy">EPIK LP</span></h1></div>
    <div class="head-right"><div class="head-tools">${switcher("aero")}<button type="button" class="sfx-toggle" data-epik="sfx" aria-pressed="true" aria-label="효과음"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V6.5l10-2.5v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg><span>효과음 켬</span></button></div><p class="lede">오늘의 기분, 창밖 날씨, 지금 시간대를 고르면 그에 맞는 에픽하이 곡으로 한 면을 채워 드립니다. 곡을 누르면 레코드가 바뀌고, 톤암을 누르면 바늘이 내려갑니다.</p></div>
  </header>
  <div class="grid">
    <section aria-label="턴테이블">
      <div class="glass deck-card">${aeroDeckSvg()}
        <div class="deck-hint"><span>톤암이나 전원 버튼을 눌러 재생 · 정지</span><span>33⅓ RPM</span></div>
      </div>
      <div class="glass tp" data-epik="transport" role="group" aria-label="재생 컨트롤"></div>
      <div class="glass media-card"><div class="video" data-epik="video"></div><div class="now" data-epik="now" aria-live="polite"></div></div>
    </section>
    <aside class="glass panel">${panel}</aside>
  </div>
</div>
<script>${safe(SHARED)}</script>
<script>${safe("const DECK = " + JSON.stringify(DECK) + ";\n" + read("src/aero/aero.js"))}</script>
</body></html>`;
}

// ---------- landing ----------
function indexPage() {
  const css = `
:root{--bg:#f3f6f9;--fg:#11202d;--muted:#5b6b78;--line:#d5dee6;--card:#ffffff}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0d1115;--fg:#e8eef3;--muted:#8a99a6;--line:#243039;--card:#141a20;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#0d1115;--fg:#e8eef3;--muted:#8a99a6;--line:#243039;--card:#141a20;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 "IBM Plex Sans KR","Malgun Gothic",system-ui,sans-serif}
main{max-width:1080px;margin:0 auto;padding-block:56px 80px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.eyebrow{font:500 12px/1 "IBM Plex Mono",monospace;letter-spacing:.08em;color:var(--muted)}
h1{margin:10px 0 8px;font:600 clamp(32px,5vw,48px)/1.1 "IBM Plex Sans KR",sans-serif;letter-spacing:-.02em;text-wrap:balance}
p.lede{margin:0 0 36px;max-width:56ch;color:var(--muted)}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
@media (max-width:760px){.cards{grid-template-columns:minmax(0,1fr)}}
a.card{display:grid;gap:14px;padding:14px 14px 18px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none;color:inherit;min-width:0;transition:transform .15s,box-shadow .15s}
a.card:hover{transform:translateY(-2px);box-shadow:0 14px 30px -16px rgba(0,0,0,.35)}
a.card:focus-visible{outline:3px solid #2aa7e6;outline-offset:3px}
a.card img{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:8px;display:block;background:var(--line)}
.card h2{margin:0;font:600 20px/1.2 "IBM Plex Sans KR",sans-serif}
.card p{margin:4px 0 0;color:var(--muted);font-size:14px}
.card .go{font:500 13px "IBM Plex Mono",monospace;color:#1592d6}
.card div{padding-inline:4px}`;
  const card = (href, img, name, text) => `<a class="card" href="${href}"><img src="${img}" alt="${name} 스타일 미리보기" loading="lazy"><div><h2>${name}</h2><p>${text}</p></div><div class="go">열기 →</div></a>`;
  return head("EPIK LP", DESC, "family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans+KR:wght@400;600", css) + `</head><body><main>
  <div class="eyebrow">EPIK_playlist_LP</div>
  <h1>EPIK LP</h1>
  <p class="lede">기분, 날씨, 시간대를 고르면 에픽하이 곡으로 플레이리스트를 만들고, 턴테이블 위 레코드로 들려줍니다. 같은 기능을 두 가지 디자인으로 만들었습니다.</p>
  <div class="cards">
    ${card("basic.html", "docs/basic.png", "Basic", "정밀한 아이소메트릭 도면으로 그린 턴테이블. 라이트 · 다크 테마를 따릅니다.")}
    ${card("aero.html", "docs/aero.png", "Frutiger Aero", "하늘, 물방울, 유리 광택. 2000년대 후반 감성의 글로시 턴테이블.")}
  </div>
</main></body></html>`;
}

writeFileSync(join(ROOT, "basic.html"), anatomyPage());
writeFileSync(join(ROOT, "aero.html"), aeroPage());
writeFileSync(join(ROOT, "index.html"), indexPage());
console.log("wrote index.html, basic.html, aero.html");
