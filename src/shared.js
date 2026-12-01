// EPIK_playlist_LP — shared browser code for both styles.
// Inlined into each page by build.mjs, after `window.EPIK_SONGS = [...]`.
// Provides: filters + playlist UI, iTunes lookup, one <audio>, the turntable
// motion engine (platter, tonearm swing and cue lift), and the play bar.
(function () {
  "use strict";
  const SONGS = window.EPIK_SONGS;
  SONGS.forEach((s, i) => { s.id = i; s.hue = (i * 47) % 360; });

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } },
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const fmt = (t) => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- audio ----------
  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = Math.min(1, Math.max(0, store.get("epik-volume", 0.8)));
  audio.muted = !!store.get("epik-muted", false);
  const SIM_LENGTH = 30; // seconds, when a song has no preview

  // ---------- media: full song on YouTube, 30-second preview as fallback ----------
  // One interface over two players. A song plays from YouTube when it has a `yt`
  // id and the embed works; otherwise from its iTunes preview in `audio`.
  // YouTube embeds need an http(s) page, so file:// always uses previews.
  const media = (() => {
    const canYT = /^https?:$/.test(location.protocol);
    let yt = null, ytReady = false, song = null, mode = "none"; // "yt" | "audio" | "none"
    let wantPlay = false, pendingSeek = 0, ytState = -1, ours = 0, box = null;
    const log = []; // recent player state changes, for debugging
    const fire = (name, detail) => window.dispatchEvent(new CustomEvent("epik:media-" + name, { detail }));
    const useYT = (s) => canYT && s && s.yt && !s.ytFailed;

    function applyVolume() {
      if (!yt || !ytReady) return;
      yt.setVolume(Math.round(audio.volume * 100));
      if (audio.muted) yt.mute(); else yt.unMute();
    }
    function loadAPI() {
      if (!canYT || window.YT || document.getElementById("yt-api")) return;
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); createPlayer(); };
      const el = document.createElement("script");
      el.id = "yt-api";
      el.src = "https://www.youtube.com/iframe_api";
      el.onerror = () => { fire("source"); };
      document.head.appendChild(el);
    }
    function createPlayer() {
      if (!box || yt) return;
      const host = document.createElement("div");
      box.innerHTML = "";
      box.appendChild(host);
      yt = new YT.Player(host, {
        width: "100%", height: "100%",
        videoId: useYT(song) ? song.yt : undefined,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 1, origin: location.origin },
        events: {
          onReady() { ytReady = true; applyVolume(); if (useYT(song)) { mode = "yt"; if (wantPlay) startYT(); } fire("source"); },
          onStateChange(e) {
            ytState = e.data;
            log.push([Math.round(performance.now()), e.data, wantPlay, Date.now() - ours]); if (log.length > 20) log.shift();
            if (e.data === YT.PlayerState.ENDED) fire("ended");
            // the visitor used the video's own controls: tell the turntable
            if (Date.now() - ours > 800 && mode === "yt") {
              if (e.data === YT.PlayerState.PLAYING && !wantPlay) fire("remote", "play");
              if (e.data === YT.PlayerState.PAUSED && wantPlay) fire("remote", "pause");
            }
            fire("tick");
          },
          onError() {
            // embedding not allowed or video gone: fall back to the preview
            if (song) song.ytFailed = true;
            switchToAudio();
          },
        },
      });
    }
    function startYT() {
      ours = Date.now();
      yt.playVideo();
      if (pendingSeek) { const t = pendingSeek; pendingSeek = 0; yt.seekTo(t, true); }
    }
    function switchToAudio() {
      const t = mode === "yt" && ytReady ? yt.getCurrentTime() : 0;
      if (yt && ytReady) { ours = Date.now(); yt.stopVideo(); }
      mode = song && song.preview ? "audio" : "none";
      audio.src = mode === "audio" ? song.preview : "";
      if (mode === "audio") { audio.load(); if (t && t < 30) audio.currentTime = t; if (wantPlay) audio.play().catch(() => {}); }
      fire("source");
    }

    return {
      mount(el) { box = el; if (canYT) { box.innerHTML = '<div class="yt-wait">YouTube 플레이어 불러오는 중…</div>'; loadAPI(); if (window.YT && YT.Player) createPlayer(); } else box.innerHTML = '<div class="yt-wait">파일로 열면 YouTube를 쓸 수 없어 30초 미리듣기로 재생합니다. 서버나 GitHub Pages에서 열면 전곡이 재생됩니다.</div>'; },
      set(s) {
        song = s; pendingSeek = 0; wantPlay = false;
        audio.pause();
        if (useYT(s)) {
          mode = "yt";
          audio.removeAttribute("src"); audio.load();
          if (ytReady) { ours = Date.now(); yt.cueVideoById(s.yt); }
        } else {
          if (yt && ytReady) { ours = Date.now(); yt.stopVideo(); }
          mode = s && s.preview ? "audio" : "none";
          audio.src = mode === "audio" ? s.preview : "";
          if (mode === "audio") audio.load();
        }
        fire("source");
      },
      refresh(s) { // the song gained a preview or art after it was set
        song = s;
        if (mode === "none" && !useYT(s) && s.preview) { mode = "audio"; audio.src = s.preview; audio.load(); fire("source"); }
      },
      play() {
        wantPlay = true;
        if (mode === "yt") { if (ytReady) startYT(); }
        else if (mode === "audio") audio.play().catch(() => { /* blocked until the visitor interacts */ });
      },
      pause() {
        wantPlay = false;
        if (mode === "yt" && ytReady) { ours = Date.now(); yt.pauseVideo(); }
        audio.pause();
      },
      get mode() { return mode; },
      get playable() { return mode !== "none"; },
      get ready() { return mode !== "yt" || ytReady; },
      get time() {
        if (mode === "yt") return ytReady ? (ytState === YT.PlayerState.CUED || ytState === -1 ? pendingSeek : yt.getCurrentTime() || 0) : pendingSeek;
        return mode === "audio" ? audio.currentTime || 0 : 0;
      },
      get duration() {
        if (mode === "yt") return ytReady ? yt.getDuration() || 0 : 0;
        return mode === "audio" ? audio.duration || 0 : 0;
      },
      seek(t) {
        if (mode === "yt") {
          if (ytReady && (ytState === YT.PlayerState.PLAYING || ytState === YT.PlayerState.PAUSED || ytState === YT.PlayerState.BUFFERING)) { ours = Date.now(); yt.seekTo(t, true); }
          else pendingSeek = t;
        } else if (mode === "audio") audio.currentTime = t;
      },
      applyVolume,
      log,
    };
  })();
  // ---------- volume: one setter shared by the play bar and the deck faders ----------
  function setVolume(v, { mute } = {}) {
    audio.volume = Math.min(1, Math.max(0, v));
    audio.muted = mute === undefined ? (audio.volume > 0 ? false : audio.muted) : mute;
    store.set("epik-volume", audio.volume); store.set("epik-muted", audio.muted);
    media.applyVolume();
    window.dispatchEvent(new CustomEvent("epik:volume", { detail: { volume: audio.volume, muted: audio.muted } }));
  }

  // ---------- sound effects: synthesized with Web Audio, no sound files ----------
  // Two sound sets. "basic" is mechanical: switch clicks, the cue lever, a needle
  // thump and vinyl crackle. "aero" is glassy: bubble pops, glass pings, an airy
  // whoosh and a soft chime. Effects follow the music volume and can be turned off.
  const sfx = (() => {
    let ctx = null, out = null, theme = "basic", on = store.get("epik-sfx", true);
    let crackleSrc = null, crackleGain = null, noiseBuf = null, crackleBuf = null;
    const level = () => (audio.muted ? 0 : audio.volume);
    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        out = ctx.createGain();
        out.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      out.gain.value = 0.55 * level();
      return ctx;
    }
    function noise() {
      if (noiseBuf) return noiseBuf;
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return noiseBuf;
    }
    function env(gain, t, attack, peak, decay) {
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peak, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    }
    function tone(freq, { type = "sine", dur = 0.15, peak = 0.2, attack = 0.004, bend = 0, delay = 0 } = {}) {
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + bend), t + attack + dur);
      env(g, t, attack, peak, dur);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + attack + dur + 0.05);
    }
    function hiss({ dur = 0.05, peak = 0.2, filter = "bandpass", freq = 1000, to = 0, q = 1, attack = 0.002, delay = 0 } = {}) {
      const t = ctx.currentTime + delay;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise();
      f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + attack + dur);
      env(g, t, attack, peak, dur);
      s.connect(f).connect(g).connect(out);
      s.start(t, Math.random() * 0.5); s.stop(t + attack + dur + 0.05);
    }
    const SETS = {
      basic: {
        click() { hiss({ dur: 0.025, peak: 0.5, filter: "highpass", freq: 2600 }); tone(1500, { type: "square", dur: 0.012, peak: 0.04 }); },
        chip() { hiss({ dur: 0.018, peak: 0.32, filter: "highpass", freq: 3200 }); },
        lift() { tone(180, { type: "triangle", dur: 0.14, peak: 0.1, bend: 60 }); hiss({ dur: 0.16, peak: 0.08, freq: 700, q: 3 }); },
        drop() { tone(68, { dur: 0.22, peak: 0.55, bend: -28 }); hiss({ dur: 0.09, peak: 0.28, filter: "lowpass", freq: 1400 }); hiss({ dur: 0.05, peak: 0.18, filter: "highpass", freq: 3000, delay: 0.06 }); },
        rest() { tone(130, { type: "triangle", dur: 0.07, peak: 0.16 }); hiss({ dur: 0.02, peak: 0.3, filter: "highpass", freq: 2400, delay: 0.01 }); },
        motor() { tone(48, { type: "sawtooth", dur: 0.5, peak: 0.05, attack: 0.08, bend: 12 }); },
        tick() { hiss({ dur: 0.01, peak: 0.16, filter: "highpass", freq: 4200 }); },
      },
      aero: {
        click() { tone(520, { dur: 0.09, peak: 0.22, bend: 700 }); tone(1900, { dur: 0.05, peak: 0.05, delay: 0.03 }); },
        chip() { tone(1568, { dur: 0.32, peak: 0.1 }); tone(2349, { dur: 0.22, peak: 0.05, delay: 0.015 }); },
        lift() { hiss({ dur: 0.32, peak: 0.09, freq: 500, to: 2600, q: 1.4, attack: 0.06 }); },
        drop() { [784, 988, 1175].forEach((f, i) => tone(f, { dur: 0.6, peak: 0.08, delay: i * 0.05 })); tone(392, { dur: 0.4, peak: 0.06 }); },
        rest() { tone(1175, { dur: 0.18, peak: 0.08 }); tone(784, { dur: 0.3, peak: 0.08, delay: 0.1 }); },
        motor() { tone(330, { dur: 0.35, peak: 0.05, attack: 0.05, bend: 330 }); },
        tick() { tone(2200, { dur: 0.035, peak: 0.05, bend: -900 }); },
      },
    };
    // vinyl surface noise: sparse pops over a faint hiss, looped while the needle is down
    function crackleBuffer() {
      if (crackleBuf) return crackleBuf;
      const len = ctx.sampleRate * 4;
      crackleBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = crackleBuf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.08; d[i] = lp * 0.18; }
      const pops = theme === "aero" ? 28 : 70;
      for (let p = 0; p < pops; p++) {
        const at = Math.floor(Math.random() * (len - 200)), amp = (0.3 + Math.random() * 0.7) * (Math.random() < 0.15 ? 1 : 0.4);
        for (let j = 0; j < 60; j++) d[at + j] += amp * (Math.random() * 2 - 1) * Math.exp(-j / 9);
      }
      return crackleBuf;
    }
    return {
      setTheme(name) { theme = SETS[name] ? name : "basic"; },
      play(name) {
        if (!on || level() === 0 || !ensure()) return;
        const fn = SETS[theme][name];
        if (fn) fn();
      },
      crackle(want) {
        if (want && on && ensure()) {
          if (crackleSrc) return;
          crackleGain = ctx.createGain();
          crackleGain.gain.setValueAtTime(0.0001, ctx.currentTime);
          crackleGain.gain.linearRampToValueAtTime(theme === "aero" ? 0.12 : 0.22, ctx.currentTime + 0.4);
          crackleSrc = ctx.createBufferSource();
          crackleSrc.buffer = crackleBuffer(); crackleSrc.loop = true;
          crackleSrc.connect(crackleGain).connect(out);
          crackleSrc.start();
        } else if (crackleSrc) {
          const s = crackleSrc, g = crackleGain;
          crackleSrc = null;
          g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
          s.stop(ctx.currentTime + 0.4);
        }
      },
      volume() { if (ctx) out.gain.value = 0.55 * level(); },
      get on() { return on; },
      set on(v) { on = !!v; store.set("epik-sfx", on); if (!on) this.crackle(false); },
    };
  })();
  window.addEventListener("epik:volume", () => sfx.volume());

  // A press on a part that is redrawn while it moves (the tonearm). A plain
  // `click` is lost when the pressed element is replaced before the button is
  // released, so capture the pointer on the persistent group and act on release.
  function onPress(el, fn) {
    let down = null;
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
    });
    el.addEventListener("pointerup", (e) => {
      if (!down || e.pointerId !== down.id) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved < 12) fn();
    });
    el.addEventListener("pointercancel", () => { down = null; });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
  }

  // The tonearm: a short press toggles play / stop; dragging lifts the arm and
  // carries it, and letting go over the record drops the needle there (letting
  // go off the record puts it back on its rest). phiAt(e) turns a pointer event
  // into an arm angle in degrees.
  function bindArm(el, { engine, phiAt, min, max }) {
    let down = null, dragging = false;
    const clampPhi = (p) => Math.min(max, Math.max(min, p));
    el.style.touchAction = "none";
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY }; dragging = false;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
      e.preventDefault();
    });
    el.addEventListener("pointermove", (e) => {
      if (!down || e.pointerId !== down.id) return;
      if (!dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { dragging = true; engine.grab(); el.classList.add("is-held"); }
      if (dragging) engine.hold(clampPhi(phiAt(e)));
    });
    const finish = (e, cancelled) => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const wasDrag = dragging, moved = e ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 99;
      down = null; dragging = false; el.classList.remove("is-held");
      if (wasDrag) engine.drop(cancelled ? -999 : clampPhi(phiAt(e)));
      else if (!cancelled && moved < 12) engine.toggle();
    };
    el.addEventListener("pointerup", (e) => finish(e, false));
    el.addEventListener("pointercancel", (e) => finish(e, true));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); engine.toggle(); } });
  }

  // ---------- weather and time backdrop ----------
  // Sets data-weather / data-time on <body> from the filters (pages style them),
  // and draws rain, snow or stars on a full-page canvas.
  function backdrop(canvas, { rain = "rgba(255,255,255,.55)", snow = "rgba(255,255,255,.9)", star = "rgba(255,255,255,.9)", density = 1 } = {}) {
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, parts = [], kind = "", stars = [], raf = 0, last = 0;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    function size() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    }
    function seed() {
      const area = (w * h) / (1280 * 800);
      const n = Math.round((kind === "비" ? 140 : kind === "눈" ? 110 : 0) * area * density);
      parts = Array.from({ length: n }, () => fresh(true));
      stars = document.body.dataset.time === "새벽"
        ? Array.from({ length: Math.round(90 * area) }, () => ({ x: Math.random() * w, y: Math.random() * h * 0.6, r: Math.random() * 1.2 + 0.3, p: Math.random() * 6.28 }))
        : [];
    }
    function fresh(anywhere) {
      return kind === "비"
        ? { x: Math.random() * (w + 200) - 100, y: anywhere ? Math.random() * h : -20, v: 700 + Math.random() * 400, l: 10 + Math.random() * 14 }
        : { x: Math.random() * w, y: anywhere ? Math.random() * h : -10, v: 30 + Math.random() * 50, r: 1 + Math.random() * 2.6, p: Math.random() * 6.28 };
    }
    function frame(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        s.p += dt * 1.4;
        ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.p));
        ctx.fillStyle = star;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (kind === "비") {
        ctx.strokeStyle = rain; ctx.lineWidth = 1.1; ctx.lineCap = "round";
        ctx.beginPath();
        for (const p of parts) {
          p.y += p.v * dt; p.x += p.v * 0.12 * dt;
          if (p.y > h + 20) Object.assign(p, fresh(false));
          ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.l * 0.12, p.y - p.l);
        }
        ctx.stroke();
      } else if (kind === "눈") {
        ctx.fillStyle = snow;
        for (const p of parts) {
          p.p += dt; p.y += p.v * dt; p.x += Math.sin(p.p) * 18 * dt;
          if (p.y > h + 10) Object.assign(p, fresh(false));
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        }
      }
      const moving = parts.length || stars.length;
      raf = moving && !still.matches && !document.hidden ? requestAnimationFrame(frame) : 0;
    }
    function apply() {
      document.body.dataset.weather = picked.weather || "";
      document.body.dataset.time = picked.time || "";
      kind = picked.weather === "비" || picked.weather === "눈" ? picked.weather : "";
      seed();
      if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    }
    window.addEventListener("resize", size);
    window.addEventListener("epik:filters", apply);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !raf) { last = 0; raf = requestAnimationFrame(frame); } });
    size(); apply();
  }

  // A fader drawn in an SVG: `from` is the screen point of full volume, `to` of
  // silence (both in the SVG's own units). Drag anywhere on `el`, or use the keys.
  function bindFader(svg, { el, from, to, place }) {
    const dx = to[0] - from[0], dy = to[1] - from[1], len2 = dx * dx + dy * dy;
    const pt = svg.createSVGPoint();
    const valueAt = (e) => {
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const t = ((p.x - from[0]) * dx + (p.y - from[1]) * dy) / len2;
      return 1 - Math.min(1, Math.max(0, t));
    };
    let dragging = false;
    el.style.touchAction = "none";
    let tickAt = -1; // a detent click every 5% of travel
    const slide = (v) => { setVolume(v); const step = Math.round(v * 20); if (step !== tickAt) { tickAt = step; sfx.play("tick"); } };
    el.addEventListener("pointerdown", (e) => { dragging = true; el.setPointerCapture(e.pointerId); slide(valueAt(e)); e.preventDefault(); });
    el.addEventListener("pointermove", (e) => { if (dragging) slide(valueAt(e)); });
    const end = () => { dragging = false; };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("keydown", (e) => {
      const steps = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2 };
      let v = null;
      if (e.key in steps) v = audio.volume + steps[e.key];
      if (e.key === "Home") v = 1;
      if (e.key === "End") v = 0;
      if (v === null) return;
      e.preventDefault(); slide(Math.min(1, Math.max(0, v)));
    });
    const paint = () => {
      const v = audio.muted ? 0 : audio.volume;
      place(v);
      el.setAttribute("aria-valuenow", String(Math.round(v * 100)));
      el.setAttribute("aria-valuetext", "음량 " + Math.round(v * 100) + "%");
    };
    window.addEventListener("epik:volume", paint);
    paint();
  }

  audio.addEventListener("ended", () => window.dispatchEvent(new CustomEvent("epik:media-ended")));
  audio.addEventListener("timeupdate", () => window.dispatchEvent(new CustomEvent("epik:media-tick")));
  audio.addEventListener("loadedmetadata", () => window.dispatchEvent(new CustomEvent("epik:media-tick")));

  // ---------- motion engine ----------
  // phi is the tonearm angle in degrees (rest → leadIn → leadOut), lift runs 0..1.
  // fractionAt(phi): where on the record (0 outer groove … 1 inner) a needle at
  // that angle sits, or null when it is off the record. fixedDrop keeps the arm
  // where it was dropped while playing. swapMs is how long the sleeve animation
  // covers the record when the song changes.
  function createEngine({ restPhi, leadIn, leadOut, onDraw, onRecord, fractionAt, fixedDrop = false, swapMs = 0 }) {
    const RPM = 100 / 3;
    const FULL = RPM * 6; // degrees per second
    const st = { phi: restPhi, phiTo: restPhi, lift: 0, liftTo: 0, turn: 0, omega: 0, motor: false, phase: "rest", wantPlay: false, sim: 0, fixPhi: null };
    let current = null, onRest = null, ended = false;
    let last = 0, frame = 0;
    const real = () => media.playable;

    function setRecord(song, swap = false) {
      current = song; ended = false; st.sim = 0; st.fixPhi = null;
      media.set(song);
      onRecord && onRecord(song, { swap });
      window.dispatchEvent(new CustomEvent("epik:record", { detail: song }));
    }
    function progress() {
      if (real()) { const d = media.duration; return d ? Math.min(1, media.time / d) : 0; }
      return Math.min(1, st.sim / SIM_LENGTH);
    }
    function timeInfo() {
      return real() ? { t: media.time, total: media.duration } : { t: st.sim, total: SIM_LENGTH };
    }
    const grooveAt = (p) => leadIn + (leadOut - leadIn) * Math.min(1, Math.max(0, p));

    function startPlay() {
      if (!current) return;
      if (!st.motor) sfx.play("motor");
      st.wantPlay = true; st.motor = true;
      if (st.phase === "rest" || st.phase === "settling" || st.phase === "returning") { st.phase = "rising"; st.liftTo = 1; sfx.play("lift"); }
      kick(); emit();
    }
    function stopPlay(then) {
      st.wantPlay = false; media.pause(); onRest = then || null;
      sfx.crackle(false);
      if (st.phase === "rest") { const f = onRest; onRest = null; if (f) f(); emit(); return; }
      if (st.phase !== "leaving" && st.phase !== "returning" && st.phase !== "settling") sfx.play("lift");
      st.phase = "leaving"; st.liftTo = 1; kick(); emit();
    }
    function toggle() { sfx.play("click"); if (st.wantPlay) stopPlay(); else startPlay(); }
    function seek(fraction) {
      const f = Math.min(1, Math.max(0, fraction));
      ended = false;
      if (real()) { if (media.duration) media.seek(f * media.duration); }
      else st.sim = f * SIM_LENGTH;
      if ((st.phase === "playing" || st.phase === "swinging") && st.fixPhi == null) st.phiTo = grooveAt(f);
      kick(); emit();
      setTimeout(emit, 120);
    }
    function seekBy(seconds) {
      const { t, total } = timeInfo();
      if (total) seek((t + seconds) / total);
    }

    // ----- picking the arm up by hand -----
    function grab() {
      if (!current || st.phase === "held") return;
      media.pause(); sfx.crackle(false);
      if (st.lift < 0.5) sfx.play("lift");
      onRest = null; st.phase = "held"; st.liftTo = 1;
      kick(); emit();
    }
    function hold(phi) { st.phi = st.phiTo = phi; kick(); }
    function drop(phi) {
      if (st.phase !== "held") return;
      const f = fractionAt ? fractionAt(phi) : null;
      if (f == null) { // put back on the rest
        st.wantPlay = false; st.phase = "returning"; st.phiTo = restPhi; kick(); emit();
        return;
      }
      seek(f);
      st.fixPhi = fixedDrop ? phi : null;
      if (!st.motor) sfx.play("motor");
      st.wantPlay = true; st.motor = true; st.phiTo = phi;
      st.phase = "lowering"; st.liftTo = 0; ended = false;
      kick(); emit();
    }
    window.addEventListener("epik:media-ended", () => { if (!ended && st.wantPlay) { ended = true; window.dispatchEvent(new Event("epik:ended")); } });
    window.addEventListener("epik:media-tick", () => { if (!frame) emit(); });
    window.addEventListener("epik:media-remote", (e) => { if (e.detail === "play") startPlay(); else stopPlay(); });

    function step(dt) {
      const calm = still.matches;
      const ease = (v, to, sec) => (calm ? to : v + (to - v) * (1 - Math.exp(-dt / sec)));
      const near = (a, b, e) => Math.abs(a - b) < e;
      const target = st.motor ? FULL : 0;
      st.omega = ease(st.omega, target, st.motor ? 0.35 : 0.9);
      if (Math.abs(st.omega - target) < 0.05) st.omega = target;
      st.turn = (st.turn + st.omega * dt) % 360;
      st.lift = ease(st.lift, st.liftTo, 0.18);
      if (Math.abs(st.lift - st.liftTo) < 0.005) st.lift = st.liftTo;
      switch (st.phase) {
        case "rising": if (near(st.lift, 1, 0.012)) { st.phase = "swinging"; st.phiTo = st.fixPhi != null ? st.fixPhi : grooveAt(progress()); } break;
        case "swinging": if (near(st.phi, st.phiTo, 0.4)) { st.phase = "lowering"; st.liftTo = 0; } break;
        case "lowering":
          if (near(st.lift, 0, 0.008) && st.omega > FULL * 0.9) {
            st.phase = "playing";
            sfx.play("drop"); sfx.crackle(true);
            media.play();
          }
          break;
        case "playing":
          if (!real()) {
            st.sim += dt;
            if (st.sim >= SIM_LENGTH && !ended) { ended = true; window.dispatchEvent(new Event("epik:ended")); }
          }
          st.phiTo = st.fixPhi != null ? st.fixPhi : grooveAt(progress());
          break;
        case "leaving": if (near(st.lift, 1, 0.012)) { st.phase = "returning"; st.phiTo = restPhi; st.fixPhi = null; } break;
        case "returning": if (near(st.phi, restPhi, 0.4)) { st.phase = "settling"; st.liftTo = 0; st.motor = false; } break;
        case "settling": if (near(st.lift, 0, 0.008)) { st.phase = "rest"; sfx.play("rest"); const f = onRest; onRest = null; if (f) f(); } break;
      }
      st.phi = ease(st.phi, st.phiTo, st.phase === "playing" ? 0.25 : 0.55);
      if (near(st.phi, st.phiTo, 0.01)) st.phi = st.phiTo;
    }
    function emit() {
      const info = timeInfo();
      onDraw && onDraw(st, { ...info, progress: progress(), rpm: st.omega / 6, current, playing: st.wantPlay });
      window.dispatchEvent(new CustomEvent("epik:frame", { detail: { ...info, progress: progress(), playing: st.wantPlay, current } }));
    }
    // Animation frames while the tab is visible; a slow timer while it is hidden,
    // so the needle still drops, songs still start and the next track still follows.
    function schedule() {
      return document.hidden ? setTimeout(() => tick(performance.now()), 250) : requestAnimationFrame(tick);
    }
    function tick(now) {
      const dt = last ? Math.min((now - last) / 1000, document.hidden ? 0.4 : 1 / 20) : 1 / 60;
      last = now;
      step(dt); emit();
      const idle = st.phase === "rest" && st.omega === 0 && st.lift === st.liftTo && st.phi === st.phiTo;
      frame = idle ? 0 : schedule();
    }
    function kick() { if (!frame) { last = 0; frame = schedule(); } }
    document.addEventListener("visibilitychange", () => {
      // swap the pending callback type to match the new visibility
      if (frame) { cancelAnimationFrame(frame); clearTimeout(frame); frame = 0; }
      kick();
    });

    const api = {
      load(song, autoplay, { swap = true } = {}) {
        const wait = swap ? Math.max(250, swapMs) : 250;
        if (st.phase === "rest") { setRecord(song, swap); if (autoplay) setTimeout(startPlay, swap ? swapMs : 0); emit(); kick(); return; }
        if (st.phase === "held") { st.phase = "returning"; st.phiTo = restPhi; st.wantPlay = false; }
        stopPlay(() => { setRecord(song, swap); if (autoplay) setTimeout(startPlay, wait); });
      },
      toggle, seek, seekBy, grab, hold, drop, isOn: () => st.wantPlay, current: () => current, state: st,
      time: () => timeInfo(),
      refresh(song) {
        if (!current || song.id !== current.id) return;
        media.refresh(song);
        onRecord && onRecord(song, { swap: false });
      },
      debug: () => ({ phase: st.phase, phi: st.phi, lift: st.lift, omega: st.omega, mode: media.mode, t: media.time, dur: media.duration, vol: audio.volume }),
    };
    emit();
    return api;
  }

  // ---------- catalog ----------
  const FILTERS = {
    mood: { label: "기분", options: ["신남", "설렘", "차분", "울적", "위로"] },
    weather: { label: "날씨", options: ["맑음", "흐림", "비", "눈"] },
    time: { label: "시간대", options: ["아침", "오후", "저녁", "새벽"] },
  };
  const WEATHER_WORD = { 맑음: "맑은 날", 흐림: "흐린 날", 비: "비 오는 날", 눈: "눈 오는 날" };
  const MOOD_WORD = { 신남: "신나게", 설렘: "설레는 마음으로", 차분: "차분하게", 울적: "울적할 때", 위로: "위로가 필요할 때" };
  const hour = new Date().getHours();
  const picked = Object.assign({
    mood: "설렘", weather: "맑음",
    time: hour < 5 ? "새벽" : hour < 11 ? "아침" : hour < 17 ? "오후" : hour < 22 ? "저녁" : "새벽",
  }, store.get("epik-filters", {}));

  function playlistName() {
    const a = [picked.time, picked.weather && WEATHER_WORD[picked.weather]].filter(Boolean).join(", ");
    const m = picked.mood && MOOD_WORD[picked.mood];
    return a || m ? [a, m].filter(Boolean).join(" · ") : "에픽하이 전곡 셔플";
  }
  function scored() {
    const keys = Object.keys(FILTERS).filter((k) => picked[k]);
    return SONGS.map((s) => ({ s, hit: keys.filter((k) => s[k].includes(picked[k])).length, of: keys.length }))
      .filter((r) => r.of === 0 || r.hit >= Math.max(1, r.of - 1))
      .sort((a, b) => b.hit - a.hit || a.s.id - b.s.id)
      .slice(0, 8);
  }

  // ---------- iTunes Search API (JSONP, works on file:// and GitHub Pages) ----------
  let seq = 0;
  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const name = "__epik" + (++seq);
      const el = document.createElement("script");
      const timer = setTimeout(() => { done(); reject(new Error("timeout")); }, 9000);
      function done() { clearTimeout(timer); delete window[name]; el.remove(); }
      window[name] = (data) => { done(); resolve(data); };
      el.onerror = () => { done(); reject(new Error("network")); };
      el.src = url + "&callback=" + name;
      document.head.appendChild(el);
    });
  }
  const norm = (t) => t.toLowerCase().replace(/[’‘]/g, "'");
  async function lookup(s) {
    const key = "epik-it-" + s.q;
    const cached = store.get(key, null);
    if (cached) return cached;
    const data = await jsonp("https://itunes.apple.com/search?media=music&entity=song&limit=15&country=US&term=" + encodeURIComponent(s.q));
    const want = norm(s.match);
    const res = (data.results || []).filter((r) => /epik high|에픽하이/i.test(r.artistName || "") && r.previewUrl && !/live|instrumental|inst\.|remix/i.test(r.trackName + " " + r.collectionName));
    const name = (r) => norm(r.trackName);
    const best = res.find((r) => name(r) === want) || res.find((r) => name(r).startsWith(want + " ") || name(r).startsWith(want + "(")) || res.find((r) => name(r).startsWith(want)) || null;
    const out = best ? {
      art: (best.artworkUrl100 || "").replace("100x100bb", "600x600bb"),
      preview: best.previewUrl || "",
      album: (best.collectionName || "").replace(/ - (EP|Single)$/, ""),
      year: (best.releaseDate || "").slice(0, 4),
      link: best.trackViewUrl || "",
    } : { missing: true };
    store.set(key, out);
    return out;
  }

  // ---------- icons ----------
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>',
    vol0: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="ic-line" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    vol1: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="ic-line" d="M15.5 9.2a4 4 0 0 1 0 5.6"/></svg>',
    vol2: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="ic-line" d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.6a8 8 0 0 1 0 10.8"/></svg>',
  };

  // ---------- page wiring ----------
  // Shareable links carry the filters and the song: #mood=설렘&weather=비&time=새벽&song=<youtube id>
  function readHash() {
    try {
      const p = new URLSearchParams(location.hash.slice(1));
      const out = {};
      for (const key of Object.keys(FILTERS)) if (p.has(key)) { const v = p.get(key); if (v === "" || FILTERS[key].options.includes(v)) out[key] = v; }
      const song = p.get("song");
      return { filters: out, song: song ? SONGS.find((s) => s.yt === song) : null };
    } catch (e) { return { filters: {}, song: null }; }
  }
  const fromLink = readHash();
  Object.assign(picked, fromLink.filters);

  // WMO weather codes from Open-Meteo → our four weather filters
  const weatherOf = (code) => code <= 1 ? "맑음" : code <= 48 ? "흐림" : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "눈" : "비";

  function mount({ engine, root = document, rowThumb = 100, nowThumb = 300, sound = "basic" }) {
    const q = (sel) => root.querySelector(sel);
    sfx.setTheme(sound);
    const sfxBtn = q("[data-epik=sfx]");
    if (sfxBtn) {
      const paintSfx = () => { sfxBtn.setAttribute("aria-pressed", String(sfx.on)); sfxBtn.querySelector("span").textContent = sfx.on ? "효과음 켬" : "효과음 끔"; };
      sfxBtn.addEventListener("click", () => { sfx.on = !sfx.on; paintSfx(); sfx.play("chip"); if (sfx.on && engine.state.phase === "playing") sfx.crackle(true); });
      paintSfx();
    }
    const filterRoot = q("[data-epik=filters]");
    const listRoot = q("[data-epik=playlist]");
    const titleEl = q("[data-epik=title]");
    const countEl = q("[data-epik=count]");
    const nowEl = q("[data-epik=now]");
    const tp = q("[data-epik=transport]");
    const videoBox = q("[data-epik=video]");
    const sidesEl = q("[data-epik=sides]");
    const shareBtn = q("[data-epik=share]");
    const toastEl = q("[data-epik=toast]");
    if (videoBox) media.mount(videoBox);

    let side = store.get("epik-side", "A");
    const favs = new Set(store.get("epik-favs", []));
    let shuffle = !!store.get("epik-shuffle", false);
    let repeat = store.get("epik-repeat", "all"); // "off" | "all" | "one"
    let queue = [], order = [], weatherNote = "";

    let toastTimer = 0;
    function toast(text) {
      if (!toastEl) return;
      toastEl.textContent = text; toastEl.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2400);
    }

    const thumb = (s, size) => s.art
      ? '<img src="' + esc(s.art.replace("600x600", size + "x" + size)) + '" alt="' + esc((s.album || s.title) + " 앨범 커버") + '" loading="lazy">'
      : '<span class="ph" style="--h:' + s.hue + '">' + (s.missing ? "?" : "") + "</span>";

    // ----- link in the address bar -----
    function writeHash() {
      const p = new URLSearchParams();
      for (const key of Object.keys(FILTERS)) p.set(key, picked[key] || "");
      const cur = engine.current();
      if (cur && cur.yt) p.set("song", cur.yt);
      try { history.replaceState(null, "", "#" + p.toString()); } catch (e) { /* file:// in some browsers */ }
    }
    function filtersChanged() {
      store.set("epik-filters", picked);
      writeHash();
      window.dispatchEvent(new Event("epik:filters"));
    }

    // ----- filters -----
    const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
    function renderFilters() {
      filterRoot.innerHTML = Object.entries(FILTERS).map(([key, f]) =>
        '<fieldset class="fl-group"><legend>' + f.label + '</legend><div class="fl-chips">' +
        ["전체", ...f.options].map((o) => {
          const val = o === "전체" ? "" : o;
          return '<button type="button" class="chip" data-key="' + key + '" data-val="' + val + '" aria-pressed="' + ((picked[key] || "") === val) + '">' + o + "</button>";
        }).join("") +
        (key === "weather" ? '<button type="button" class="chip chip-auto" data-auto="weather" title="현재 위치의 날씨로 고르기">' + PIN + "<span>지금 날씨</span></button>" : "") +
        "</div>" + (key === "weather" && weatherNote ? '<p class="fl-note">' + esc(weatherNote) + "</p>" : "") + "</fieldset>").join("");
    }
    filterRoot.addEventListener("click", (e) => {
      const auto = e.target.closest("[data-auto]");
      if (auto) { sfx.play("chip"); detectWeather(true); return; }
      const b = e.target.closest(".chip"); if (!b) return; sfx.play("chip");
      picked[b.dataset.key] = b.dataset.val;
      if (b.dataset.key === "weather") weatherNote = "";
      renderFilters(); renderList(); filtersChanged();
    });

    // ----- current weather (Open-Meteo, no key; asks for location only on click) -----
    async function detectWeather(asked) {
      if (!navigator.geolocation) { if (asked) toast("이 브라우저에서는 위치를 쓸 수 없어요"); return; }
      if (asked) { weatherNote = "현재 위치의 날씨를 확인하는 중…"; renderFilters(); }
      try {
        const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 9000, maximumAge: 30 * 60 * 1000 }));
        const lat = pos.coords.latitude.toFixed(2), lon = pos.coords.longitude.toFixed(2);
        const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&current=weather_code,temperature_2m");
        const data = await r.json();
        const code = data.current.weather_code, temp = Math.round(data.current.temperature_2m);
        picked.weather = weatherOf(code);
        weatherNote = "지금 계신 곳: " + picked.weather + " · " + temp + "°C";
        store.set("epik-weather-auto", true);
        renderFilters(); renderList(); filtersChanged();
      } catch (err) {
        weatherNote = "";
        renderFilters();
        if (asked) toast(err && err.code === 1 ? "위치 권한이 없어 날씨를 가져오지 못했어요" : "날씨를 가져오지 못했어요. 잠시 뒤 다시 눌러 주세요");
      }
    }
    // refresh silently on later visits once the visitor has allowed it
    if (store.get("epik-weather-auto", false) && !fromLink.filters.weather && navigator.permissions) {
      navigator.permissions.query({ name: "geolocation" }).then((p) => { if (p.state === "granted") detectWeather(false); }).catch(() => {});
    }

    // ----- sides: A = recommended by filters, ♥ = favourites, then the visitor's own playlists -----
    // side is "A", "B" (favourites) or "L:<id>" for one of the visitor's lists.
    const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>';
    const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    const GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg>';
    let lists = store.get("epik-lists", []); // [{ id, name, songs: [title, …] }]
    const saveLists = () => store.set("epik-lists", lists);
    const listOf = (sd) => sd && sd.startsWith("L:") ? lists.find((l) => l.id === sd.slice(2)) : null;
    if (side.startsWith("L:") && !listOf(side)) side = "A";
    const byTitle = (t) => SONGS.find((s) => s.title === t);

    function renderSides() {
      if (!sidesEl) return;
      const tab = (id, label, n) => '<button type="button" role="tab" data-side="' + esc(id) + '" aria-selected="' + (side === id) + '">' + label + (n != null ? ' <span class="n">' + n + "</span>" : "") + "</button>";
      sidesEl.innerHTML = tab("A", "Side A · 추천") + tab("B", "♥ 즐겨찾기", favs.size) +
        lists.map((l) => tab("L:" + l.id, esc(l.name), l.songs.length)).join("") +
        '<button type="button" class="side-new" data-new-list aria-label="새 플레이리스트 만들기" title="새 플레이리스트">' + PLUS + "<span>새 목록</span></button>";
    }
    function newList(withSong) {
      const name = (window.prompt("새 플레이리스트 이름", "내 플레이리스트 " + (lists.length + 1)) || "").trim();
      if (!name) return null;
      const l = { id: Date.now().toString(36), name: name.slice(0, 24), songs: withSong ? [withSong.title] : [] };
      lists.push(l); saveLists();
      return l;
    }
    if (sidesEl) sidesEl.addEventListener("click", (e) => {
      if (e.target.closest("[data-new-list]")) {
        sfx.play("chip");
        const l = newList(null);
        if (l) { side = "L:" + l.id; store.set("epik-side", side); renderSides(); renderList(); toast("'" + l.name + "' 목록을 만들었어요. 곡 옆 + 버튼으로 담아 보세요"); }
        return;
      }
      const b = e.target.closest("[data-side]"); if (!b || b.dataset.side === side) return;
      sfx.play("chip"); side = b.dataset.side; store.set("epik-side", side);
      renderSides(); renderList();
    });

    function rows() {
      if (side === "B") return SONGS.filter((s) => favs.has(s.title)).map((s) => ({ s, hit: 0, of: 0 }));
      const l = listOf(side);
      if (l) return l.songs.map(byTitle).filter(Boolean).map((s) => ({ s, hit: 0, of: 0 }));
      return scored();
    }
    function renderList() {
      const list = rows();
      const cur = engine.current();
      const own = listOf(side);
      queue = list.map((r) => r.s);
      makeOrder();
      titleEl.textContent = side === "B" ? "즐겨찾기" : own ? own.name : playlistName();
      countEl.textContent = list.length + "곡";
      if (listTools) listTools.hidden = !own;
      if (!list.length) {
        listRoot.innerHTML = '<li class="empty">' + (own ? "곡 옆의 + 버튼을 눌러 이 목록에 담아 보세요. 담은 뒤에는 왼쪽 손잡이를 끌어 순서를 바꿀 수 있어요." : "곡 옆의 하트를 누르면 여기에 모입니다. 여기 곡들은 필터와 상관없이 언제든 들을 수 있어요.") + "</li>";
      } else {
        listRoot.innerHTML = list.map((r, i) => {
          const s = r.s, fav = favs.has(s.title);
          const pips = r.of ? '<span class="pips" role="img" aria-label="필터 ' + r.of + "개 중 " + r.hit + '개 일치">' + Array.from({ length: r.of }, (_, j) => "<i" + (j < r.hit ? ' class="on"' : "") + "></i>").join("") + "</span>" : "<span></span>";
          return '<li class="row' + (own ? " sortable" : "") + '" data-index="' + i + '">' +
            (own ? '<span class="grip" data-grip="' + i + '" title="끌어서 순서 바꾸기" aria-hidden="true">' + GRIP + "</span>" : "") +
            '<button type="button" class="track" data-id="' + s.id + '" aria-current="' + !!(cur && cur.id === s.id) + '">' +
            '<span class="no">' + String(i + 1).padStart(2, "0") + "</span>" +
            '<span class="th">' + thumb(s, rowThumb) + "</span>" +
            '<span class="meta"><span class="t">' + esc(s.title) + '</span><span class="a">' +
            esc(s.album ? s.album + (s.year ? " · " + s.year : "") : s.missing ? "미리듣기를 찾지 못함" : "앨범 정보 불러오는 중") + "</span></span>" +
            pips + "</button>" +
            '<button type="button" class="add" data-add="' + s.id + '" aria-label="' + esc(s.title) + ' 플레이리스트에 담기" aria-haspopup="menu">' + PLUS + "</button>" +
            '<button type="button" class="fav" data-fav="' + s.id + '" aria-pressed="' + fav + '" aria-label="' + esc(s.title) + (fav ? " 즐겨찾기에서 빼기" : " 즐겨찾기에 넣기") + '">' + HEART + "</button></li>";
        }).join("");
      }
      renderCrate(list.map((r) => r.s));
      if (!cur) {
        const first = fromLink.song || queue[0] || (scored()[0] && scored()[0].s);
        if (first) engine.load(first, false);
      }
    }

    // ----- "add to playlist" menu -----
    const menu = document.createElement("div");
    menu.className = "add-menu"; menu.hidden = true; menu.setAttribute("role", "menu");
    document.body.appendChild(menu);
    let menuSong = null;
    function openMenu(btn, s) {
      menuSong = s;
      menu.innerHTML = '<div class="add-menu-title">' + esc(s.title.split(" (")[0]) + " 담기</div>" +
        lists.map((l) => { const on = l.songs.includes(s.title); return '<button type="button" role="menuitemcheckbox" aria-checked="' + on + '" data-list="' + l.id + '"><span class="tick">' + (on ? "✓" : "") + "</span>" + esc(l.name) + "</button>"; }).join("") +
        '<button type="button" role="menuitem" data-list-new>' + PLUS + "새 목록에 담기</button>";
      menu.hidden = false;
      const r = btn.getBoundingClientRect();
      const w = menu.offsetWidth, h = menu.offsetHeight;
      menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
      menu.style.top = (r.bottom + h + 8 > innerHeight ? r.top - h - 6 : r.bottom + 6) + "px";
      const first = menu.querySelector("button"); if (first) first.focus();
    }
    const closeMenu = () => { menu.hidden = true; menuSong = null; };
    menu.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || !menuSong) return;
      const s = menuSong;
      if (b.hasAttribute("data-list-new")) {
        closeMenu();
        const l = newList(s);
        if (l) { toast("'" + l.name + "' 목록에 담았어요"); renderSides(); renderList(); }
        return;
      }
      const l = lists.find((x) => x.id === b.dataset.list); if (!l) return;
      const i = l.songs.indexOf(s.title);
      if (i >= 0) l.songs.splice(i, 1); else l.songs.push(s.title);
      saveLists(); sfx.play(i >= 0 ? "tick" : "chip");
      toast(i >= 0 ? "'" + l.name + "'에서 뺐어요" : "'" + l.name + "'에 담았어요");
      closeMenu(); renderSides(); renderList();
    });
    document.addEventListener("pointerdown", (e) => { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest("[data-add]")) closeMenu(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) closeMenu(); });
    window.addEventListener("scroll", closeMenu, { passive: true });

    // ----- list tools: rename / delete the open playlist -----
    const listTools = q("[data-epik=list-tools]");
    if (listTools) listTools.addEventListener("click", (e) => {
      const own = listOf(side); if (!own) return;
      if (e.target.closest("[data-rename]")) {
        const name = (window.prompt("플레이리스트 이름", own.name) || "").trim();
        if (name) { own.name = name.slice(0, 24); saveLists(); renderSides(); renderList(); }
      } else if (e.target.closest("[data-delete]")) {
        if (window.confirm("'" + own.name + "' 목록을 지울까요? 곡은 지워지지 않아요.")) {
          lists = lists.filter((l) => l !== own); saveLists();
          side = "A"; store.set("epik-side", side); renderSides(); renderList(); toast("목록을 지웠어요");
        }
      }
    });

    // ----- reorder a playlist by dragging its grip (pointer events, so touch works too) -----
    let dragRow = null;
    listRoot.addEventListener("pointerdown", (e) => {
      const g = e.target.closest("[data-grip]"); if (!g || !listOf(side)) return;
      e.preventDefault();
      const li = g.closest("li");
      const items = [...listRoot.children];
      dragRow = { from: items.indexOf(li), to: items.indexOf(li), li, y0: e.clientY, tops: items.map((x) => x.getBoundingClientRect()), id: e.pointerId };
      li.classList.add("dragging");
      try { g.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or lost pointer */ }
    });
    listRoot.addEventListener("pointermove", (e) => {
      if (!dragRow || e.pointerId !== dragRow.id) return;
      const dy = e.clientY - dragRow.y0;
      dragRow.li.style.transform = "translateY(" + dy + "px)";
      const mid = dragRow.tops[dragRow.from].top + dragRow.tops[dragRow.from].height / 2 + dy;
      let to = dragRow.tops.findIndex((r) => mid < r.top + r.height / 2);
      if (to < 0) to = dragRow.tops.length - 1;
      dragRow.to = to;
      [...listRoot.children].forEach((x, i) => {
        if (x === dragRow.li) return;
        const h = dragRow.tops[dragRow.from].height + 6;
        const shift = dragRow.from < to && i > dragRow.from && i <= to ? -h : dragRow.from > to && i < dragRow.from && i >= to ? h : 0;
        x.style.transform = shift ? "translateY(" + shift + "px)" : "";
      });
    });
    const endDrag = (e) => {
      if (!dragRow || (e && e.pointerId !== dragRow.id)) return;
      const { from, to } = dragRow;
      dragRow = null;
      const own = listOf(side);
      if (own && from !== to) { const [t] = own.songs.splice(from, 1); own.songs.splice(to, 0, t); saveLists(); sfx.play("tick"); }
      renderList();
    };
    listRoot.addEventListener("pointerup", endDrag);
    listRoot.addEventListener("pointercancel", endDrag);

    listRoot.addEventListener("click", (e) => {
      const add = e.target.closest("[data-add]");
      if (add) { sfx.play("chip"); const s = SONGS[+add.dataset.add]; if (!menu.hidden && menuSong === s) closeMenu(); else openMenu(add, s); return; }
      const f = e.target.closest("[data-fav]");
      if (f) {
        const s = SONGS[+f.dataset.fav];
        if (favs.has(s.title)) favs.delete(s.title); else favs.add(s.title);
        store.set("epik-favs", [...favs]);
        sfx.play(favs.has(s.title) ? "chip" : "tick");
        renderSides(); renderList();
        const again = listRoot.querySelector('[data-fav="' + s.id + '"]');
        if (again) again.focus();
        return;
      }
      const b = e.target.closest(".track"); if (!b) return;
      const s = SONGS[+b.dataset.id];
      const cur = engine.current();
      if (cur && cur.id === s.id) engine.toggle(); else { sfx.play("click"); engine.load(s, true); }
    });

    // ----- record crate: the queue as sleeves leaning in a crate; pull one out to play it -----
    const crateEl = q("[data-epik=crate]");
    function renderCrate(songs) {
      if (!crateEl) return;
      const cur = engine.current();
      crateEl.innerHTML = songs.length ? songs.slice(0, 12).map((s, i) =>
        '<button type="button" class="crate-item" data-crate="' + s.id + '" style="--i:' + i + '" aria-current="' + !!(cur && cur.id === s.id) + '" aria-label="' + esc(s.title) + ' 꺼내서 재생">' +
        '<span class="crate-sleeve">' + thumb(s, 200) + '<span class="crate-shine"></span></span><span class="crate-tag">' + esc(s.title.split(" (")[0]) + "</span></button>").join("") : "";
      crateEl.hidden = !songs.length;
      fitCrate();
    }
    // mark the crate as scrollable (soft fade at the edge) only when it overflows
    function fitCrate() {
      if (!crateEl) return;
      requestAnimationFrame(() => {
        const over = crateEl.scrollWidth > crateEl.clientWidth + 2;
        crateEl.classList.toggle("is-scroll", over);
        crateEl.classList.toggle("at-end", over && crateEl.scrollLeft + crateEl.clientWidth >= crateEl.scrollWidth - 4);
      });
    }
    if (crateEl) { crateEl.addEventListener("scroll", fitCrate, { passive: true }); window.addEventListener("resize", fitCrate); }
    if (crateEl) crateEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-crate]"); if (!b) return;
      const s = SONGS[+b.dataset.crate];
      const cur = engine.current();
      if (cur && cur.id === s.id) { engine.toggle(); return; }
      sfx.play("lift");
      b.classList.add("pulled");
      setTimeout(() => engine.load(s, true), EPIK_STILL() ? 0 : 260);
    });
    const EPIK_STILL = () => still.matches;
    window.addEventListener("epik:record", () => {
      const cur = engine.current();
      if (crateEl) crateEl.querySelectorAll("[data-crate]").forEach((b) => { b.classList.remove("pulled"); b.setAttribute("aria-current", String(!!cur && +b.dataset.crate === cur.id)); });
    });

    // ----- play order: shuffle and repeat -----
    function makeOrder() {
      order = queue.slice();
      if (shuffle) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    }
    function step(dir, auto) {
      const cur = engine.current();
      if (!order.length) return;
      if (auto && repeat === "one" && cur) { engine.load(cur, true, { swap: false }); return; }
      let i = order.findIndex((s) => cur && s.id === cur.id);
      if (i < 0) i = dir > 0 ? -1 : 0;
      let n = i + dir;
      if (n >= order.length) { if (auto && repeat === "off") { engine.toggle(); return; } n = 0; }
      if (n < 0) n = order.length - 1;
      engine.load(order[n], auto || engine.isOn());
    }
    function prev() {
      const { t } = engine.time();
      if (t > 3) { engine.seek(0); return; }
      step(-1, false);
    }
    window.addEventListener("epik:ended", () => { if (engine.isOn()) step(1, true); });

    // ----- now playing -----
    function renderNow() {
      const cur = engine.current();
      if (!cur) { nowEl.innerHTML = ""; return; }
      nowEl.innerHTML = '<span class="now-art">' + thumb(cur, nowThumb) + '</span><span class="now-meta"><span class="eyebrow">지금 플래터 위</span><strong>' + esc(cur.title) + "</strong><span>" +
        esc(cur.album ? cur.album + (cur.year ? " · " + cur.year : "") : "에픽하이") + "</span>" +
        sourceHint(cur) +
        '<a class="lyrics" href="https://www.melon.com/search/lyric/index.htm?q=' + encodeURIComponent("에픽하이 " + cur.title.split(" (")[0]) + '" target="_blank" rel="noopener">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14M5 10h14M5 15h9M5 20h6"/></svg><span>가사 보기 · 멜론</span></a>' +
        "</span>";
    }

    // ----- lock screen, headset and keyboard media keys (Media Session) -----
    const ms = "mediaSession" in navigator ? navigator.mediaSession : null;
    if (ms) {
      const act = (name, fn) => { try { ms.setActionHandler(name, fn); } catch (e) { /* not supported */ } };
      act("play", () => { if (!engine.isOn()) engine.toggle(); });
      act("pause", () => { if (engine.isOn()) engine.toggle(); });
      act("stop", () => { if (engine.isOn()) engine.toggle(); });
      act("previoustrack", () => prev());
      act("nexttrack", () => step(1, false));
      act("seekbackward", (d) => engine.seekBy(-(d && d.seekOffset || 10)));
      act("seekforward", (d) => engine.seekBy(d && d.seekOffset || 10));
      act("seekto", (d) => { const { total } = engine.time(); if (total && d && d.seekTime != null) engine.seek(d.seekTime / total); });
      window.addEventListener("epik:record", () => {
        const cur = engine.current(); if (!cur || !window.MediaMetadata) return;
        ms.metadata = new MediaMetadata({
          title: cur.title, artist: "에픽하이", album: cur.album || "",
          artwork: cur.art ? [256, 512].map((n) => ({ src: cur.art.replace("600x600", n + "x" + n), sizes: n + "x" + n, type: "image/jpeg" })) : [],
        });
      });
      let lastPos = 0;
      window.addEventListener("epik:frame", (e) => {
        const d = e.detail;
        ms.playbackState = d.playing ? "playing" : "paused";
        const now = performance.now();
        if (d.total && now - lastPos > 1000) { lastPos = now; try { ms.setPositionState({ duration: d.total, position: Math.min(d.t, d.total), playbackRate: 1 }); } catch (err) { /* bad state */ } }
      });
    }
    function sourceHint(cur) {
      if (media.mode === "yt") return '<span class="hint src-yt">전곡 재생 · YouTube · <a href="https://www.youtube.com/watch?v=' + esc(cur.yt) + '" target="_blank" rel="noopener">YouTube에서 보기</a></span>';
      if (media.mode === "audio") return '<span class="hint">30초 미리듣기 · Apple Music' + (cur.link ? ' · <a href="' + esc(cur.link) + '" target="_blank" rel="noopener">Apple Music에서 듣기</a>' : "") + "</span>";
      return '<span class="hint">재생할 음원을 찾지 못해 바늘만 움직입니다</span>';
    }
    window.addEventListener("epik:media-source", renderNow);
    window.addEventListener("epik:record", () => {
      renderNow();
      writeHash();
      const cur = engine.current();
      listRoot.querySelectorAll(".track").forEach((b) => b.setAttribute("aria-current", String(!!cur && +b.dataset.id === cur.id)));
    });

    // ----- share -----
    if (shareBtn) shareBtn.addEventListener("click", async () => {
      sfx.play("chip");
      writeHash();
      const url = location.href;
      try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요. 같은 필터와 곡으로 열립니다"); }
      catch (e) { window.prompt("이 링크를 복사하세요", url); }
    });

    // ----- play bar, track buttons and volume -----
    const IC = {
      prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h2.4v12H7zM19 6v12l-8.5-6z"/></svg>',
      next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 6H17v12h-2.4zM5 6l8.5 6L5 18z"/></svg>',
      shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-line" d="M4 7h3.5c2 0 3.2 1 4.3 2.6l2.4 3.8c1 1.6 2.3 2.6 4.3 2.6H20M4 17h3.5c1.5 0 2.5-.6 3.3-1.5M14.2 8.5C15 7.6 16 7 17.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/></svg>',
      repeat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-line" d="M5 11V9.5A2.5 2.5 0 0 1 7.5 7H18M15.5 4.5 18 7l-2.5 2.5M19 13v1.5a2.5 2.5 0 0 1-2.5 2.5H6M8.5 19.5 6 17l2.5-2.5"/></svg>',
    };
    if (tp) {
      tp.innerHTML =
        '<div class="tp-main">' +
        '<button type="button" class="tp-btn tp-shuffle" aria-label="셔플" title="셔플 (S)">' + IC.shuffle + "</button>" +
        '<button type="button" class="tp-btn tp-prev" aria-label="이전 곡" title="이전 곡 (Shift+←)">' + IC.prev + "</button>" +
        '<button type="button" class="tp-play" aria-label="재생" title="재생 / 정지 (Space)">' + ICON.play + "</button>" +
        '<button type="button" class="tp-btn tp-next" aria-label="다음 곡" title="다음 곡 (Shift+→)">' + IC.next + "</button>" +
        '<button type="button" class="tp-btn tp-repeat" aria-label="반복" title="반복 (R)">' + IC.repeat + '<span class="tp-one">1</span></button>' +
        "</div>" +
        '<div class="tp-bar"><span class="tp-time" data-tp="cur">0:00</span>' +
        '<input type="range" class="tp-seek" min="0" max="1000" step="1" value="0" aria-label="재생 위치" title="←/→ 10초 이동">' +
        '<span class="tp-time" data-tp="dur">0:30</span></div>' +
        '<div class="tp-vol"><button type="button" class="tp-btn tp-sleep" aria-label="취침 타이머 끔" title="취침 타이머: 누를 때마다 15 → 30 → 60분 → 끔">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-line" d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg><span class="tp-sleep-left"></span></button>' +
        '<button type="button" class="tp-mute" aria-label="음소거" title="음소거 (M)">' + ICON.vol2 + "</button>" +
        '<input type="range" class="tp-volume" min="0" max="100" step="1" aria-label="음량"><span class="tp-time tp-pct" data-tp="pct"></span></div>';
      const playBtn = tp.querySelector(".tp-play");
      const shuffleBtn = tp.querySelector(".tp-shuffle");
      const repeatBtn = tp.querySelector(".tp-repeat");
      const seekEl = tp.querySelector(".tp-seek");
      const curEl = tp.querySelector('[data-tp="cur"]');
      const durEl = tp.querySelector('[data-tp="dur"]');
      const muteBtn = tp.querySelector(".tp-mute");
      const volEl = tp.querySelector(".tp-volume");
      const pctEl = tp.querySelector('[data-tp="pct"]');
      let dragging = false, total = SIM_LENGTH, wasOn = null;

      const REPEAT_LABEL = { off: "반복 안 함", all: "전체 반복", one: "한 곡 반복" };
      function paintModes() {
        shuffleBtn.setAttribute("aria-pressed", String(shuffle));
        repeatBtn.dataset.mode = repeat;
        repeatBtn.setAttribute("aria-pressed", String(repeat !== "off"));
        repeatBtn.setAttribute("aria-label", REPEAT_LABEL[repeat]);
      }
      function toggleShuffle() { shuffle = !shuffle; store.set("epik-shuffle", shuffle); makeOrder(); paintModes(); sfx.play("chip"); toast(shuffle ? "셔플 켬" : "셔플 끔"); }
      function cycleRepeat() { repeat = repeat === "all" ? "one" : repeat === "one" ? "off" : "all"; store.set("epik-repeat", repeat); paintModes(); sfx.play("chip"); toast(REPEAT_LABEL[repeat]); }
      paintModes();

      playBtn.addEventListener("click", () => engine.toggle());
      tp.querySelector(".tp-prev").addEventListener("click", () => { sfx.play("click"); prev(); });
      tp.querySelector(".tp-next").addEventListener("click", () => { sfx.play("click"); step(1, false); });
      shuffleBtn.addEventListener("click", toggleShuffle);
      repeatBtn.addEventListener("click", cycleRepeat);
      seekEl.addEventListener("pointerdown", () => { dragging = true; });
      seekEl.addEventListener("input", () => {
        dragging = true;
        const f = seekEl.value / 1000;
        seekEl.style.setProperty("--p", f);
        curEl.textContent = fmt(f * total);
      });
      seekEl.addEventListener("change", () => { sfx.play("tick"); engine.seek(seekEl.value / 1000); dragging = false; });
      seekEl.addEventListener("pointerup", () => { dragging = false; });

      function paintVolume() {
        const v = audio.muted ? 0 : audio.volume;
        volEl.value = String(Math.round(audio.volume * 100));
        volEl.style.setProperty("--p", v);
        pctEl.textContent = Math.round(v * 100) + "%";
        muteBtn.innerHTML = v === 0 ? ICON.vol0 : v < 0.5 ? ICON.vol1 : ICON.vol2;
        muteBtn.setAttribute("aria-label", audio.muted ? "음소거 해제" : "음소거");
        muteBtn.setAttribute("aria-pressed", String(audio.muted));
      }
      const toggleMute = () => {
        if (audio.volume === 0) setVolume(0.5, { mute: false });
        else setVolume(audio.volume, { mute: !audio.muted });
      };
      // ----- sleep timer: when it runs out the needle lifts back to its rest -----
      const sleepBtn = tp.querySelector(".tp-sleep");
      const sleepLeft = tp.querySelector(".tp-sleep-left");
      const STEPS = [0, 15, 30, 60];
      let sleepMin = 0, sleepEnd = 0, sleepTick = 0;
      function paintSleep() {
        const left = sleepEnd ? Math.max(0, Math.ceil((sleepEnd - Date.now()) / 60000)) : 0;
        sleepLeft.textContent = sleepEnd ? left + "분" : "";
        sleepBtn.setAttribute("aria-pressed", String(!!sleepEnd));
        sleepBtn.setAttribute("aria-label", sleepEnd ? "취침 타이머 " + left + "분 남음" : "취침 타이머 끔");
      }
      sleepBtn.addEventListener("click", () => {
        sfx.play("chip");
        sleepMin = STEPS[(STEPS.indexOf(sleepMin) + 1) % STEPS.length];
        clearInterval(sleepTick);
        sleepEnd = sleepMin ? Date.now() + sleepMin * 60000 : 0;
        if (sleepEnd) sleepTick = setInterval(() => {
          if (Date.now() >= sleepEnd) {
            clearInterval(sleepTick); sleepEnd = 0; sleepMin = 0;
            if (engine.isOn()) engine.toggle();
            toast("취침 타이머가 끝나 재생을 멈췄어요. 안녕히 주무세요");
          }
          paintSleep();
        }, 5000);
        toast(sleepMin ? sleepMin + "분 뒤에 재생을 멈춰요" : "취침 타이머를 껐어요");
        paintSleep();
      });
      paintSleep();

      volEl.addEventListener("input", () => setVolume(volEl.value / 100));
      muteBtn.addEventListener("click", () => { sfx.play("click"); toggleMute(); });
      window.addEventListener("epik:volume", paintVolume);
      paintVolume();

      window.addEventListener("epik:frame", (e) => {
        const d = e.detail;
        total = d.total || 0;
        if (d.playing !== wasOn) {
          wasOn = d.playing;
          playBtn.innerHTML = d.playing ? ICON.pause : ICON.play;
          playBtn.setAttribute("aria-label", d.playing ? "일시정지" : "재생");
          tp.toggleAttribute("data-playing", d.playing);
        }
        durEl.textContent = total ? fmt(total) : "-:--";
        if (!dragging) {
          seekEl.value = String(Math.round(d.progress * 1000));
          seekEl.style.setProperty("--p", d.progress);
          curEl.textContent = fmt(d.t);
          seekEl.setAttribute("aria-valuetext", fmt(d.t) + " / " + fmt(total));
        }
      });

      // ----- keyboard shortcuts -----
      document.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
        if (typing) return;
        const onControl = t && t.closest && t.closest("button, a, [role=slider], [role=button], [role=tab]");
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (key === " " && !onControl) { e.preventDefault(); engine.toggle(); }
        else if (key === "ArrowRight" && !onControl) { e.preventDefault(); if (e.shiftKey) { sfx.play("click"); step(1, false); } else engine.seekBy(10); }
        else if (key === "ArrowLeft" && !onControl) { e.preventDefault(); if (e.shiftKey) { sfx.play("click"); prev(); } else engine.seekBy(-10); }
        else if (key === "m") { sfx.play("click"); toggleMute(); }
        else if (key === "s") toggleShuffle();
        else if (key === "r") cycleRepeat();
      });
    }

    // ----- mood colour: the album cover's main colour tints the page (--mood, --mood-rgb) -----
    const hslToRgb = (h, s, l) => {
      const f = (n) => { const k2 = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k2 - 3, 9 - k2, 1)); };
      return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
    };
    const rgbToHsl = (r, g, b) => {
      r /= 255; g /= 255; b /= 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
      if (!d) return [0, 0, l];
      const s = d / (1 - Math.abs(2 * l - 1));
      const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return [h * 60, s, l];
    };
    const moodCache = new Map();
    function moodOf(s) {
      if (moodCache.has(s.id)) return Promise.resolve(moodCache.get(s.id));
      const fallback = hslToRgb(s.hue, 0.6, 0.55);
      if (!s.art) return Promise.resolve(fallback);
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const c = document.createElement("canvas"); c.width = c.height = 32;
            const g = c.getContext("2d", { willReadFrequently: true });
            g.drawImage(img, 0, 0, 32, 32);
            const px = g.getImageData(0, 0, 32, 32).data;
            let R = 0, G = 0, B = 0, W = 0;
            for (let i = 0; i < px.length; i += 4) {
              const [, sat, lum] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
              const w = Math.pow(sat, 1.6) * Math.max(0, 1 - Math.abs(lum - 0.55) * 1.6) + 0.002;
              R += px[i] * w; G += px[i + 1] * w; B += px[i + 2] * w; W += w;
            }
            let [h, sat, lum] = rgbToHsl(R / W, G / W, B / W);
            sat = Math.max(0.42, Math.min(0.9, sat * 1.3)); lum = Math.max(0.45, Math.min(0.62, lum));
            const rgb = sat < 0.05 ? fallback : hslToRgb(h, sat, lum);
            moodCache.set(s.id, rgb); resolve(rgb);
          } catch (e) { resolve(fallback); }
        };
        img.onerror = () => resolve(fallback);
        img.src = s.art.replace("600x600", "64x64");
      });
    }
    let moodFor = -1;
    function paintMood() {
      const cur = engine.current(); if (!cur) return;
      moodFor = cur.id;
      moodOf(cur).then((rgb) => {
        if (moodFor !== cur.id) return;
        const root = document.documentElement.style;
        root.setProperty("--mood", "rgb(" + rgb.join(",") + ")");
        root.setProperty("--mood-rgb", rgb.join(","));
      });
    }
    window.addEventListener("epik:record", paintMood);

    // ----- beat pulse: an envelope at the song's approximate tempo, for page effects -----
    // YouTube does not expose the audio, so the tempo is a guess from the song's mood.
    const BPM = { 신남: 124, 설렘: 104, 위로: 92, 차분: 82, 울적: 76 };
    const beatEls = [...document.querySelectorAll("[data-beat]")];
    let beatWas = -1;
    window.addEventListener("epik:frame", (e) => {
      const d = e.detail, cur = d.current;
      let beat = 0;
      if (d.playing && cur && engine.state.phase === "playing" && !still.matches) {
        const bpm = BPM[cur.mood[0]] || 96;
        const phase = (d.t * bpm / 60) % 1;
        beat = Math.pow(1 - phase, 3);
      }
      const v = Math.round(beat * 100) / 100;
      if (v === beatWas) return;
      beatWas = v;
      beatEls.forEach((el) => el.style.setProperty("--beat", v));
    });

    async function hydrate() {
      const firstOrder = [...new Set([...(fromLink.song ? [fromLink.song] : []), ...scored().map((r) => r.s), ...SONGS])];
      for (const s of firstOrder) {
        if (s.art || s.missing) continue;
        try { Object.assign(s, await lookup(s)); } catch (e) { s.missing = true; }
        engine.refresh(s);
        renderList();
        const cur = engine.current();
        if (cur && cur.id === s.id) { renderNow(); paintMood(); }
      }
    }
    renderFilters();
    renderSides();
    renderList();
    writeHash();
    window.dispatchEvent(new Event("epik:filters"));
    hydrate();
  }

  window.EPIK = { SONGS, FILTERS, picked, audio, media, sfx, setVolume, bindFader, onPress, bindArm, backdrop, createEngine, mount, fmt, store, still };
})();
