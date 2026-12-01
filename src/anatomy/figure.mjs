// Anatomy turntable: isometric SVG built with the vendored Anatomy kit (MIT).
// buildAnatomy() returns { svg, live } — static figure markup and the page script
// that draws the moving parts (tonearm, record spin, strobe dots) from EPIK's engine.
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const KIT_FILE = join(ROOT, "vendor", "anatomy", "iso-kit.mjs");
const k = await import(pathToFileURL(KIT_FILE).href);
export const ISO_CSS = k.ISO_CSS;
export const kitScript = () => readFileSync(KIT_FILE, "utf8").replace(/^export /gm, "");

// ---------- world ----------
const WIDTH = 640;
const HEIGHT = 440;
const PLINTH = { x: -165, y: -118, w: 330, d: 236, r: 10 };
const PH = 24; // plinth height, top at z = 0
const FOOT = 8;
const C = [-38, 2]; // platter centre
const PLATTER_R = 92;
const PLATTER = [1, 11]; // z range
const MAT_R = 87;
const REC_R = 84;
const REC_Z = [12, 13.4];
const LABEL_R = 29;
const PV = [112, -78]; // tonearm pivot
const L = 150; // pivot to stylus
const ARM_Z = 24; // underside of the arm tube when lowered
const REST_PHI = 90; // degrees, arm along +y on its rest
const REST = [PV[0], PV[1] + L * 0.72];
const LIFT = 4; // cue lift height

// acrylic dust cover hinged on the back edge; opens to LID.open degrees
const LID = { x0: -163, x1: 163, hy: -116, hz: 0.5, D: 232, H: 44, open: 50 };
const lidPoint = (x, dy, dz, deg) => { const t = (deg * Math.PI) / 180; return [x, LID.hy + dy * Math.cos(t) - dz * Math.sin(t), LID.hz + dy * Math.sin(t) + dz * Math.cos(t)]; };
const LID_OPEN_PTS = [];
for (const x of [LID.x0, LID.x1]) for (const [dy, dz] of [[0, 0], [LID.D, 0], [0, LID.H], [LID.D, LID.H]]) LID_OPEN_PTS.push(lidPoint(x, dy, dz, LID.open));
const P = k.fitProjection(
  [...k.boxCorners(PLINTH, -PH - FOOT, 0), [PV[0], PV[1] - 34, 42], [C[0], C[1] - PLATTER_R, 20], ...LID_OPEN_PTS],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: 62, elevation: 33 },
);
const cam = k.cameraOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

// plane matrix: world (x, y) at height z → screen
const planeMatrix = (z) => {
  const { sinA, cosA, sinE, cosE, k: s } = cam;
  const r = (v) => Math.round(v * 10000) / 10000;
  return `matrix(${r(s * sinA)} ${r(s * cosA * sinE)} ${r(-s * cosA)} ${r(s * sinA * sinE)} ${r(P.origin[0])} ${r(P.origin[1] - s * z * cosE)})`;
};

