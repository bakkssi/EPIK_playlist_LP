// Frutiger Aero deck: drives the top-down SVG turntable from EPIK's engine.
// Expects `const DECK = {...}` before it (written by build.mjs).
(function () {
  "use strict";
  const { C, PV, L, REST_PHI, REC_R, LABEL_R } = DECK;
  const svg = document.querySelector(".ae-deck");
  const $ = (s) => svg.querySelector(s);
  const spin = $('[data-part="spin"]');
  const arm = $('[data-part="arm"]');
  const shadow = $('[data-part="arm-shadow"]');
  const art = $('[data-part="art"]');
  const labelText = $('[data-part="label-text"]');
  const lcd = $('[data-part="lcd"]');
  const cue = $('[data-part="cue"]');
  const power = $('[data-part="start"]');
  const rad = (d) => (d * Math.PI) / 180;

  // the arm angle at which the stylus sits on a given groove radius
  const radiusAt = (phi) => Math.hypot(PV[0] + L * Math.cos(rad(phi)) - C[0], PV[1] + L * Math.sin(rad(phi)) - C[1]);
  function phiForRadius(r) {
    let lo = REST_PHI, hi = (Math.atan2(C[1] - PV[1], C[0] - PV[0]) * 180) / Math.PI; // nearest approach to the spindle
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (radiusAt(mid) > r) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  let lastArm = "";
  // While playing, the needle stays on one groove in the lower right of the record
  // (radius 108) instead of travelling inward with the song.
  const PLAY_PHI = phiForRadius(108);
  const OUTER = REC_R - 4, INNER = LABEL_R + 6;

  // ----- record label and its rim text -----
  const rimText = $('[data-part="rim-text"]');
  function paintLabel(song) {
    const url = song && song.art ? song.art : "";
    art.setAttribute("href", url);
    art.style.display = url ? "" : "none";
    labelText.textContent = url ? "" : song ? song.title.split(" (")[0] : "EPIK HIGH";
    $(".ae-label-ground").style.fill = song ? "hsl(" + song.hue + " 60% 55%)" : "";
    const parts = song ? [song.title, song.album, song.year] : [];
    rimText.textContent = ["EPIK HIGH", ...parts.filter(Boolean), "33⅓ RPM", ""].join("  ·  ");
  }

  // ----- record sleeve: glides in from the left, the label changes under it, it glides away -----
  const sleeve = $('[data-part="sleeve"]');
  const sleeveArt = $('[data-part="sleeve-art"]');
  const spindle = $('[data-part="spindle"]');
  let sleeveRun = 0;
  function swapRecord(song) {
    const run = ++sleeveRun;
    sleeveArt.setAttribute("href", song && song.art ? song.art : "");
    if (EPIK.still.matches) { paintLabel(song); return; }
    const t0 = performance.now(), IN = 440, HOLD = 140, OUT = 420, T = DECK.SLEEVE_TRAVEL;
    let swapped = false;
    const easeOut = (x) => 1 - Math.pow(1 - x, 3), easeIn = (x) => x * x * x;
    (function frame(now) {
      if (run !== sleeveRun) return;
      const t = now - t0;
      let x, a;
      if (t < IN) { const k = easeOut(t / IN); x = -T * (1 - k); a = Math.min(1, k * 3); }
      else if (t < IN + HOLD) { x = 0; a = 1; if (!swapped) { swapped = true; paintLabel(song); } }
      else { const k = Math.min(1, (t - IN - HOLD) / OUT); x = T * easeIn(k); a = Math.min(1, (1 - k) * 3); if (!swapped) { swapped = true; paintLabel(song); } }
      sleeve.setAttribute("transform", "translate(" + x.toFixed(2) + " 0)");
      sleeve.style.opacity = a.toFixed(3);
      spindle.style.opacity = Math.abs(x) < 200 ? "0" : "1";
      if (t < IN + HOLD + OUT) requestAnimationFrame(frame); else { sleeve.style.opacity = "0"; spindle.style.opacity = "1"; }
    })(t0);
  }

  const engine = EPIK.createEngine({
    restPhi: REST_PHI,
    leadIn: PLAY_PHI,
    leadOut: PLAY_PHI,
    fixedDrop: true,
    swapMs: 1000,
    // where a dropped needle sits on the record: 0 outer groove … 1 inner, null off the record
    fractionAt(phi) {
      const r = radiusAt(phi);
      if (r > REC_R - 1 || r < LABEL_R + 3) return null;
      return Math.min(1, Math.max(0, (OUTER - r) / (OUTER - INNER)));
    },
    onRecord(song, { swap } = {}) {
      if (swap) swapRecord(song); else { sleeveArt.setAttribute("href", song && song.art ? song.art : ""); paintLabel(song); }
    },
    onDraw(st, info) {
      const key = st.phi.toFixed(3) + "/" + st.lift.toFixed(4);
      if (key !== lastArm) {
        lastArm = key;
        const s = 1 + st.lift * 0.025;
        arm.setAttribute("transform", "translate(" + PV[0] + " " + PV[1] + ") rotate(" + st.phi.toFixed(3) + ") scale(" + s.toFixed(4) + ")");
        const dx = 3 + st.lift * 9, dy = 5 + st.lift * 11;
        shadow.setAttribute("transform", "translate(" + (PV[0] + dx).toFixed(2) + " " + (PV[1] + dy).toFixed(2) + ") rotate(" + st.phi.toFixed(3) + ")");
        shadow.style.opacity = (0.32 - st.lift * 0.12).toFixed(3);
        cue.setAttribute("transform", "translate(0 " + (st.lift * 18).toFixed(2) + ")");
      }
      spin.setAttribute("transform", "rotate(" + st.turn.toFixed(2) + " " + C[0] + " " + C[1] + ")");
      svg.toggleAttribute("data-on", st.motor);
      svg.style.setProperty("--spin", (st.omega / 200).toFixed(3));
      arm.setAttribute("aria-pressed", String(info.playing));
      const text = (info.rpm > 0.5 ? info.rpm.toFixed(1) : "33⅓") + " · " + EPIK.fmt(info.t);
      if (lcd.textContent !== text) lcd.textContent = text;
    },
  });
  const pt = svg.createSVGPoint();
  const phiAtPointer = (e) => {
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return (Math.atan2(p.y - PV[1], p.x - PV[0]) * 180) / Math.PI;
  };
  EPIK.bindArm(arm, { engine, phiAt: phiAtPointer, min: REST_PHI - 4, max: (Math.atan2(C[1] - PV[1], C[0] - PV[0]) * 180) / Math.PI });
  EPIK.onPress(power, engine.toggle);
  EPIK.backdrop(document.querySelector("[data-epik=fx]"), { rain: "rgba(225,240,255,.6)", snow: "rgba(255,255,255,.95)", star: "rgba(255,255,255,.95)" });
  window.LP = engine;
  EPIK.mount({ engine, rowThumb: 100, nowThumb: 200, sound: "aero" });

  // volume fader on the deck: the knob slides on the track, the aqua fill shows the level
  const F = DECK.FADER;
  const faderKnob = $('[data-part="fader-knob"]');
  const faderFill = $('[data-part="fader-fill"]');
  EPIK.bindFader(svg, {
    el: $('[data-part="fader"]'),
    from: [F.x, F.y0],
    to: [F.x, F.y1],
    place(v) {
      const y = F.y1 + (F.y0 - F.y1) * v;
      faderKnob.setAttribute("transform", "translate(0 " + (y - F.rest).toFixed(2) + ")");
      faderFill.setAttribute("y", y.toFixed(2));
      faderFill.setAttribute("height", Math.max(0, 374 - y).toFixed(2));
    },
  });

  // floating bubbles in the sky
  const sky = document.querySelector(".ae-bubbles");
  if (sky && !EPIK.still.matches) {
    for (let i = 0; i < 18; i++) {
      const b = document.createElement("span");
      const size = 14 + Math.random() * 54;
      b.style.cssText = "--s:" + size.toFixed(0) + "px;--x:" + (Math.random() * 100).toFixed(1) + "vw;--d:" + (14 + Math.random() * 18).toFixed(1) + "s;--delay:-" + (Math.random() * 30).toFixed(1) + "s;--drift:" + ((Math.random() - 0.5) * 80).toFixed(0) + "px";
      sky.appendChild(b);
    }
  }
})();
