/* THE SET (scroll film) + the laptop in 01. No library. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const track = (n, p) => { try { window.gtag?.("event", n, p); } catch (_) {} };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- the film ---------- */
  const set = $(".hm-set");
  if (set) {
    const BASE = "assets/film/set/f_", V = "?v=2", LAST = 130, W = 1920, H = 1080;
    // [scroll 0..1, frame]: flat stretches are the holds where a line is read
    const MAP = [[0, 0], [.05, 0], [.14, 22], [.25, 22], [.35, 42.4], [.36, 43], [.42, 53], [.575, 53], [.66, 82], [.74, 82], [.79, 102], [.87, 102], [.95, 130], [1, 130]];
    const PHOTO = [.43, .555];
    const BEATS = [[-1, .075], [.135, .275], [.445, .55], [.65, .75], [.785, .88], [.935, 2]];
    const cv = $("canvas", set), cx = cv.getContext("2d", { alpha: false }), shot = $(".hm-set__photo", set), flash = $(".hm-set__flash", set);
    const beats = $$(".hm-set__beat", set), tabs = $$(".hm-set__tab", set);
    const mq = matchMedia("(min-width: 1000px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)");
    const blobs = new Array(LAST + 1), bmp = new Map(), busy = new Set();
    let live = false, cur = 0, target = 0, raf = 0, drawn = -1, loading = false, dirty = false, wasPhoto = false, lastFlash = 0, beat = -1;
    const span = () => set.offsetHeight - innerHeight;
    const read = () => clamp(-set.getBoundingClientRect().top / Math.max(1, span()));
    const frameAt = (p) => { for (let i = 1; i < MAP.length; i++) if (p <= MAP[i][0]) { const [a, x] = MAP[i - 1], [b, y] = MAP[i]; return x + (y - x) * (b > a ? (p - a) / (b - a) : 1); } return LAST; };
    function draw(want) {
      let best = -1;
      for (const k of bmp.keys()) if (best < 0 || Math.abs(k - want) < Math.abs(best - want)) best = k;
      if (best < 0 || best === drawn) return;
      cx.drawImage(bmp.get(best), 0, 0, W, H); drawn = best;
    }
    // keep 18 decoded frames around the playhead, never the whole film (Safari memory)
    function feed(want) {
      for (let d = 0; d <= 9; d++) for (const k of d ? [want + d, want - d] : [want]) {
        if (k < 0 || k > LAST || !blobs[k] || bmp.has(k) || busy.has(k) || busy.size > 5) continue;
        busy.add(k);
        createImageBitmap(blobs[k]).then((b) => { busy.delete(k); if (Math.abs(k - Math.round(frameAt(cur))) > 14) { b.close(); } else bmp.set(k, b); dirty = true; kick(); }, () => busy.delete(k));
      }
      for (const [k, b] of bmp) if (Math.abs(k - want) > 14 && k !== drawn) { if (bmp.size > 4) { b.close(); bmp.delete(k); } }
    }
    function paint() {
      const want = Math.round(frameAt(cur));
      feed(want); draw(want);
      const on = cur >= PHOTO[0] && cur <= PHOTO[1];
      if (on !== wasPhoto) {
        shot.classList.toggle("is-on", on);
        // one soft flash, only going forward, never a strobe
        if (on && target >= cur - .002 && cur < PHOTO[0] + .06 && performance.now() - lastFlash > 2500) { lastFlash = performance.now(); flash.classList.remove("is-go"); void flash.offsetWidth; flash.classList.add("is-go"); }
        wasPhoto = on;
      }
      const b = BEATS.findIndex(([x, y]) => cur >= x && cur <= y);
      if (b !== beat) {
        beats.forEach((el, i) => { el.classList.toggle("is-on", i === b); });
        if (b > 0) tabs.forEach((t) => (+t.dataset.beat === b ? t.setAttribute("aria-current", "true") : t.removeAttribute("aria-current")));
        else if (b === 0) tabs.forEach((t) => t.removeAttribute("aria-current"));
        beat = b;
      }
    }
    function tick() {
      raf = 0; dirty = false;
      cur += (target - cur) * .2; if (Math.abs(target - cur) < .0004) cur = target;
      paint();
      if (cur !== target || dirty) kick();
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    async function load() {
      if (loading) return; loading = true;
      const order = [], seen = new Set(), add = (k) => { if (!seen.has(k)) { seen.add(k); order.push(k); } };
      [0, 22, 43, 53, 82, 102, 130].forEach(add); for (const s of [8, 4, 2, 1]) for (let k = 0; k <= LAST; k += s) add(k);
      const one = async () => { while (order.length) { const k = order.shift(); try { const r = await fetch(`${BASE}${String(k).padStart(3, "0")}.webp${V}`); if (r.ok) { blobs[k] = await r.blob(); kick(); } } catch (_) {} } };
      await Promise.all(Array.from({ length: 6 }, one));
    }
    function setup() {
      live = mq.matches && !navigator.connection?.saveData && !!window.createImageBitmap;
      set.classList.toggle("is-live", live);
      if (!live) return;
      cv.width = W; cv.height = H; drawn = -1;
      const still = $(".hm-set__still", set);
      const first = new Image(); first.onload = () => { if (drawn < 0) cx.drawImage(first, 0, 0, W, H); }; if (scrollY > 8) first.src = still.dataset.src; else addEventListener("scroll", () => { first.src = still.dataset.src; }, { once: true, passive: true });
      cur = target = read(); paint();
    }
    setup();
    mq.addEventListener?.("change", setup);
    addEventListener("scroll", () => { if (live) { target = read(); kick(); } }, { passive: true });
    addEventListener("resize", () => { if (live) { target = read(); kick(); } }, { passive: true });
    // stills are only fetched by screens that show them
    const imgs = $$("img[data-src]", set);
    const near = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      if (live) { load(); const ph = $("img", shot); if (!ph.getAttribute("src")) ph.src = ph.dataset.src; }
      else imgs.forEach((im) => { if (!im.getAttribute("src")) im.src = im.dataset.src; });
    }, { rootMargin: "150% 0px" });
    const start = () => near.observe(set);
    // the hero film loads alone: nothing here is fetched until the visitor starts to scroll
    const armed = () => { if (scrollY > 8) start(); else addEventListener("scroll", start, { once: true, passive: true }); };
    document.readyState === "complete" ? armed() : addEventListener("load", armed, { once: true });
    const to = (p) => window.scrollTo({ top: set.offsetTop + span() * p, behavior: "smooth" });
    tabs.forEach((t) => t.addEventListener("click", () => { const [a, b] = BEATS[+t.dataset.beat]; to((a + Math.min(b, 1)) / 2); track("home_set", { beat: t.textContent.trim() }); }));
  }

  /* ---------- the laptop ---------- */
  const lap = $("[data-lap]");
  if (lap) {
    const Q = JSON.parse(lap.dataset.quad), stage = $(".hm-lap__stage", lap), scr = $(".hm-lap__screen", lap), hit = $(".hm-lap__hit", lap);
    const shots = $$("img", scr), btns = $$(".hm-lap__site", lap), play = $("[data-lap-pause]", lap), cap = $(".hm-lap__cap", lap), visit = $("[data-lap-visit]", lap), url = $(".hm-lap__url", lap), lid = $(".hm-lap__lid", lap);
    const SW = 960, SH = 623, VH = 600;
    // lay the flat 960x623 page (a 23 px address strip + 600 px of site) onto the four corners of the rendered screen
    function fit() {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w) return;
      // the laptop was shot through a 310 mm lens, so its screen is a parallelogram: a flat 2D transform,
      // sharp in every browser (Safari can flatten a 3D one). 1% over, hidden under the rendered bezel.
      const p = Q.map(([x, y]) => [x * w, y * h]), O = 1.01;
      const mid = [0, 1].map((i) => (p[0][i] + p[1][i] + p[2][i] + p[3][i]) / 4);
      const u = [0, 1].map((i) => (p[1][i] - p[0][i] + p[2][i] - p[3][i]) / 2 * O), v = [0, 1].map((i) => (p[3][i] - p[0][i] + p[2][i] - p[1][i]) / 2 * O);
      scr.style.transform = `matrix(${[u[0] / SW, u[1] / SW, v[0] / SH, v[1] / SH, mid[0] - (u[0] + v[0]) / 2, mid[1] - (u[1] + v[1]) / 2].map((n) => n.toFixed(6)).join(",")})`;
      const xs = p.map((v) => v[0]), ys = p.map((v) => v[1]), x = Math.min(...xs), y = Math.min(...ys);
      Object.assign(hit.style, { left: x + "px", top: y + "px", width: Math.max(...xs) - x + "px", height: Math.max(...ys) - y + "px" });
      lap.classList.add("is-set");
    }
    new ResizeObserver(fit).observe(stage); fit();
    const PASS = 6800, STAY = 8300;
    let k = 0, playing = !reduced, timer = 0; const holds = new Set(["offscreen"]);
    const roll = (im, frac, ms) => { im.style.setProperty("--dur", ms + "ms"); im.style.transform = `translateY(${-Math.max(0, im.offsetHeight - VH) * frac}px)`; };
    const home = (im) => { im.style.setProperty("--dur", "900ms"); im.style.transform = ""; };
    const running = () => playing && !holds.size;
    function next() { clearTimeout(timer); if (!running()) return; const im = shots[k]; timer = setTimeout(() => go(k + 1), STAY); if (!btns[k].dataset.still) setTimeout(() => { if (running() && shots[k] === im) roll(im, .6, PASS); }, 700); }
    const ICON = { play: '<path d="M8 5.5v13l10.5-6.5z"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>' };
    const ui = () => { play.firstElementChild.innerHTML = playing ? ICON.pause : ICON.play; play.setAttribute("aria-label", playing ? "Pause the websites" : "Play the websites"); };
    function go(i, user) {
      i = (i + btns.length) % btns.length; if (user) { playing = false; picked = true; ui(); lidDone(); }
      const im = shots[i]; if (!im.getAttribute("src")) im.src = im.dataset.src;
      const old = shots[k]; k = i;
      shots.forEach((s, j) => s.classList.toggle("is-on", j === i)); if (old !== im) setTimeout(() => home(old), 450);
      btns.forEach((b, j) => b.setAttribute("aria-pressed", j === i));
      const d = btns[i].dataset; cap.innerHTML = ""; const n = document.createElement("b"), s = document.createElement("span"); n.textContent = btns[i].textContent; s.textContent = d.what; cap.append(n, s);
      hit.href = visit.href = d.url; const at = new URL(d.url); url.textContent = (at.hostname + at.pathname).replace(/^www\.|\/$/g, ""); hit.setAttribute("aria-label", `Visit ${btns[i].textContent} (opens in a new tab)`);
      next();
    }
    const hold = (w) => { holds.add(w); clearTimeout(timer); }, free = (w) => { if (holds.delete(w)) next(); };
    // the MacBook opens each time you arrive at it: 36 rendered frames. It waits until the machine itself is on screen and someone
    // is actually at the window (a link into a background tab must not spend it). Anything slow or odd: it is simply already open.
    const LID = 36, LIDMS = 1500; let lidState = "open", picked = false;
    function lidDone() {
      if (lidState === "open") return; lidState = "open";
      lap.classList.remove("is-shut"); lid.classList.add("is-out"); free("lid");
    }
    if (!reduced && !navigator.connection?.saveData && "IntersectionObserver" in window) {
      const lx = lid.getContext("2d"), fr = [], base = stage.appendChild(document.createElement("i")); base.className = "hm-lap__base";
      let ok = false, there = false, awake = document.hasFocus(), got = 0, wait = 0;
      const put = (i) => { lx.clearRect(0, 0, 1104, 864); lx.drawImage(fr[i], 0, 0); };
      const shut = () => { lidState = "shut"; holds.add("lid"); clearTimeout(timer); lid.classList.remove("is-out"); lap.classList.add("is-shut"); if (ok) put(0); };
      const play1 = () => {
        if (!ok || !there || lidState !== "shut") return; lidState = "opening"; const t0 = performance.now(); let was = -1;
        const step = (t) => {
          if (lidState !== "opening") return;
          const i = Math.min(LID - 1, Math.max(0, Math.floor((t - t0) / LIDMS * LID)));
          if (i !== was) { put(i); was = i; for (let n = 1; n < 5; n++) fr[i + n]?.decode().catch(() => {}); }
          i < LID - 1 ? requestAnimationFrame(step) : setTimeout(lidDone, 60);
        };
        requestAnimationFrame(step);
      };
      const start = () => { clearTimeout(wait); if (!there || !awake || lidState !== "shut") return; wait = ok ? setTimeout(play1, 500) : setTimeout(lidDone, 4000); };
      const wake = () => { if (awake) return; awake = true; start(); };
      addEventListener("focus", wake); ["pointermove", "pointerdown", "wheel", "touchstart", "keydown"].forEach((n) => addEventListener(n, wake, { passive: true, once: true }));
      shut();
      const near = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return; near.disconnect();
        for (let i = 0; i < LID; i++) { const im = fr[i] = new Image(); im.onload = () => { if (!i) put(0); if (++got === LID) { ok = true; start(); } }; im.onerror = lidDone; im.src = `assets/film/lid/l_${String(i).padStart(2, "0")}.webp?v=4`; }
      }, { rootMargin: "120% 0px" }); near.observe(stage);
      new IntersectionObserver(([e]) => { there = e.isIntersecting; start(); }, { rootMargin: "0px 0px -5% 0px" }).observe(base);
      // gone from view: close it again, so coming back opens it again (not once a visitor has picked a site)
      new IntersectionObserver(([e]) => { if (!e.isIntersecting && ok && lidState === "open" && !picked) { shut(); go(0); home(shots[0]); } }).observe(stage);
    }
    btns.forEach((b, i) => b.addEventListener("click", () => { go(i, true); track("home_site", { site: b.textContent, how: "chip" }); }));
    play.addEventListener("click", () => { playing = !playing; ui(); playing ? next() : (clearTimeout(timer), home(shots[k])); });
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      hit.addEventListener("pointerenter", () => { hold("hover"); if (!reduced && !btns[k].dataset.still) roll(shots[k], 1, Math.min(14000, Math.max(2600, (shots[k].offsetHeight - VH) * 2.4))); });
      hit.addEventListener("pointerleave", () => { home(shots[k]); free("hover"); });
    }
    lap.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) hold("focus"); }); lap.addEventListener("focusout", () => free("focus"));
    new IntersectionObserver(([e]) => { if (e.isIntersecting) { shots.forEach((im) => { if (!im.getAttribute("src")) im.src = im.dataset.src; }); free("offscreen"); } else hold("offscreen"); }, { threshold: .25 }).observe(lap);
    document.addEventListener("visibilitychange", () => (document.hidden ? hold("tab") : free("tab")));
    lap.closest(".hm-ch")?.addEventListener("hm-cover", (e) => (e.detail ? hold("covered") : free("covered")));
    ui();
  }
})();
