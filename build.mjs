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
  </div><div class="iso-stage" data-beat>${svg}</div><button type="button" class="lid-btn" data-epik="lid" aria-pressed="false" title="덮개 열기 · 닫기 (L)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h18M5 17l2.5-9h9L19 17"/><path d="M12 8V5"/></svg><span>덮개 닫기</span></button></div>
  <figcaption class="iso-legend"><span class="iso-caption">33⅓ RPM으로 돌아가는 플래터. 바늘은 재생 위치에 맞춰 바깥 홈에서 라벨 쪽으로 들어가고, 아래 재생 바를 옮기면 바늘도 그 홈으로 따라갑니다.</span></figcaption></figure>`;
  return head("EPIK LP · Basic", DESC, "family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+KR:wght@400;500;600", ISO_CSS + read("src/anatomy/style.css")) +
`</head><body class="iso" data-theme="dark">
<script>
// Light / dark: the visitor's choice (saved) wins, otherwise follow the system.
(function () {
  var m = matchMedia("(prefers-color-scheme: light)");
  function saved() { try { var t = localStorage.getItem("epik-theme"); return t === "light" || t === "dark" ? t : null; } catch (e) { return null; } }
  function pick() { return saved() || (m.matches ? "light" : "dark"); }
  function paint() {
    var t = pick();
    document.body.dataset.theme = t;
    document.querySelectorAll("[data-theme-set]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.themeSet === t)); });
  }
  paint();
  m.addEventListener("change", paint);
  document.addEventListener("DOMContentLoaded", function () {
    paint();
    var b = document.querySelector("[data-epik=theme]");
    if (b) b.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-theme-set]");
      if (!opt) return;
      var next = opt.dataset.themeSet;
      if (next === pick()) return;
      try { localStorage.setItem("epik-theme", next); } catch (e) {}
      document.body.classList.add("theme-switching");
      paint();
      if (window.EPIK) EPIK.sfx.play("chip");
      setTimeout(function () { document.body.classList.remove("theme-switching"); }, 450);
    });
  });
})();
</script>
<canvas class="fx" data-epik="fx" aria-hidden="true"></canvas>
<div class="toast" data-epik="toast" role="status" hidden></div>
<div class="wrap">
  <header class="top">
    <div><div class="eyebrow">Epik High · 오늘의 한 장</div><h1>EPIK LP</h1></div>
    <div class="head-right"><div class="head-tools">${switcher("basic")}<div class="theme-switch" data-epik="theme" role="group" aria-label="화면 밝기"><button type="button" data-theme-set="light" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg><span>라이트</span></button><button type="button" data-theme-set="dark" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg><span>다크</span></button></div><button type="button" class="sfx-toggle" data-epik="sfx" aria-pressed="true" aria-label="효과음"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V6.5l10-2.5v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg><span>효과음 켬</span></button></div><p class="lede">오늘의 기분, 창밖 날씨, 지금 시간대를 고르면 그에 맞는 에픽하이 곡으로 한 면을 채워 드립니다. 곡을 누르면 레코드가 바뀌고, 톤암을 누르면 바늘이 내려갑니다.</p></div>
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
  // Landing: a quiet, roomy page in the Basic page's type, with a slowly turning record,
  // the two styles as large preview cards, and what the player can do.
  const css = `
/* Layout: hero (text + turning record) → two style cards → feature grid → credits. */
:root{--bg:#f2f4f6;--fg:#12171c;--muted:#5d6872;--line:#d8dee4;--card:#ffffff;--ink:#0d1013;--accent:#1592d6;--accent-ink:#ffffff;--groove:#23292f;color-scheme:light;
  --sans:"IBM Plex Sans KR","Malgun Gothic",system-ui,sans-serif;--mono:"IBM Plex Mono","IBM Plex Sans KR","Malgun Gothic",ui-monospace,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0c0f12;--fg:#e9eef2;--muted:#8d99a4;--line:#232b33;--card:#13181d;--ink:#050607;--accent:#5fc4f5;--accent-ink:#06121b;--groove:#1a1f24;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#0c0f12;--fg:#e9eef2;--muted:#8d99a4;--line:#232b33;--card:#13181d;--ink:#050607;--accent:#5fc4f5;--accent-ink:#06121b;--groove:#1a1f24;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.7 var(--sans);-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{max-width:1120px;margin:0 auto;padding-left:max(20px,env(safe-area-inset-left,0px));padding-right:max(20px,env(safe-area-inset-right,0px))}
.top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-block:24px}
.brand{font:600 13px/1 var(--mono);letter-spacing:.06em;text-decoration:none}
.top nav{display:flex;gap:18px;font:500 13px/1 var(--mono)}
.top nav a{text-decoration:none;color:var(--muted)}
.top nav a:hover{color:var(--fg)}
.eyebrow{font:600 13px/1.4 var(--sans);letter-spacing:.02em;color:var(--muted)}

/* hero */
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:56px;align-items:center;padding-block:56px 88px}
h1{margin:14px 0 20px;font:600 clamp(36px,5.4vw,60px)/1.12 var(--sans);letter-spacing:-.025em;text-wrap:balance;word-break:keep-all}
.lede{margin:0;max-width:46ch;color:var(--muted);font-size:17px;line-height:1.8;text-wrap:pretty;word-break:keep-all}
.cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:36px}
.btn{display:inline-flex;align-items:center;gap:10px;padding:14px 22px;border-radius:999px;text-decoration:none;font:600 15px/1 var(--sans);transition:transform .15s,box-shadow .15s}
.btn.primary{background:var(--fg);color:var(--bg)}
.btn.ghost{box-shadow:inset 0 0 0 1px var(--line);background:var(--card)}
.btn:hover{transform:translateY(-1px);box-shadow:0 10px 24px -12px rgba(0,0,0,.4)}
.btn.ghost:hover{box-shadow:inset 0 0 0 1px var(--muted),0 10px 24px -12px rgba(0,0,0,.3)}
.btn:focus-visible,.card:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.btn span.arrow{font-family:var(--mono)}

/* the record */
.disc-wrap{position:relative;justify-self:center;width:min(440px,100%);aspect-ratio:1}
.disc-wrap::after{content:"";position:absolute;inset:8% 4% -4% 10%;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.28),transparent);filter:blur(18px);z-index:0}
.disc{position:relative;z-index:1;width:100%;height:100%;border-radius:50%;
  background:
    repeating-radial-gradient(circle,transparent 0 3px,rgba(255,255,255,.04) 3px 4px),
    var(--ink);
  box-shadow:0 0 0 1px rgba(0,0,0,.4),inset 0 0 0 10px var(--groove);animation:spin 5.4s linear infinite}
.disc::before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 210deg,transparent 0 8%,rgba(255,255,255,.12) 12%,transparent 18% 50%,rgba(255,255,255,.08) 62%,transparent 68%);animation:spin 5.4s linear infinite reverse}
.label{position:absolute;inset:30%;z-index:2;border-radius:50%;display:grid;place-items:center;text-align:center;
  background:radial-gradient(circle at 35% 30%,#ffffff22,transparent 60%),linear-gradient(140deg,#1592d6,#6be0a0);color:#fff}
.label::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--bg);box-shadow:inset 0 0 0 2px rgba(0,0,0,.25)}
.label>div{display:grid;gap:26px}
.label b{display:block;font:700 clamp(14px,2.2vw,20px)/1.1 var(--sans);letter-spacing:.04em}
.label small{display:block;font:500 11px/1 var(--mono);letter-spacing:.08em;opacity:.9}
@keyframes spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.disc,.disc::before{animation:none}}

/* sections */
section{padding-block:72px;border-top:1px solid var(--line)}
.sec-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px 32px;margin-bottom:36px}
h2{margin:8px 0 0;font:600 clamp(24px,3vw,32px)/1.25 var(--sans);letter-spacing:-.015em;text-wrap:balance;word-break:keep-all}
.sec-head p{margin:0;max-width:44ch;color:var(--muted);text-wrap:pretty;word-break:keep-all}

/* style cards */
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px}
a.card{display:flex;flex-direction:column;background:var(--card);border-radius:20px;text-decoration:none;color:inherit;min-width:0;overflow:hidden;
  box-shadow:0 0 0 1px var(--line);transition:transform .18s,box-shadow .18s}
a.card:hover{transform:translateY(-3px);box-shadow:0 0 0 1px var(--line),0 24px 48px -28px rgba(0,0,0,.45)}
.shot{position:relative;aspect-ratio:16/10;overflow:hidden;background:var(--line)}
.shot img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block;transition:transform .5s}
a.card:hover .shot img{transform:scale(1.03)}
.card-body{display:grid;gap:14px;padding:26px 28px 30px}
.card-body h3{margin:0;font:600 22px/1.2 var(--sans)}
.card-body p{margin:0;color:var(--muted);text-wrap:pretty;word-break:keep-all}
.tags{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.tags li{padding:6px 12px;border-radius:999px;font:500 12.5px/1.2 var(--sans);box-shadow:inset 0 0 0 1px var(--line);color:var(--muted)}
.go{margin-top:6px;font:600 14.5px/1 var(--sans);color:var(--accent)}
.card.aero .shot::after{content:"";position:absolute;inset:auto 0 0 0;height:40%;background:linear-gradient(transparent,rgba(120,210,255,.18))}

/* features */
.features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin:0;padding:0;list-style:none}
.features li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;align-items:start;padding:24px;border-radius:16px;background:var(--card);box-shadow:0 0 0 1px var(--line)}
.features svg{width:22px;height:22px;fill:none;stroke:var(--fg);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;margin-top:3px}
.features b{display:block;font:600 16px/1.4 var(--sans);word-break:keep-all}
.features span{display:block;margin-top:6px;color:var(--muted);font-size:14.5px;line-height:1.7;text-wrap:pretty;word-break:keep-all}

footer{padding-block:48px 64px;border-top:1px solid var(--line);color:var(--muted);font-size:13.5px;line-height:1.8}
footer p{margin:0;max-width:70ch;word-break:keep-all}
footer p+p{margin-top:8px}

@media (max-width:900px){.hero{grid-template-columns:minmax(0,1fr);gap:48px;padding-block:32px 64px}.disc-wrap{width:min(340px,86%)}.features{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.cards,.features{grid-template-columns:minmax(0,1fr)}section{padding-block:56px}.card-body{padding:22px 22px 26px}.top nav a.hide-sm{display:none}.btn{flex:1 1 auto;justify-content:center}}`;

  const I = {
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    deck: '<circle cx="11" cy="12" r="7"/><circle cx="11" cy="12" r="1.5"/><path d="M20 4v8l-4 5"/>',
    yt: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M10.5 9.5v5l4-2.5z"/>',
    list: '<path d="M4 7h10M4 12h10M4 17h6M17 14v6M14 17h6"/>',
    sky: '<path d="M7 17h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.6A3.3 3.3 0 0 0 7 17z"/><path d="M9 20l-1 1.5M13 20l-1 1.5M17 20l-1 1.5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    keys: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    sound: '<path d="M9 17.5V6.5l10-2.5v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
  };
  const feat = (icon, title, text) => `<li><svg viewBox="0 0 24 24" aria-hidden="true">${I[icon]}</svg><div><b>${title}</b><span>${text}</span></div></li>`;
  const card = (cls, href, img, name, text, tags) => `<a class="card ${cls}" href="${href}">
      <div class="shot"><img src="${img}" alt="${name} 스타일 화면 미리보기" loading="lazy"></div>
      <div class="card-body"><h3>${name}</h3><p>${text}</p><ul class="tags">${tags.map((t) => `<li>${t}</li>`).join("")}</ul><div class="go">열어 보기 →</div></div>
    </a>`;
  return head("EPIK LP", DESC, "family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans+KR:wght@400;500;600;700", css) +