// ---------- static parts ----------
function plinth() {
  const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(PLINTH, -4), -PH - FOOT, PH, P)}" style="filter:blur(6px)"/>`];
  for (const [x, y] of byDepth(k.corners(PLINTH, 24))) {
    out.push(S(k.cylinder(x, y, 11, -PH - FOOT, 2, P, 32), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 9, -PH - FOOT + 2, FOOT - 2, P, 32, 0.4), { tone: "mid" }));
    out.push(Ln(k.sideArc(x, y, 9, -PH - FOOT + 5, P, 20), { tone: "lo" }));
  }
  // body in two layers: base shell and a top deck with a seam between
  out.push(S(k.slabOf(PLINTH, -PH, PH - 4, P, 10, 0), { tone: "mid", inner: Ln(k.sideSeam(PLINTH, -PH + 6, P, 10), { tone: "lo" }) }));
  out.push(S(k.slabOf(k.insetPlan(PLINTH, 0.6), -4, 4, P, 10, 1.4), { tone: "mid" }));
  out.push(Ln(k.planOutline(k.insetPlan(PLINTH, 7), 0, P, 10), { tone: "faint" }));
  const screws = k.corners(PLINTH, 12);
  out.push(Ln(screws.map(([x, y]) => k.ring(x, y, 2.4, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // dust-cover hinges on the back edge
  for (const x of [-120, 70]) {
    const hinge = { x, y: PLINTH.y - 2, w: 34, d: 10, r: 1.5 };
    out.push(S(k.slabOf(hinge, -2, 12, P, 3, 0.5), { tone: "mid" }));
    out.push(Ln(k.lineOnTop([x + 4, hinge.y + 5], [x + 30, hinge.y + 5], 10, P), { tone: "faint" }));
    out.push(D([at([x + 5, hinge.y + 5, 10]), at([x + 29, hinge.y + 5, 10])], { size: 0.45 }));
  }
  // engraved label plate, front centre
  const plate = { x: 2, y: 92, w: 70, d: 14, r: 1.5 };
  out.push(S(k.slabOf(plate, 0, 0.8, P, 3, 0.3), { tone: "lo", crease: "none" }));
  out.push(k.faceTextSvg(k.topMatrix([plate.x + plate.w / 2, plate.y + 6.2], 0.8, P, "x"), "EPIK · LP-12", { size: 4.2, tone: "mid", anchor: "middle" }));
  out.push(Ln([10.4].map((yy) => k.lineOnTop([plate.x + 8, plate.y + yy], [plate.x + plate.w - 8, plate.y + yy], 0.8, P)).join(""), { tone: "faint", free: true }));
  out.push(D([at([plate.x + 3, plate.y + 7, 0.8]), at([plate.x + plate.w - 3, plate.y + 7, 0.8])], { size: 0.4 }));
  return out.join("");
}

const RIM_R = 29 - 3.3; // label rim text radius (label is 29)
const SLEEVE = 174; // record sleeve, square, in world units
const SLEEVE_TRAVEL = 230; // how far back the sleeve starts

// volume fader travel: knob centre from y0 (loudest, far end) to y1 (silent, near end)
const FADER = { x: 140, y0: 14, y1: 94, rest: 54, z: 1.4 };

function controls() {
  const out = [];
  // start / stop
  const start = { x: -150, y: 82, w: 32, d: 22, r: 2.5 };
  out.push(S(k.slabOf(k.insetPlan(start, -1.5), 0, 1, P, 3), { tone: "lo", crease: "none" }));
  out.push(`<g data-part="start" class="lp-start">${S(k.slabOf(start, 1, 4, P, 3, 0.5), { tone: "hi", crease: "lo" })}${k.faceTextSvg(k.topMatrix([start.x + start.w / 2, start.y + 12.5], 5, P, "x"), "START·STOP", { size: 2.6, tone: "mid", anchor: "middle" })}</g>`);
  // speed buttons
  [["33", -110], ["45", -92]].forEach(([label, x]) => {
    const b = { x, y: 86, w: 14, d: 14, r: 2 };
    out.push(S(k.slabOf(k.insetPlan(b, -1), 0, 1, P, 3), { tone: "lo", crease: "none" }));
    out.push(`<g data-part="speed-${label}">${S(k.slabOf(b, 1, 3, P, 3, 0.4), { tone: "mid" })}</g>`);
    out.push(k.faceTextSvg(k.topMatrix([b.x + 7, b.y + 8.6], 4, P, "x"), label, { size: 3, tone: "lo", anchor: "middle" }));
  });
  out.push(`<g data-part="led">${D([at([-128, 74, 0])], { size: 0.9, tone: "lo" })}</g>`);
  // strobe lamp, front-left of the platter
  out.push(S(k.cylinder(-150, 48, 8, 0, 2, P, 28), { tone: "lo" }));
  out.push(`<g data-part="strobe">${S(k.cylinder(-150, 48, 6, 2, 9, P, 28, 0.5), { tone: "mid" })}</g>`);
  out.push(Ln(k.sideArc(-150, 48, 6, 6, P, 16), { tone: "lo" }));
  out.push(S(k.cylinder(-150, 48, 3.4, 11, 1, P, 20), { tone: "hi", crease: "none" }));
  // pitch fader on the right
  const track = { x: 132, y: 6, w: 16, d: 96, r: 2 };
  out.push(S(k.slabOf(track, 0, 1.4, P, 3, 0.4), { tone: "lo" }));
  out.push(Ln(k.planOutline({ x: track.x + 6.5, y: track.y + 6, w: 3, d: track.d - 12, r: 1.5 }, 1.4, P, 4), { tone: "hi" }));
  const ticks = k.topTicks(track.y + 8, track.y + track.d - 8, 4, 5, track.x + 11, 1.4, [2, 3.6], P, "y");
  out.push(Ln(ticks.minor, { tone: "lo" }), Ln(ticks.major, { tone: "mid" }));
  out.push(Ln(k.lineOnTop([track.x + 1.6, track.y + track.d / 2], [track.x + 5, track.y + track.d / 2], 1.4, P), { tone: "hi" }));
  // the fader works as the volume control: its knob is built at the centre
  // and moved along the track by the page script
  const knob = { x: track.x + 2, y: FADER.rest - 5, w: 12, d: 10, r: 1.5 };
  const a = at([FADER.x, FADER.y0, FADER.z]), b = at([FADER.x, FADER.y1, FADER.z]);
  out.push(`<g data-part="fader" class="lp-fader" tabindex="0" role="slider" aria-label="음량 페이더" aria-valuemin="0" aria-valuemax="100" aria-valuenow="80">` +
    `<path class="lp-fader-hit" d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}"/>` +
    `<g data-part="fader-knob">${S(k.slabOf(knob, 1.4, 6, P, 3, 0.5), { tone: "mid" })}${Ln(k.lineOnTop([knob.x, knob.y + 5], [knob.x + knob.w, knob.y + 5], 7.4, P), { tone: "lit" })}</g></g>`);
  return out.join("");
}

function platter() {
  const out = [`<path class="iso-halo" d="${k.cylinder(C[0], C[1], PLATTER_R + 2, PLATTER[0], 0.1, P, 96).fill}" style="filter:blur(5px)"/>`];
  out.push(Ln(k.ring(C[0], C[1], PLATTER_R + 5, 0, P, 120), { tone: "faint" }));
  out.push(S(k.cylinder(C[0], C[1], PLATTER_R, PLATTER[0], PLATTER[1] - PLATTER[0], P, 120, 0.8), { tone: "mid", inner: Ln(k.sideArc(C[0], C[1], PLATTER_R, 9.4, P, 64), { tone: "lo" }) }));
  out.push(`<g data-part="strobe-dots"></g>`);
  out.push(S(k.cylinder(C[0], C[1], MAT_R, PLATTER[1], 1, P, 110), { tone: "lo", crease: "none" }));
  out.push(`<g class="lp-vinyl">${S(k.cylinder(C[0], C[1], REC_R, REC_Z[0], REC_Z[1] - REC_Z[0], P, 110), { tone: "lo", crease: "none" })}</g>`);
  // the record face, drawn in the plane of its top so it can turn
  const grooves = [];
  for (let r = LABEL_R + 3; r <= REC_R - 2.2; r += 1.15) grooves.push(`<circle cx="${C[0]}" cy="${C[1]}" r="${r.toFixed(2)}"/>`);
  const gaps = [44, 57, 69].map((r) => `<circle cx="${C[0]}" cy="${C[1]}" r="${r}"/>`).join("");
  const sheen = (a0, a1) => {
    const pt = (r, a) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)].map((v) => v.toFixed(2)).join(" ");
    const r0 = LABEL_R + 2, r1 = REC_R - 1;
    return `M${pt(r0, a0)}L${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z`;
  };
  const light = (-28 * Math.PI) / 180;
  out.push(`<g class="lp-face" transform="${planeMatrix(REC_Z[1])}">
    <defs><clipPath id="lp-label-clip"><circle cx="${C[0]}" cy="${C[1]}" r="${LABEL_R}"/></clipPath></defs>
    <circle class="lp-disc" cx="${C[0]}" cy="${C[1]}" r="${REC_R}"/>
    <g class="lp-grooves">${grooves.join("")}</g>
    <g class="lp-gaps">${gaps}</g>
    <circle class="lp-rim" cx="${C[0]}" cy="${C[1]}" r="${REC_R - 0.8}"/>
    <g data-part="spin">
      <g data-part="label" clip-path="url(#lp-label-clip)">
        <circle class="lp-label-ground" cx="${C[0]}" cy="${C[1]}" r="${LABEL_R}"/>
        <image data-part="art" x="${C[0] - LABEL_R}" y="${C[1] - LABEL_R}" width="${LABEL_R * 2}" height="${LABEL_R * 2}" preserveAspectRatio="xMidYMid slice" href=""/>
        <text data-part="label-text" class="lp-label-text" x="${C[0]}" y="${C[1] + 14}" text-anchor="middle"></text>
      </g>
      <circle class="lp-label-ring" cx="${C[0]}" cy="${C[1]}" r="${LABEL_R}"/>
      <circle class="lp-label-ring" cx="${C[0]}" cy="${C[1]}" r="${LABEL_R - 2.2}" style="opacity:.45"/>
      <path class="lp-mark" d="M${C[0]} ${C[1] - LABEL_R + 0.6}V${C[1] - LABEL_R + 5}"/>
      <!-- title and album printed round the label rim -->
      <path id="lp-rim-path" d="M${C[0] - RIM_R} ${C[1]}a${RIM_R} ${RIM_R} 0 1 1 ${RIM_R * 2} 0a${RIM_R} ${RIM_R} 0 1 1 ${-RIM_R * 2} 0" fill="none"/>
      <circle class="lp-rim-band" cx="${C[0]}" cy="${C[1]}" r="${RIM_R}"/>
      <text class="lp-rim-text"><textPath href="#lp-rim-path" data-part="rim-text" textLength="${(2 * Math.PI * RIM_R * 0.97).toFixed(1)}" lengthAdjust="spacing">EPIK HIGH</textPath></text>
    </g>
    <path class="lp-sheen" d="${sheen(light - 0.22, light + 0.22)}"/>
    <path class="lp-sheen" d="${sheen(light + Math.PI - 0.22, light + Math.PI + 0.22)}"/>
    <path class="lp-sheen lp-sheen-soft" d="${sheen(light - 0.5, light + 0.5)}"/>
    <path class="lp-sheen lp-sheen-soft" d="${sheen(light + Math.PI - 0.5, light + Math.PI + 0.5)}"/>
    <!-- record sleeve: slides in from the back when the record changes -->
    <g data-part="sleeve" class="lp-sleeve" style="opacity:0" transform="translate(0 ${-SLEEVE_TRAVEL})">
      <rect class="lp-sleeve-shadow" x="${C[0] - SLEEVE / 2 + 3}" y="${C[1] - SLEEVE / 2 + 4}" width="${SLEEVE}" height="${SLEEVE}" rx="1.2"/>
      <rect class="lp-sleeve-board" x="${C[0] - SLEEVE / 2}" y="${C[1] - SLEEVE / 2}" width="${SLEEVE}" height="${SLEEVE}" rx="1.2"/>
      <image data-part="sleeve-art" x="${C[0] - SLEEVE / 2 + 2}" y="${C[1] - SLEEVE / 2 + 2}" width="${SLEEVE - 4}" height="${SLEEVE - 4}" preserveAspectRatio="xMidYMid slice" href=""/>
      <rect class="lp-sleeve-edge" x="${C[0] - SLEEVE / 2}" y="${C[1] - SLEEVE / 2}" width="${SLEEVE}" height="${SLEEVE}" rx="1.2"/>
      <path class="lp-sleeve-mouth" d="M${C[0] - SLEEVE / 2 + 2} ${C[1] + SLEEVE / 2 - 1.6}H${C[0] + SLEEVE / 2 - 2}"/>
    </g>
  </g>`);
  // spindle
  out.push(`<g data-part="spindle">${S(k.cylinder(C[0], C[1], 1.8, REC_Z[1], 5.6, P, 18), { tone: "hi", crease: "none" })}${D([at([C[0], C[1], REC_Z[1] + 5.6])], { size: 0.6, tone: "hi" })}</g>`);
  return out.join("");
}

function pivotBase() {
  const out = [];
  out.push(S(k.cylinder(PV[0], PV[1], 20, 0, 2.4, P, 56, 0.5), { tone: "lo" }));
  out.push(Ln(k.ring(PV[0], PV[1], 16.5, 2.4, P, 56), { tone: "faint" }));
  const bolts = [0, 1, 2, 3].map((i) => [PV[0] + 18 * Math.cos(i * Math.PI / 2 + 0.6), PV[1] + 18 * Math.sin(i * Math.PI / 2 + 0.6)]);
  out.push(D(bolts.map(([x, y]) => at([x, y, 2.4])), { size: 0.45 }));
  // anti-skate dial
  const AS = [PV[0] - 26, PV[1] - 8];
  out.push(S(k.cylinder(AS[0], AS[1], 6, 0, 6, P, 32, 0.4), { tone: "mid" }));
  out.push(Ln(k.knurl(AS[0], AS[1], 6, 1, 5, 28, P), { tone: "lo" }));
  const t = k.radialTicks(AS[0], AS[1], 5.2, 12, 4, 6, [1, 2], P);
  out.push(Ln(t.minor, { tone: "lo" }), Ln(t.major, { tone: "mid" }));
  // cue lever housing
  const cue = { x: PV[0] + 22, y: PV[1] + 4, w: 10, d: 20, r: 2 };
  out.push(S(k.slabOf(cue, 0, 7, P, 3, 0.5), { tone: "mid" }));
  out.push(D([at([cue.x + 5, cue.y + 3, 7]), at([cue.x + 5, cue.y + 17, 7])], { size: 0.4 }));
  out.push(`<g data-part="cue">${S(k.slabOf({ x: cue.x + 3, y: cue.y + 5, w: 4, d: 14, r: 1.5 }, 7, 2.4, P, 3), { tone: "hi", crease: "lo" })}</g>`);
  // arm rest: post and cradle
  out.push(S(k.cylinder(REST[0], REST[1], 5, 0, 2, P, 24), { tone: "lo" }));
  out.push(S(k.cylinder(REST[0], REST[1], 2.2, 2, ARM_Z - 4, P, 18), { tone: "mid", crease: "none" }));
  out.push(Ln(k.sideArc(REST[0], REST[1], 2.2, 12, P, 10), { tone: "lo" }));
  out.push(S(k.slabOf({ x: REST[0] - 4, y: REST[1] - 3, w: 8, d: 6, r: 1.5 }, ARM_Z - 2, 2, P, 3, 0.3), { tone: "mid" }));
  return out.join("");
}

function tower() {
  const out = [];
  out.push(S(k.cylinder(PV[0], PV[1], 9, 2.4, ARM_Z - 5.4, P, 40), { tone: "mid", crease: "none" }));
  out.push(S(k.cylinder(PV[0], PV[1], 11.5, 10, 6, P, 48, 0.4), { tone: "mid" }));
  out.push(Ln(k.knurl(PV[0], PV[1], 11.5, 10.8, 15.2, 44, P), { tone: "lo" }));
  out.push(Ln(k.sideArc(PV[0], PV[1], 9, 18.5, P, 20), { tone: "lo" }));
  return out.join("");
}

// ---------- figure ----------
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "에픽하이 앨범이 걸린 LP 턴테이블. 플래터 위 레코드 라벨에 앨범 커버가 있고, 오른쪽 뒤 피벗에서 톤암이 나와 있다. 톤암을 누르면 바늘이 레코드 위로 내려가 음악이 재생되고, 다시 누르면 들려서 암 레스트로 돌아가며 멈춘다.",
  body: [
    plinth(),
    `<g data-part="lid-back" class="lp-lid" aria-hidden="true"></g>`,
    pivotBase(),
    platter(),
    controls(),
    `<g data-part="arm-back"></g>`,
    tower(),
    `<g data-part="arm-front" class="lp-arm" tabindex="0" role="button" aria-label="톤암: 눌러서 재생 또는 정지" aria-pressed="false"></g>`,
    `<g data-part="lid-front" class="lp-lid" aria-hidden="true"></g>`,
  ],
});

