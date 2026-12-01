// Frutiger Aero turntable: a glossy top-down deck drawn as plain SVG.
// The record group and the tonearm group really rotate; aero.js drives them.
export const DECK = {
  W: 640, H: 470,
  C: [236, 214],       // platter centre
  PLATTER_R: 172,
  REC_R: 157,
  LABEL_R: 52,
  PV: [522, 92],       // tonearm pivot
  L: 286,              // pivot → stylus
  REST_PHI: 90,
  REST: [522, 92 + 286 * 0.72],
  // volume fader: knob centre travels from y0 (loudest) to y1 (silent)
  FADER: { x: 589, y0: 252, y1: 370, rest: 311 },
  SLEEVE_TRAVEL: 470,
};

const f = (v) => Math.round(v * 100) / 100;
const RIM = 52 - 6.5; // label rim text radius (label is 52)
const SLEEVE = 344; // sleeve, square
const SLEEVE_TRAVEL = 470; // starts off the left edge of the deck

export function aeroDeckSvg() {
  const { W, H, C, PLATTER_R, REC_R, LABEL_R, PV, L, REST } = DECK;
  const [cx, cy] = C;
  const grooves = [];
  for (let r = LABEL_R + 5; r <= REC_R - 3; r += 2.1) grooves.push(`<circle cx="${cx}" cy="${cy}" r="${f(r)}"/>`);
  const gaps = [84, 106, 128].map((r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join("");
  const wedge = (a0, a1, r0, r1) => {
    const p = (r, a) => `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
    return `M${p(r0, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
  };
  const light = -2.25; // radians: light from the upper left
  const strobe = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    strobe.push(`<circle cx="${f(cx + (PLATTER_R - 5) * Math.cos(a))}" cy="${f(cy + (PLATTER_R - 5) * Math.sin(a))}" r="1.5"/>`);
  }
  const screws = [[46, 46], [W - 46, 46], [46, H - 46], [W - 46, H - 46]];

  // tonearm, drawn along +x from the pivot; the group is rotated by phi
  const arm = `
    <rect x="-74" y="-17" width="46" height="34" rx="12" fill="url(#ae-cw)" stroke="#2c86b8" stroke-opacity=".55"/>
    <rect x="-70" y="-13" width="38" height="9" rx="4.5" fill="#fff" opacity=".7"/>
    <line x1="-62" y1="-17" x2="-62" y2="17" stroke="#ffffff" stroke-opacity=".55"/>
    <line x1="-52" y1="-17" x2="-52" y2="17" stroke="#ffffff" stroke-opacity=".55"/>
    <line x1="-42" y1="-17" x2="-42" y2="17" stroke="#ffffff" stroke-opacity=".55"/>
    <rect x="-30" y="-4" width="${L - 12}" height="8" rx="4" fill="url(#ae-tube)" stroke="#7d97ab" stroke-width=".8"/>
    <line x1="-24" y1="-1.6" x2="${L - 52}" y2="-1.6" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".95"/>
    <g transform="translate(${L - 30} 0) rotate(16)">
      <rect x="-20" y="-13" width="46" height="26" rx="6" fill="url(#ae-shell)" stroke="#1f6f9e" stroke-opacity=".7"/>
      <rect x="-16" y="-10" width="38" height="8" rx="4" fill="#fff" opacity=".6"/>
      <rect x="-2" y="-26" width="9" height="16" rx="3.5" fill="url(#ae-tube)" stroke="#7d97ab" stroke-width=".8"/>
      <circle cx="-12" cy="6" r="1.8" fill="#0b4f78"/><circle cx="12" cy="6" r="1.8" fill="#0b4f78"/>
      <circle cx="22" cy="0" r="3.2" fill="#ffffff" stroke="#0b6aa0" stroke-width="1.2"/>
    </g>`;
  const armShadowShape = `<rect x="-74" y="-17" width="46" height="34" rx="12"/><rect x="-30" y="-4" width="${L - 12}" height="8" rx="4"/><g transform="translate(${L - 30} 0) rotate(16)"><rect x="-20" y="-13" width="46" height="26" rx="6"/><rect x="-2" y="-26" width="9" height="16" rx="3.5"/></g>`;

  return `<svg class="ae-deck" data-beat viewBox="0 0 ${W} ${H}" role="img" aria-label="광택 있는 흰색 턴테이블. 레코드 가운데 라벨에 지금 곡의 앨범 커버가 있고, 오른쪽 위 피벗에서 톤암이 나와 있습니다. 톤암을 누르면 재생, 다시 누르면 정지합니다.">
  <defs>
    <linearGradient id="ae-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6f3fc"/><stop offset="1" stop-color="#c3def2"/></linearGradient>
    <linearGradient id="ae-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="ae-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd6ff" stop-opacity=".35"/><stop offset="1" stop-color="#1b8fd6" stop-opacity=".55"/></linearGradient>
    <radialGradient id="ae-chrome" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dfe9f2"/><stop offset=".85" stop-color="#a9bfd3"/><stop offset="1" stop-color="#eef5fb"/></radialGradient>
    <radialGradient id="ae-vinyl" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#1a1f27"/><stop offset=".9" stop-color="#07090c"/><stop offset="1" stop-color="#20262e"/></radialGradient>
    <radialGradient id="ae-mat" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#0d3550"/><stop offset="1" stop-color="#0a2436"/></radialGradient>
    <linearGradient id="ae-tube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9d8e4"/><stop offset=".7" stop-color="#93abbf"/><stop offset="1" stop-color="#e9f2f9"/></linearGradient>
    <linearGradient id="ae-shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8be3ff"/><stop offset=".5" stop-color="#2aa7e6"/><stop offset="1" stop-color="#0b6aa0"/></linearGradient>
    <linearGradient id="ae-cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c6f1ff" stop-opacity=".95"/><stop offset=".5" stop-color="#5cc8f2" stop-opacity=".85"/><stop offset="1" stop-color="#1683c2" stop-opacity=".9"/></linearGradient>
    <radialGradient id="ae-orb" cx=".5" cy=".75" r=".75"><stop offset="0" stop-color="#9df0ff"/><stop offset=".45" stop-color="#16a3e0"/><stop offset="1" stop-color="#05406a"/></radialGradient>
    <radialGradient id="ae-orb-on" cx=".5" cy=".75" r=".75"><stop offset="0" stop-color="#d9ffb0"/><stop offset=".45" stop-color="#5fd02a"/><stop offset="1" stop-color="#17620c"/></radialGradient>
    <linearGradient id="ae-lcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a3d5e"/><stop offset="1" stop-color="#021a2b"/></linearGradient>
    <clipPath id="ae-label-clip"><circle cx="${cx}" cy="${cy}" r="${LABEL_R}"/></clipPath>
    <filter id="ae-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="ae-blur4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="ae-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>

  <!-- plinth -->
  <rect x="28" y="40" width="${W - 56}" height="${H - 50}" rx="36" fill="#0a5f99" opacity=".35" filter="url(#ae-soft)"/>
  <rect x="18" y="16" width="${W - 36}" height="${H - 34}" rx="34" fill="url(#ae-body)" stroke="#8fbfe0" stroke-width="1.2"/>
  <rect x="21" y="19" width="${W - 42}" height="${H - 40}" rx="31" fill="none" stroke="#fff" stroke-width="2"/>
  <path d="M52 19H${W - 52}a31 31 0 0 1 31 31V158C${W * 0.7} 196 ${W * 0.3} 128 21 176V50a31 31 0 0 1 31-31Z" fill="url(#ae-gloss)" opacity=".85"/>
  <rect x="34" y="${H - 74}" width="${W - 68}" height="44" rx="20" fill="url(#ae-front)" stroke="#ffffff" stroke-opacity=".8"/>
  <rect x="40" y="${H - 71}" width="${W - 80}" height="14" rx="7" fill="#fff" opacity=".45"/>
  ${screws.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="url(#ae-chrome)" stroke="#9cb6cb"/><path d="M${x - 3} ${y}h6" stroke="#7d97ab" stroke-width="1.2" stroke-linecap="round"/>`).join("")}
  <text x="${W - 54}" y="${H - 45}" text-anchor="end" class="ae-brand">EPIK<tspan class="ae-brand-thin"> · AERO</tspan></text>

  <!-- platter -->
  <circle cx="${cx}" cy="${cy}" r="${PLATTER_R + 9}" fill="#ffffff" opacity=".7"/>
  <circle class="ae-glow-ring" cx="${cx}" cy="${cy}" r="${PLATTER_R + 5}" fill="none" stroke="#2fc4ff" stroke-width="7" filter="url(#ae-glow)"/>
  <circle cx="${cx + 4}" cy="${cy + 8}" r="${PLATTER_R}" fill="#0a3c66" opacity=".35" filter="url(#ae-blur4)"/>
  <circle cx="${cx}" cy="${cy}" r="${PLATTER_R}" fill="url(#ae-chrome)" stroke="#89a8c0"/>
  <circle cx="${cx}" cy="${cy}" r="${REC_R + 6}" fill="url(#ae-mat)"/>
  <g data-part="spin">
    <g class="ae-strobe">${strobe.join("")}</g>
    <circle cx="${cx}" cy="${cy}" r="${REC_R}" fill="url(#ae-vinyl)"/>
    <g class="ae-grooves">${grooves.join("")}</g>
    <g class="ae-gaps">${gaps}</g>
    <g clip-path="url(#ae-label-clip)">
      <circle class="ae-label-ground" cx="${cx}" cy="${cy}" r="${LABEL_R}"/>
      <image data-part="art" x="${cx - LABEL_R}" y="${cy - LABEL_R}" width="${LABEL_R * 2}" height="${LABEL_R * 2}" preserveAspectRatio="xMidYMid slice" href=""/>
      <text data-part="label-text" class="ae-label-text" x="${cx}" y="${cy + 30}" text-anchor="middle"></text>
    </g>
    <circle cx="${cx}" cy="${cy}" r="${LABEL_R}" fill="none" stroke="#000" stroke-opacity=".35"/>
    <path d="M${cx} ${cy - LABEL_R + 2}V${cy - LABEL_R + 11}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>
    <!-- title and album printed round the label rim -->
    <path id="ae-rim-path" d="M${cx - RIM} ${cy}a${RIM} ${RIM} 0 1 1 ${RIM * 2} 0a${RIM} ${RIM} 0 1 1 ${-RIM * 2} 0" fill="none"/>
    <circle class="ae-rim-band" cx="${cx}" cy="${cy}" r="${RIM}"/>
    <text class="ae-rim-text"><textPath href="#ae-rim-path" data-part="rim-text" textLength="${f(2 * Math.PI * RIM * 0.97)}" lengthAdjust="spacing">EPIK HIGH</textPath></text>
  </g>
  <path d="${wedge(light - 0.2, light + 0.2, LABEL_R + 4, REC_R - 2)}" fill="#fff" opacity=".13"/>
  <path d="${wedge(light + Math.PI - 0.2, light + Math.PI + 0.2, LABEL_R + 4, REC_R - 2)}" fill="#fff" opacity=".1"/>
  <path d="${wedge(light - 0.55, light + 0.55, LABEL_R + 4, REC_R - 2)}" fill="#bfe9ff" opacity=".05"/>
  <g data-part="spindle">
    <circle cx="${cx}" cy="${cy}" r="6" fill="url(#ae-chrome)" stroke="#7d97ab"/>
    <circle cx="${cx - 1.5}" cy="${cy - 1.5}" r="2" fill="#fff"/>
  </g>

  <!-- record sleeve: glides in from the left when the record changes -->
  <g data-part="sleeve" class="ae-sleeve" style="opacity:0" transform="translate(${-SLEEVE_TRAVEL} 0)">
    <rect x="${cx - SLEEVE / 2 + 6}" y="${cy - SLEEVE / 2 + 10}" width="${SLEEVE}" height="${SLEEVE}" rx="10" fill="#0a3c66" opacity=".3" filter="url(#ae-blur4)"/>
    <rect x="${cx - SLEEVE / 2}" y="${cy - SLEEVE / 2}" width="${SLEEVE}" height="${SLEEVE}" rx="10" fill="#fff"/>
    <clipPath id="ae-sleeve-clip"><rect x="${cx - SLEEVE / 2 + 5}" y="${cy - SLEEVE / 2 + 5}" width="${SLEEVE - 10}" height="${SLEEVE - 10}" rx="7"/></clipPath>
    <image data-part="sleeve-art" clip-path="url(#ae-sleeve-clip)" x="${cx - SLEEVE / 2 + 5}" y="${cy - SLEEVE / 2 + 5}" width="${SLEEVE - 10}" height="${SLEEVE - 10}" preserveAspectRatio="xMidYMid slice" href=""/>
    <path d="M${cx - SLEEVE / 2 + 5} ${cy - SLEEVE / 2 + 12}a7 7 0 0 1 7-7H${cx + SLEEVE / 2 - 12}a7 7 0 0 1 7 7V${cy - 30}C${cx + 60} ${cy - 70} ${cx - 60} ${cy + 10} ${cx - SLEEVE / 2 + 5} ${cy - 20}Z" fill="url(#ae-gloss)" opacity=".75"/>
    <rect x="${cx - SLEEVE / 2}" y="${cy - SLEEVE / 2}" width="${SLEEVE}" height="${SLEEVE}" rx="10" fill="none" stroke="#9fcbe8" stroke-width="1.5"/>
  </g>

  <!-- tonearm base, rest and cue -->
  <circle cx="${PV[0] + 3}" cy="${PV[1] + 6}" r="40" fill="#0a3c66" opacity=".25" filter="url(#ae-blur4)"/>
  <circle cx="${PV[0]}" cy="${PV[1]}" r="40" fill="url(#ae-chrome)" stroke="#89a8c0"/>
  <circle cx="${PV[0]}" cy="${PV[1]}" r="31" fill="none" stroke="#fff" stroke-width="2"/>
  <circle cx="${PV[0]}" cy="${PV[1]}" r="27" fill="url(#ae-front)" stroke="#5ab8e8" stroke-opacity=".7"/>
  ${[0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2 + 0.78; return `<circle cx="${f(PV[0] + 35 * Math.cos(a))}" cy="${f(PV[1] + 35 * Math.sin(a))}" r="2" fill="#7d97ab"/>`; }).join("")}
  <circle cx="${PV[0] - 48}" cy="${PV[1] + 40}" r="13" fill="url(#ae-chrome)" stroke="#89a8c0"/>
  <path d="M${PV[0] - 48} ${PV[1] + 30}v6" stroke="#2aa7e6" stroke-width="2" stroke-linecap="round"/>
  <rect x="${PV[0] + 34}" y="${PV[1] + 46}" width="22" height="44" rx="11" fill="url(#ae-chrome)" stroke="#89a8c0"/>
  <rect data-part="cue" x="${PV[0] + 38}" y="${PV[1] + 52}" width="14" height="16" rx="7" fill="url(#ae-shell)"/>
  <circle cx="${REST[0]}" cy="${REST[1]}" r="13" fill="url(#ae-chrome)" stroke="#89a8c0"/>
  <rect x="${REST[0] - 9}" y="${REST[1] - 5}" width="18" height="10" rx="5" fill="#0b4f78" opacity=".55"/>

  <!-- pitch fader -->
  <rect x="${W - 62}" y="236" width="22" height="150" rx="11" fill="url(#ae-front)" stroke="#fff" stroke-opacity=".9"/>
  <rect x="${W - 53}" y="248" width="4" height="126" rx="2" fill="#0b4f78" opacity=".5"/>
  ${Array.from({ length: 13 }, (_, i) => `<line x1="${W - 36}" x2="${W - (i % 6 === 0 ? 28 : 31)}" y1="${f(250 + i * 10.2)}" y2="${f(250 + i * 10.2)}" stroke="#2c86b8" stroke-opacity=".7"/>`).join("")}
  <rect class="ae-fader-fill" data-part="fader-fill" x="${W - 53}" y="248" width="4" height="126" rx="2"/>
  <g data-part="fader" class="ae-fader" tabindex="0" role="slider" aria-label="음량 페이더" aria-valuemin="0" aria-valuemax="100" aria-valuenow="80">
    <path class="ae-fader-hit" d="M${DECK.FADER.x} 244V378"/>
    <g data-part="fader-knob">
      <rect x="${W - 66}" y="303" width="30" height="16" rx="8" fill="url(#ae-tube)" stroke="#7d97ab"/>
      <rect x="${W - 62}" y="305" width="22" height="5" rx="2.5" fill="#fff" opacity=".85"/>
      <line x1="${W - 60}" x2="${W - 42}" y1="311" y2="311" stroke="#2aa7e6" stroke-width="1.6" stroke-linecap="round"/>
    </g>
  </g>

  <!-- front panel controls -->
  <g class="ae-power" data-part="start" role="button" tabindex="0" aria-label="전원 · 재생 / 정지">
    <circle cx="78" cy="${H - 52}" r="27" fill="#fff" opacity=".8"/>
    <circle class="ae-orb" cx="78" cy="${H - 52}" r="22" fill="url(#ae-orb)" stroke="#063a5e" stroke-opacity=".5"/>
    <ellipse cx="78" cy="${H - 63}" rx="15" ry="8.5" fill="#fff" opacity=".7"/>
    <path d="M71.5 ${H - 57}a9 9 0 1 0 13 0M78 ${H - 62}v9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
  </g>
  <g class="ae-speed">
    <rect x="118" y="${H - 64}" width="44" height="24" rx="12" class="ae-pill on"/>
    <text x="140" y="${H - 47.5}" text-anchor="middle">33</text>
    <rect x="168" y="${H - 64}" width="44" height="24" rx="12" class="ae-pill"/>
    <text x="190" y="${H - 47.5}" text-anchor="middle">45</text>
  </g>
  <g class="ae-lcd">
    <rect x="240" y="${H - 69}" width="122" height="34" rx="9" fill="url(#ae-lcd)" stroke="#9ee3ff" stroke-opacity=".8"/>
    <rect x="244" y="${H - 66}" width="114" height="11" rx="5.5" fill="#fff" opacity=".12"/>
    <text data-part="lcd" x="301" y="${H - 46.5}" text-anchor="middle">33⅓ · 0:00</text>
  </g>

  <!-- tonearm shadow, then arm (the click target) -->
  <g data-part="arm-shadow" class="ae-arm-shadow" filter="url(#ae-blur4)">${armShadowShape}</g>
  <circle cx="${PV[0]}" cy="${PV[1]}" r="17" fill="url(#ae-chrome)" stroke="#89a8c0"/>
  <g data-part="arm" class="ae-arm" tabindex="0" role="button" aria-label="톤암: 눌러서 재생 또는 정지" aria-pressed="false">
    <path class="ae-hit" d="M-70 0H${L + 8}"/>
    ${arm}
  </g>
  <circle cx="${PV[0]}" cy="${PV[1]}" r="11" fill="url(#ae-shell)" stroke="#0b5a88" stroke-opacity=".6"/>
  <ellipse cx="${PV[0] - 2}" cy="${PV[1] - 4}" rx="6" ry="3.5" fill="#fff" opacity=".75"/>
</svg>`;
}