`<script>(function(){try{var t=localStorage.getItem("epik-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}})();</script>
</head><body>
<header class="wrap top">
  <a class="brand" href="./">EPIK LP</a>
  <nav aria-label="바로가기"><a href="basic.html">Basic</a><a href="aero.html">Frutiger Aero</a><a class="hide-sm" href="https://github.com/bakkssi/EPIK_playlist_LP" target="_blank" rel="noopener">GitHub</a></nav>
</header>
<main>
  <div class="wrap hero">
    <div>
      <div class="eyebrow">Epik High · LP Playlist</div>
      <h1>오늘의 기분에 맞는 에픽하이 한 장</h1>
      <p class="lede">기분, 창밖 날씨, 지금 시간대를 고르면 어울리는 에픽하이 곡으로 한 면을 채웁니다. 곡을 고르면 그 앨범이 레코드 라벨이 되고, 톤암을 내려놓으면 노래가 시작됩니다.</p>
      <div class="cta">
        <a class="btn primary" href="basic.html">Basic으로 듣기 <span class="arrow">→</span></a>
        <a class="btn ghost" href="aero.html">Frutiger Aero로 듣기 <span class="arrow">→</span></a>
      </div>
    </div>
    <div class="disc-wrap" aria-hidden="true"><div class="disc"></div><div class="label"><div><b>EPIK HIGH</b><small>33⅓ RPM · SIDE A</small></div></div></div>
  </div>

  <section class="wrap" aria-labelledby="styles-title">
    <div class="sec-head"><div><div class="eyebrow">두 가지 디자인</div><h2 id="styles-title">같은 턴테이블, 다른 분위기</h2></div><p>기능은 똑같고, 보는 맛만 다릅니다. 어느 쪽에서든 오른쪽 위 버튼으로 바로 바꿀 수 있어요.</p></div>
    <div class="cards">
      ${card("basic", "basic.html", "docs/basic.png", "Basic", "정밀한 아이소메트릭 도면으로 그린 턴테이블. 나사 하나, 홈 한 줄까지 그려 넣었습니다.", ["라이트 · 다크 전환", "먼지 덮개", "도면 스타일"])}
      ${card("aero", "aero.html", "docs/aero.png", "Frutiger Aero", "하늘, 물방울, 유리 광택. 2000년대 후반 감성의 반짝이는 턴테이블입니다.", ["날씨 · 시간대 하늘", "앨범 색 분위기", "글로시"])}
    </div>
  </section>

  <section class="wrap" aria-labelledby="features-title">
    <div class="sec-head"><div><div class="eyebrow">할 수 있는 것</div><h2 id="features-title">진짜 턴테이블처럼</h2></div></div>
    <ul class="features">
      ${feat("filter", "필터로 고르는 플레이리스트", "기분 · 날씨 · 시간대를 고르면 26곡 중 어울리는 곡을 골라 이름까지 붙여 드립니다. 위치를 허락하면 지금 날씨도 읽어 와요.")}
      ${feat("deck", "손으로 움직이는 톤암", "바늘을 잡아 레코드 원하는 곳에 내려놓으면 거기서부터 재생됩니다. 곡을 바꾸면 새 재킷이 들어와 레코드를 갈아 끼워요.")}
      ${feat("yt", "전곡 재생", "에픽하이 공식 YouTube 영상으로 끝까지 들려주고, 영상을 틀 수 없을 때는 30초 미리듣기로 대신합니다.")}
      ${feat("list", "내 플레이리스트", "하트로 즐겨찾기를 모으고, 이름 붙인 목록을 만들어 끌어서 순서를 바꿉니다. 레코드 진열장에서 한 장씩 뽑아 들어요.")}
      ${feat("sky", "날씨와 시간대 배경", "비 오는 날엔 빗줄기, 눈 오는 날엔 눈송이. 저녁엔 노을, 새벽엔 별과 오로라가 떠요.")}
      ${feat("link", "공유 링크", "고른 필터와 지금 곡이 주소에 담겨서, 링크를 보내면 같은 플레이리스트가 열립니다.")}
      ${feat("keys", "단축키 · 미디어 키", "Space로 재생, ←/→로 10초 이동. 휴대폰 잠금화면과 이어폰 버튼으로도 조작됩니다.")}
      ${feat("moon", "취침 타이머", "15 · 30 · 60분 뒤 바늘이 스스로 들려 레스트로 돌아갑니다.")}
      ${feat("sound", "디자인마다 다른 효과음", "Basic은 스위치 딸깍과 레코드 지글거림, Aero는 물방울 팝과 맑은 차임. 버튼 하나로 끌 수 있어요.")}
    </ul>
  </section>
</main>
<footer class="wrap">
  <p>음악: 에픽하이(Epik High). 영상은 각 YouTube 채널, 미리듣기와 앨범 아트는 Apple iTunes를 통해 제공됩니다. 저장소에는 음원과 이미지가 들어 있지 않습니다.</p>
  <p>개인 팬 프로젝트이며 에픽하이 및 소속사와 관련이 없습니다. Basic 도면은 Anatomy 킷(MIT)으로 그렸습니다.</p>
</footer>
</body></html>`;
}

writeFileSync(join(ROOT, "basic.html"), anatomyPage());
writeFileSync(join(ROOT, "aero.html"), aeroPage());
writeFileSync(join(ROOT, "index.html"), indexPage());
console.log("wrote index.html, basic.html, aero.html");
