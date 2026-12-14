/* Taylormade Creative | Blue Hour and the chapter 01 laptop */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const track = (n, p) => { try { window.gtag?.("event", n, p); } catch (_) {} };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  const set = $(".hm-set");
  if (set && set.dataset.query && window.IntersectionObserver && window.createImageBitmap && location.protocol !== "file:") {
    const root = "assets/film/blue-hour/";
    const mq = matchMedia(set.dataset.query), narrow = matchMedia("(max-width: 959px)");
    const box = $(".hm-set__box", set), canvas = $("canvas", box);
    const ctx = canvas.getContext("2d", {alpha:false});
    const beats = $$(".hm-set__beat", set), tabs = $$(".hm-set__tab", set);
    const stops = beats.map(el => +el.dataset.stop);
    const keys = [...stops,43], last = stops.at(-1);
    const photo = $(".hm-set__photo",set);
    // Hold on the main compositions. 42/43 is a match cut through the monitor.
    const cues = [[0,0],[.045,0],[.154,22],[.237,22],[.313,42],[.317,43],[.365,53],[.437,53],[.559,82],[.637,82],[.763,102],[.837,102],[.959,130],[1,130]];
    // Normalized horizontal position of the subject for each mobile pan.
    const centers = [[0,.344],[12,.332],[22,.35],[42,.5],[43,.5],[53,.687],[63,.41],[70,.51],[78,.694],[82,.694],[92,.53],[102,.329],[112,.488],[130,.599]];
    function sample(points,x) {
      for (let i=1;i<points.length;i++) {
        const [b,v]=points[i], [a,u]=points[i-1];
        if (x<=b) return u+(v-u)*clamp((x-a)/(b-a));
      }
      return points.at(-1)[1];
    }
    const stage = $(".hm-set__stage",set);
    const span = () => Math.max(1,set.offsetHeight - stage.offsetHeight);
    const read = () => clamp(-set.getBoundingClientRect().top / span());
    const position = i => scrollY+set.getBoundingClientRect().top+span()*(i/5);
    let current=0, target=0, prev=0, raf=0, view=false, session=null;
    const kick = () => { if (view && session && !raf) raf=requestAnimationFrame(tick); };
    function stop() {
      cancelAnimationFrame(raf); raf=0; prev=0;
      if (session) {
        session.abort.abort();
        session.images.forEach(im=>im.close());
        session=null;
      }
      canvas.width=canvas.height=1;
      set.classList.remove("is-live");
      beats.forEach(el=>el.classList.remove("is-on"));
      photo.classList.remove("is-on");
      tabs.forEach(el=>el.removeAttribute("aria-current"));
    }
    function setup() {
      stop();
      if (!ctx || !mq.matches || navigator.connection?.saveData) return;
      const mobile = narrow.matches;
      if(!mobile) box.style.removeProperty("--pan");
      // The optional 4K review URL keeps every frame at its rendered size.
      // Default playback reserves UHD for the stills on high-density displays.
      const full4k = !mobile && (set.dataset.quality==="4k" || new URLSearchParams(location.search).get("studio")==="4k");
      const ultra = full4k || (!mobile && innerWidth*devicePixelRatio>=2700);
      const width = mobile ? 960 : ultra ? 3840 : 1920;
      canvas.width=width; canvas.height=width*9/16;
      set.classList.add("is-live");
      session={mobile,ultra,full4k,abort:new AbortController(),images:new Map(),pending:new Set(),
        blobs:new Map(),queue:[],last:-1,loading:false,photoReady:false,attempts:0};
      current=target=read();
      if (view) load(session);
      kick();
    }
    // Fetch compressed frames once. Prioritize the six destinations and fill
    // the gaps progressively. Pending decodes are separate from downloads.
    async function load(s) {
      if (!s || s.loading) return;
      s.loading=true;
      const url=root+(s.mobile ? "small/" : "")+"campaign.webp";
      const still=new Image();
      still.onload=()=>{
        if (s!==session) return;
        photo.style.backgroundImage='url("'+url+'")';
        s.photoReady=true;
        kick();
      };
      still.src=url;
      const order=new Set(keys);
      for (const step of [8,4,2,1]) for(let i=0;i<=last;i+=step) order.add(i);
      // Start with the nearest stop when arriving on a restored scroll position.
      const now=Math.round(sample(cues,read()));
      s.queue=[...order].filter(k=>k!==now);
      s.queue.unshift(now);
      const fetchOne=async()=>{
        while (s.queue.length && session===s && view) {
          const k=s.queue.shift();
          const profile=s.mobile?"small":(s.full4k || (s.ultra && keys.includes(k)))?"uhd":"hd";
          const file=String(k).padStart(3,"0")+".webp";
          try {
            const r=await fetch(root+profile+"/"+file,{signal:s.abort.signal});
            if (!r.ok) throw new Error("Unavailable frame");
            s.blobs.set(k,await r.blob());
          } catch (_) {
            if (s.abort.signal.aborted) return;
            // A missing hero frame can still be shown using its low-bandwidth copy.
            if (keys.includes(k) && !s.mobile) try {
              const r=await fetch(root+"small/"+file,{signal:s.abort.signal});
              if(r.ok) s.blobs.set(k,await r.blob());
            } catch (_) {}
          }
          kick();
        }
      };
      s.download=async()=>{
        if(s.fetching || s!==session) return;
        s.fetching=true;
        await Promise.all(Array.from({length:s.mobile?3:5},fetchOne));
        s.fetching=false;
        if (s===session && !s.queue.length && !s.blobs.size) stop();
        else if (view && s===session && s.queue.length) s.download();
      };
      s.download();
    }
    function draw(s,want) {
      // An 8 MP image occupies 32 MiB decoded. Keep only a short moving
      // window and release unused ImageBitmaps, even on large displays.
      const radius=s.full4k?2:s.mobile?4:s.ultra?3:5;
      const nearest=items=>{
        let best=-1;
        for (const k of items.keys()) if (best<0 || Math.abs(k-want)<Math.abs(best-want)) best=k;
        return best;
      };
      const closest=s.blobs.has(want)?want:nearest(s.blobs);
      const toDecode= k=>{
        if(k<0 || s.pending.size>=(s.full4k?2:3) || !s.blobs.has(k) || s.images.has(k) || s.pending.has(k))return;
        s.pending.add(k);
        createImageBitmap(s.blobs.get(k)).then(im=>{
          if(s!==session || !view) im.close();
          else s.images.set(k,im);
        }).catch(()=>{
          s.blobs.delete(k);
          if (session===s && ++s.attempts>=5 && !s.images.size) stop();
        }).finally(()=>{s.pending.delete(k);kick();});
      };
      toDecode(closest);
      const dir=target>=current ? 1:-1;
      for(let d=1;d<=radius;d++){toDecode(want+d*dir);toDecode(want-d*dir);}
      const best=nearest(s.images);
      if (best>=0 && best!==s.last) {
        ctx.drawImage(s.images.get(best),0,0,canvas.width,canvas.height);
        s.last=best;
      }
      for (const [k,im] of s.images) if (k!==best && Math.abs(k-want)>radius) {im.close();s.images.delete(k);}
      if (s.mobile) {
        // Open up the framing on wide views to fit both lights at the start,
        // then the app, website and camera together at the end.
        const f=best<0?want:best;
        const widen=sample([[0,.89],[16,1],[107,1],[130,.84]],f);
        const scale=Math.min(1,Math.max(widen,set.clientWidth/box.offsetWidth));
        const width=box.offsetWidth*scale;
        const room=Math.max(0,(width-set.clientWidth)/2);
        box.style.setProperty("--zoom",scale.toFixed(4));
        const pan=clamp((.5-sample(centers,f))*width,-room,room);
        box.style.setProperty("--pan",pan.toFixed(2)+"px");
      }
    }
    function tick(now) {
      raf=0;
      const s=session;
      if (!view || !s) return;
      const dt=prev ? Math.min(now-prev,48):16; prev=now;
      current+=(target-current)*(1-Math.exp(-dt/62));
      if(Math.abs(target-current)<.0005)current=target;
      const want=Math.round(sample(cues,current));
      draw(s,want);
      const active=Math.round(current*5);
      const on=Math.abs(current-active/5)<.068;
      beats.forEach((el,i)=>el.classList.toggle("is-on",on && i===active));
      tabs.forEach((el,i)=>{
        if(i===active && !el.hasAttribute("aria-current"))el.setAttribute("aria-current","step");
        if(i!==active)el.removeAttribute("aria-current");
      });
      photo.classList.toggle("is-on",s.photoReady && current>=.361 && current<=.437);
      if(current!==target) kick();
      else prev=0;
    }
    const move=()=>{ if(session){target=read();kick();} };
    const near=new IntersectionObserver(([e])=>{
      view=e.isIntersecting;
      if(!session)return;
      if(view) {
        if(!session.loading)load(session);
        else session.download?.();
        current=target=read();kick();
      } else {
        session.images.forEach(im=>im.close());
        session.images.clear();session.last=-1;
      }
    },{rootMargin:"55% 0px"});
    tabs.forEach((tab,i)=>tab.addEventListener("click",()=>{
      if(!session)return;
      window.scrollTo({top:position(i),behavior:"smooth"});
      track("home_set",{beat:tab.textContent.trim()});
    }));
    addEventListener("scroll",move,{passive:true});
    addEventListener("resize",move,{passive:true});
    mq.addEventListener?.("change",setup);
    addEventListener("beforeprint",stop);
    addEventListener("afterprint",setup);
    narrow.addEventListener?.("change",setup);
    navigator.connection?.addEventListener?.("change",()=>{
      if (Boolean(session)===Boolean(navigator.connection.saveData))setup();
    });
    setup();
    set.dataset.ready="yes";
    near.observe(set);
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