const CONST = { P, C, PV, L, ARM_Z, REST_PHI, LIFT, REC_R, LABEL_R, REC_TOP: REC_Z[1], PLATTER_R, PLATTER, FADER, LID };

const LIVE = String.raw`
const { P, C, PV, L, ARM_Z, REST_PHI, LIFT, REC_TOP } = K;
const rad = (d) => d * Math.PI / 180;
const stage = document.querySelector(".iso-stage");
const svgEl = stage.querySelector("svg");
const $ = (s) => svgEl.querySelector(s);
const armBack = $('[data-part="arm-back"]');
const armFront = $('[data-part="arm-front"]');
const spin = $('[data-part="spin"]');
const art = $('[data-part="art"]');
const labelText = $('[data-part="label-text"]');
const strobeDots = $('[data-part="strobe-dots"]');
const cueEl = $('[data-part="cue"]');
const startEl = $('[data-part="start"]');
const readout = document.querySelector("[data-readout]");
// ----- tonearm geometry -----
function bar(phi, s0, s1, o0, o1) {
  const u = [Math.cos(phi), Math.sin(phi)], n = [-Math.sin(phi), Math.cos(phi)];
  const p = (s, o) => [PV[0] + u[0] * s + n[0] * o, PV[1] + u[1] * s + n[1] * o];
  return [p(s0, o0), p(s1, o0), p(s1, o1), p(s0, o1)];
}
function roundBar(phi, s0, s1, half, steps = 6) {
  // a stadium along the arm, for the tube and the counterweight
  const u = [Math.cos(phi), Math.sin(phi)], n = [-Math.sin(phi), Math.cos(phi)];
  const pts = [];
  const cap = (s, from) => {
    for (let i = 0; i <= steps; i++) {
      const a = from + (i / steps) * Math.PI;
      const cu = Math.cos(a) * half, cn = Math.sin(a) * half;
      pts.push([PV[0] + u[0] * (s + cu) + n[0] * cn, PV[1] + u[1] * (s + cu) + n[1] * cn]);
    }
  };
  cap(s1 - half, -Math.PI / 2);
  cap(s0 + half, Math.PI / 2);
  return pts;
}
const tip = (phi, s, o = 0) => { const u = [Math.cos(phi), Math.sin(phi)], n = [-u[1], u[0]]; return [PV[0] + u[0] * s + n[0] * o, PV[1] + u[1] * s + n[1] * o]; };
function drawArm(phiDeg, lift) {
  const phi = rad(phiDeg);
  const z = ARM_Z + lift;
  const back = [];
  back.push(solidSvg(extrude(roundBar(phi, -14, -4, 1.6), z + 0.4, 2.4, P), { tone: "mid", crease: "none" }));
  back.push(solidSvg(extrude(roundBar(phi, -36, -16, 7.5, 8), z - 6, 14, P), { tone: "mid", crease: "lo" }));
  back.push(lineSvg([-31, -26, -21].map((s) => onTop([tip(phi, s, -7.3), tip(phi, s, 7.3)], z + 8, P)).join(""), { tone: "lo" }));
  back.push(lineSvg(onTop([tip(phi, -36, 0), tip(phi, -33, 0)], z + 8, P), { tone: "hi" }));
  armBack.innerHTML = back.join("");
  const front = [];
  // arm tube from the gimbal to the headshell
  front.push(solidSvg(extrude(roundBar(phi, 4, L - 15, 1.7), z, 3.4, P), { tone: "hi", crease: "faint" }));
  front.push(lineSvg(onTop([tip(phi, 10, 0), tip(phi, L - 19, 0)], z + 3.4, P), { tone: "faint" }));
  // cartridge body and stylus (the lit part)
  const stylus = tip(phi, L, 0);
  front.push(solidSvg(cylinder(stylus[0], stylus[1], 0.7, REC_TOP + lift, z - 8.8 - REC_TOP, P, 10), { tone: "hi", lit: true, crease: "none" }));
  front.push(solidSvg(extrude(bar(phi, L - 9, L + 3, -3.2, 3.2), z - 8.8, 8, P), { tone: "hi", lit: true, crease: "lo" }));
  front.push(dotsSvg([iso([...tip(phi, L - 3, -3.2), z - 4.8], P)], { size: 0.4, tone: "lo" }));
  // headshell plate and finger lift
  front.push(solidSvg(extrude(bar(phi, L - 16, L + 5, -5, 5), z - 0.8, 1.8, P), { tone: "mid", crease: "lo" }));
  front.push(dotsSvg([tip(phi, L - 6, -3), tip(phi, L - 6, 3), tip(phi, L + 1.5, -3), tip(phi, L + 1.5, 3)].map(([x, y]) => iso([x, y, z + 1], P)), { size: 0.45 }));
  front.push(solidSvg(extrude(bar(phi, L - 8, L - 3, -5, -13), z + 0.2, 1, P), { tone: "mid", crease: "none" }));
  // gimbal yoke over the arm root
  front.push(solidSvg(cylinder(PV[0], PV[1], 6.5, ARM_Z - 3, 11.4, P, 32, 0.5), { tone: "hi", crease: "lo" }));
  front.push(lineSvg(ring(PV[0], PV[1], 3, ARM_Z + 8.4, P, 20), { tone: "mid" }));
  front.push(dotsSvg([iso([PV[0], PV[1], ARM_Z + 8.4], P)], { size: 0.5, tone: "hi" }));
  // a wide invisible stroke along the arm, so it is easy to hit
  const hitPts = [tip(phi, -20, 0), tip(phi, L + 4, 0)].map(([x, y]) => iso([x, y, z + 1], P));
  front.push('<path class="lp-hit" d="M' + hitPts[0].join(" ") + "L" + hitPts[1].join(" ") + '"/>');
  armFront.innerHTML = front.join("");
  cueEl.setAttribute("transform", translateAlong(P, [0, 0, lift * 0.5]));
}
const radiusAt = (phiDeg) => { const s = tip(rad(phiDeg), L); return Math.hypot(s[0] - C[0], s[1] - C[1]); };
function phiForRadius(r) {
  let lo = REST_PHI, hi = Math.atan2(C[1] - PV[1], C[0] - PV[0]) * 180 / Math.PI; // nearest approach to the spindle
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (radiusAt(mid) > r) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const LEAD_IN = phiForRadius(81.5), LEAD_OUT = phiForRadius(K.LABEL_R + 4);

// ----- strobe dots on the platter rim -----
function drawStrobe(turn) {
  const [vx, vy] = towardViewer(P);
  const pts = [];
  for (let row of [4.2, 7.4]) {
    for (let i = 0; i < 90; i++) {
      const a = turn + (i / 90) * Math.PI * 2 + (row > 5 ? Math.PI / 90 : 0);
      const face = Math.cos(a) * vx + Math.sin(a) * vy;
      if (face < 0.08) continue;
      const p = iso([C[0] + K.PLATTER_R * Math.cos(a), C[1] + K.PLATTER_R * Math.sin(a), row], P);
      pts.push([p[0], p[1], Math.min(1, (face - 0.08) * 3)]);
    }
  }
  strobeDots.innerHTML = dotsSvg(pts, { size: 0.42, tone: "hi" });
}

// ----- record label and its rim text -----
const rimText = $('[data-part="rim-text"]');
function paintLabel(song) {
  const url = song && song.art ? song.art : "";
  art.setAttribute("href", url);
  art.style.display = url ? "" : "none";
  labelText.textContent = url ? "" : (song ? song.title.split(" (")[0] : "EPIK HIGH");
  svgEl.querySelector(".lp-label-ground").style.fill = song ? "hsl(" + song.hue + " 42% 46%)" : "";
  const parts = song ? [song.title, song.album, song.year] : [];
  rimText.textContent = ["EPIK HIGH", ...parts.filter(Boolean), "33⅓ RPM", ""].join("  ·  ").toUpperCase();
}

// ----- record sleeve: slides in from the back, the label changes under it, it slides away -----
const sleeve = $('[data-part="sleeve"]');
const sleeveArt = $('[data-part="sleeve-art"]');
const spindle = $('[data-part="spindle"]');
const SWAP_MS = 1000, TRAVEL = ${SLEEVE_TRAVEL};
let sleeveRun = 0;
function swapRecord(song) {
  const run = ++sleeveRun;
  sleeveArt.setAttribute("href", song && song.art ? song.art : "");
  if (EPIK.still.matches) { paintLabel(song); return; }
  const t0 = performance.now(), IN = 420, HOLD = 160, OUT = 420;
  let swapped = false;
  const easeOut = (x) => 1 - Math.pow(1 - x, 3), easeIn = (x) => x * x * x;
  (function frame(now) {
    if (run !== sleeveRun) return;
    const t = now - t0;
    let y, a;
    if (t < IN) { const x = easeOut(t / IN); y = -TRAVEL * (1 - x); a = Math.min(1, x * 2.2); }
    else if (t < IN + HOLD) { y = 0; a = 1; if (!swapped) { swapped = true; paintLabel(song); } }
    else { const x = Math.min(1, (t - IN - HOLD) / OUT); y = -TRAVEL * easeIn(x); a = Math.min(1, (1 - x) * 2.2); if (!swapped) { swapped = true; paintLabel(song); } }
    sleeve.setAttribute("transform", "translate(0 " + y.toFixed(2) + ")");
    sleeve.style.opacity = a.toFixed(3);
    spindle.style.opacity = (1 - Math.min(1, a * 1.5) * (y > -40 ? 1 : 0)).toFixed(3);
    if (t < IN + HOLD + OUT) requestAnimationFrame(frame); else { sleeve.style.opacity = "0"; spindle.style.opacity = "1"; }
  })(t0);
}

// ----- engine hookup -----
let armKey = "";
const engine = EPIK.createEngine({
  restPhi: REST_PHI, leadIn: LEAD_IN, leadOut: LEAD_OUT, swapMs: SWAP_MS,
  // where a needle at this angle sits on the record: 0 outer groove … 1 inner, null off the record
  fractionAt(phi) {
    const r = radiusAt(phi);
    if (r > K.REC_R - 0.5 || r < K.LABEL_R + 2) return null;
    return Math.min(1, Math.max(0, (phi - LEAD_IN) / (LEAD_OUT - LEAD_IN)));
  },
  onRecord(song, { swap } = {}) {
    if (swap) swapRecord(song); else { sleeveArt.setAttribute("href", song && song.art ? song.art : ""); paintLabel(song); }
  },
  onDraw(st, info) {
    const key = st.phi.toFixed(3) + "/" + st.lift.toFixed(4);
    if (key !== armKey) { drawArm(st.phi, st.lift * LIFT); armKey = key; }
    spin.setAttribute("transform", "rotate(" + st.turn.toFixed(2) + " " + C[0] + " " + C[1] + ")");
    drawStrobe(rad(st.turn));
    svgEl.toggleAttribute("data-on", st.motor);
    armFront.setAttribute("aria-pressed", String(info.playing));
    const text = (info.rpm > 0.5 ? info.rpm.toFixed(1) : "0.0") + " RPM · " + EPIK.fmt(info.t) + " / " + (info.total ? EPIK.fmt(info.total) : "-:--");
    if (readout.textContent !== text) readout.textContent = text;
  },
});
// pointer → arm angle: undo the iso projection on the plane the lifted arm moves in
const svgPt = svgEl.createSVGPoint();
function phiAtPointer(e) {
  svgPt.x = e.clientX; svgPt.y = e.clientY;
  const p = svgPt.matrixTransform(svgEl.getScreenCTM().inverse());
  const { sinA, cosA, sinE, cosE, k } = cameraOf(P);
  const z = ARM_Z + LIFT;
  const u = (p.x - P.origin[0]) / k, v = ((p.y - P.origin[1]) / k + z * cosE) / sinE;
  const x = u * sinA + v * cosA, y = -u * cosA + v * sinA;
  return Math.atan2(y - PV[1], x - PV[0]) * 180 / Math.PI;
}
EPIK.bindArm(armFront, { engine, phiAt: phiAtPointer, min: REST_PHI - 4, max: Math.atan2(C[1] - PV[1], C[0] - PV[0]) * 180 / Math.PI });
EPIK.onPress(startEl, engine.toggle);
EPIK.backdrop(document.querySelector("[data-epik=fx]"), { rain: "rgba(140,140,140,.32)", snow: "rgba(160,160,160,.55)", star: "rgba(170,170,170,.75)", density: 0.8 });
// ----- dust cover: closes slowly when the deck sits idle, opens when you reach for it -----
const lidBack = $('[data-part="lid-back"]'), lidFront = $('[data-part="lid-front"]');
const LID = K.LID;
let lidA = LID.open, lidTo = LID.open, lidRaf = 0, lidIdle = 0, lidPhase = "";
function lidPt(x, dy, dz, deg) { const t = deg * Math.PI / 180; return [x, LID.hy + dy * Math.cos(t) - dz * Math.sin(t), LID.hz + dy * Math.sin(t) + dz * Math.cos(t)]; }
function drawLid(a) {
  const c = {};
  for (const [xn, x] of [["l", LID.x0], ["r", LID.x1]]) for (const [yn, dy] of [["b", 0], ["f", LID.D]]) for (const [zn, dz] of [["d", 0], ["u", LID.H]]) c[xn + yn + zn] = lidPt(x, dy, dz, a);
  const faces = [
    ["top", ["lbu", "rbu", "rfu", "lfu"]], ["front", ["lfd", "rfd", "rfu", "lfu"]], ["back", ["lbd", "rbd", "rbu", "lbu"]],
    ["left", ["lbd", "lfd", "lfu", "lbu"]], ["right", ["rbd", "rfd", "rfu", "rbu"]],
  ].map(([name, ks]) => {
    const pts = ks.map((key) => c[key]);
    const mid = pts.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4, m[2] + p[2] / 4], [0, 0, 0]);
    return { name, d: pathOf(pts.map((p) => iso(p, P)), true), depth: depthOf(mid, P) };
  }).sort((x, y) => x.depth - y.depth);
  const html = faces.map((fc) => '<path class="lp-lid-face" data-face="' + fc.name + '" d="' + fc.d + '"/>').join("") +
    '<path class="lp-lid-glint" d="' + pathOf([lidPt(LID.x0 + 20, LID.D * 0.18, LID.H, a), lidPt(LID.x0 + 120, LID.D * 0.82, LID.H, a)].map((p) => iso(p, P))) + '"/>';
  const front = a < 30;
  (front ? lidFront : lidBack).innerHTML = html;
  (front ? lidBack : lidFront).innerHTML = "";
}
function runLid() {
  if (lidRaf) return;
  let last = 0;
  const tick = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    const speed = lidTo > lidA ? 0.22 : 0.9; // opens quickly, closes slowly
    lidA = EPIK.still.matches ? lidTo : lidA + (lidTo - lidA) * (1 - Math.exp(-dt / speed));
    if (Math.abs(lidA - lidTo) < 0.05) lidA = lidTo;
    drawLid(lidA);
    if (lidA !== lidTo) lidRaf = requestAnimationFrame(tick);
    else { lidRaf = 0; if (lidTo === 0) EPIK.sfx.play("rest"); }
  };
  lidRaf = requestAnimationFrame(tick);
}
// Until the visitor opens or closes the cover by hand it looks after itself (opens when
// the deck moves, closes after a quiet spell). Once they have, it stays where they put it;
// the deck plays fine with the cover down, as a real one does.
let lidAuto = true;
const lidBtn = document.querySelector("[data-epik=lid]");
function paintLidBtn() {
  if (!lidBtn) return;
  const open = lidTo > 0;
  lidBtn.setAttribute("aria-pressed", String(!open));
  lidBtn.querySelector("span").textContent = open ? "덮개 닫기" : "덮개 열기";
}
function setLid(open) {
  clearTimeout(lidIdle); lidIdle = 0;
  const to = open ? LID.open : 0;
  if (lidTo === to) return;
  lidTo = to;
  if (open) EPIK.sfx.play("lift");
  runLid(); paintLidBtn();
}
const openLid = () => setLid(true);
function closeSoon() {
  clearTimeout(lidIdle);
  if (!lidAuto) return;
  lidIdle = setTimeout(() => { if (lidAuto && engine.state.phase === "rest" && !engine.isOn() && !document.hidden) setLid(false); }, 9000);
}
function toggleLid() { lidAuto = false; setLid(!(lidTo > 0)); }
if (lidBtn) lidBtn.addEventListener("click", () => { EPIK.sfx.play("click"); toggleLid(); });
// pressing the cover itself lifts or lowers it
[lidBack, lidFront].forEach((g) => g.addEventListener("click", (e) => { if (e.target.closest(".lp-lid-face")) toggleLid(); }));
document.addEventListener("keydown", (e) => {
  const t = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
  if (e.key === "l" || e.key === "L") { EPIK.sfx.play("click"); toggleLid(); }
});
window.addEventListener("epik:frame", () => {
  const ph = engine.state.phase;
  if (ph !== lidPhase) {
    lidPhase = ph;
    if (!lidAuto) return;
    if (ph === "rest" && !engine.isOn()) closeSoon(); else openLid();
  }
});
drawLid(lidA);
paintLidBtn();
closeSoon();
window.LP = engine;
EPIK.mount({ engine, rowThumb: 100, nowThumb: 200 });

// ----- volume fader: the knob slides along the track's world y axis -----
const { FADER } = K;
const faderKnob = $('[data-part="fader-knob"]');
EPIK.bindFader(svgEl, {
  el: $('[data-part="fader"]'),
  from: iso([FADER.x, FADER.y0, FADER.z], P),
  to: iso([FADER.x, FADER.y1, FADER.z], P),
  place(v) {
    const y = FADER.y1 + (FADER.y0 - FADER.y1) * v;
    faderKnob.setAttribute("transform", translateAlong(P, [0, y - FADER.rest, 0]));
  },
});
`;

export function buildAnatomy() {
  return { svg, live: "const K = " + JSON.stringify(CONST) + ";\n" + LIVE };
}
