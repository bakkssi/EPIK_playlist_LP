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
  function createEngine({ restPhi, leadIn, leadOut, onDraw, onRecord }) {
    const RPM = 100 / 3;
    const FULL = RPM * 6; // degrees per second
    const st = { phi: restPhi, phiTo: restPhi, lift: 0, liftTo: 0, turn: 0, omega: 0, motor: false, phase: "rest", wantPlay: false, sim: 0 };
    let current = null, onRest = null, ended = false;
    let last = 0, frame = 0;
    const real = () => media.playable;

    function setRecord(song) {
      current = song; ended = false; st.sim = 0;
      media.set(song);
      onRecord && onRecord(song);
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
      if (st.phase === "playing" || st.phase === "swinging") st.phiTo = grooveAt(f);
      kick(); emit();
      setTimeout(emit, 120);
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
        case "rising": if (near(st.lift, 1, 0.012)) { st.phase = "swinging"; st.phiTo = grooveAt(progress()); } break;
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
          st.phiTo = grooveAt(progress());
          break;
        case "leaving": if (near(st.lift, 1, 0.012)) { st.phase = "returning"; st.phiTo = restPhi; } break;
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
      load(song, autoplay) {
        if (st.phase === "rest") { setRecord(song); if (autoplay) startPlay(); emit(); kick(); return; }
        stopPlay(() => { setRecord(song); if (autoplay) setTimeout(startPlay, 250); });
      },
      toggle, seek, isOn: () => st.wantPlay, current: () => current, state: st,
      refresh(song) {
        if (!current || song.id !== current.id) return;
        media.refresh(song);
        onRecord && onRecord(song);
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
    if (videoBox) media.mount(videoBox);
    let queue = [];

    const thumb = (s, size) => s.art
      ? '<img src="' + esc(s.art.replace("600x600", size + "x" + size)) + '" alt="' + esc((s.album || s.title) + " 앨범 커버") + '" loading="lazy">'
      : '<span class="ph" style="--h:' + s.hue + '">' + (s.missing ? "?" : "") + "</span>";

    function renderFilters() {
      filterRoot.innerHTML = Object.entries(FILTERS).map(([key, f]) =>
        '<fieldset class="fl-group"><legend>' + f.label + '</legend><div class="fl-chips">' +
        ["전체", ...f.options].map((o) => {
          const val = o === "전체" ? "" : o;
          return '<button type="button" class="chip" data-key="' + key + '" data-val="' + val + '" aria-pressed="' + ((picked[key] || "") === val) + '">' + o + "</button>";
        }).join("") + "</div></fieldset>").join("");
    }
    filterRoot.addEventListener("click", (e) => {
      const b = e.target.closest(".chip"); if (!b) return; sfx.play("chip");
      picked[b.dataset.key] = b.dataset.val;
      store.set("epik-filters", picked);
      renderFilters(); renderList();
    });

    function renderList() {
      const rows = scored();
      const cur = engine.current();
      queue = rows.map((r) => r.s);
      titleEl.textContent = playlistName();
      countEl.textContent = rows.length + "곡";
      listRoot.innerHTML = rows.map((r, i) => {
        const s = r.s;
        const pips = r.of ? '<span class="pips" role="img" aria-label="필터 ' + r.of + "개 중 " + r.hit + '개 일치">' + Array.from({ length: r.of }, (_, j) => "<i" + (j < r.hit ? ' class="on"' : "") + "></i>").join("") + "</span>" : "";
        return '<li><button type="button" class="track" data-id="' + s.id + '" aria-current="' + !!(cur && cur.id === s.id) + '">' +
          '<span class="no">' + String(i + 1).padStart(2, "0") + "</span>" +
          '<span class="th">' + thumb(s, rowThumb) + "</span>" +
          '<span class="meta"><span class="t">' + esc(s.title) + '</span><span class="a">' +
          esc(s.album ? s.album + (s.year ? " · " + s.year : "") : s.missing ? "미리듣기를 찾지 못함" : "앨범 정보 불러오는 중") + "</span></span>" +
          pips + "</button></li>";
      }).join("");
      if (!cur && queue[0]) engine.load(queue[0], false);
    }
    listRoot.addEventListener("click", (e) => {
      const b = e.target.closest(".track"); if (!b) return;
      const s = SONGS[+b.dataset.id];
      const cur = engine.current();
      if (cur && cur.id === s.id) engine.toggle(); else { sfx.play("click"); engine.load(s, true); }
    });

    function renderNow() {
      const cur = engine.current();
      if (!cur) { nowEl.innerHTML = ""; return; }
      nowEl.innerHTML = '<span class="now-art">' + thumb(cur, nowThumb) + '</span><span class="now-meta"><span class="eyebrow">지금 플래터 위</span><strong>' + esc(cur.title) + "</strong><span>" +
        esc(cur.album ? cur.album + (cur.year ? " · " + cur.year : "") : "에픽하이") + "</span>" +
        sourceHint(cur) + "</span>";
    }
    function sourceHint(cur) {
      if (media.mode === "yt") return '<span class="hint src-yt">전곡 재생 · YouTube · <a href="https://www.youtube.com/watch?v=' + esc(cur.yt) + '" target="_blank" rel="noopener">YouTube에서 보기</a></span>';
      if (media.mode === "audio") return '<span class="hint">30초 미리듣기 · Apple Music' + (cur.link ? ' · <a href="' + esc(cur.link) + '" target="_blank" rel="noopener">Apple Music에서 듣기</a>' : "") + "</span>";
      return '<span class="hint">재생할 음원을 찾지 못해 바늘만 움직입니다</span>';
    }
    window.addEventListener("epik:media-source", renderNow);
    window.addEventListener("epik:record", () => {
      renderNow();
      const cur = engine.current();
      listRoot.querySelectorAll(".track").forEach((b) => b.setAttribute("aria-current", String(!!cur && +b.dataset.id === cur.id)));
    });
    window.addEventListener("epik:ended", () => {
      if (!engine.isOn()) return;
      const cur = engine.current();
      const i = queue.findIndex((s) => cur && s.id === cur.id);
      const next = queue[(i + 1) % queue.length];
      if (next) engine.load(next, true);
    });

    // ----- play bar and volume -----
    if (tp) {
      tp.innerHTML =
        '<button type="button" class="tp-play" aria-label="재생">' + ICON.play + "</button>" +
        '<div class="tp-bar"><span class="tp-time" data-tp="cur">0:00</span>' +
        '<input type="range" class="tp-seek" min="0" max="1000" step="1" value="0" aria-label="재생 위치">' +
        '<span class="tp-time" data-tp="dur">0:30</span></div>' +
        '<div class="tp-vol"><button type="button" class="tp-mute" aria-label="음소거">' + ICON.vol2 + "</button>" +
        '<input type="range" class="tp-volume" min="0" max="100" step="1" aria-label="음량"><span class="tp-time tp-pct" data-tp="pct"></span></div>';
      const playBtn = tp.querySelector(".tp-play");
      const seekEl = tp.querySelector(".tp-seek");
      const curEl = tp.querySelector('[data-tp="cur"]');
      const durEl = tp.querySelector('[data-tp="dur"]');
      const muteBtn = tp.querySelector(".tp-mute");
      const volEl = tp.querySelector(".tp-volume");
      const pctEl = tp.querySelector('[data-tp="pct"]');
      let dragging = false, total = SIM_LENGTH, wasOn = null;

      playBtn.addEventListener("click", () => engine.toggle());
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
      volEl.addEventListener("input", () => setVolume(volEl.value / 100));
      muteBtn.addEventListener("click", () => { sfx.play("click");
        if (audio.volume === 0) setVolume(0.5, { mute: false });
        else setVolume(audio.volume, { mute: !audio.muted });
      });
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
    }

    async function hydrate() {
      const order = [...new Set([...scored().map((r) => r.s), ...SONGS])];
      for (const s of order) {
        if (s.art || s.missing) continue;
        try { Object.assign(s, await lookup(s)); } catch (e) { s.missing = true; }
        engine.refresh(s);
        renderList();
        const cur = engine.current();
        if (cur && cur.id === s.id) renderNow();
      }
    }
    renderFilters();
    renderList();
    hydrate();
  }

  window.EPIK = { SONGS, FILTERS, audio, media, sfx, setVolume, bindFader, onPress, createEngine, mount, fmt, store, still };
})();
