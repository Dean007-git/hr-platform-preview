/* ==========================================================================
   Stageshow Vanilla Kit (Zero-Dependency ES Module Runtime)
   Brings Benji Taylor's Stage + Act choreographer to pure HTML/ES Modules:
   - Responsive stage scaling (ResizeObserver) + IntersectionObserver pause
   - Measured getBoundingClientRect() targets (off-text aim by default)
   - Shallow hand-like cursor arc + automatic cursor kind morphing + click ripple
   - Poster frame fallback for prefers-reduced-motion & manual pause/replay
   ========================================================================== */

export class StageStopped extends Error {}

const HOTSPOT = {
  pointer: { x: 7.5, y: 5.25 },
  hand: { x: 9.75, y: 3.25 },
  open: { x: 11.7, y: 10.4 },
  grab: { x: 12, y: 12 },
  ibeam: { x: 5, y: 8 },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutQuart = t => 1 - Math.pow(1 - t, 4);

/** Decorative skeleton bar HTML helper (`aria-hidden="true"`) */
export function ssBar(w = "56%", h = 6, tone = 2) {
  const widthCss = typeof w === "number" ? `${w}px` : w;
  return `<span class="ss-bar" data-tone="${tone}" style="--bar-w:${widthCss};--bar-h:${h}px" aria-hidden="true"></span>`;
}

/** Authentic macOS SVG cursor layer with hotspot alignment */
export function ssCursorHtml() {
  const glyphs = {
    pointer: `<svg height="24" width="24" viewBox="0 0 32 32" fill="none"><g transform="translate(10 7)"><path d="m6.148 18.473 1.863-1.003 1.615-.839-2.568-4.816h4.332l-11.379-11.408v16.015l3.316-3.221z" fill="#fff"/><path d="m6.431 17 1.765-.941-2.775-5.202h3.604l-8.025-8.043v11.188l2.53-2.442z" fill="#000"/></g></svg>`,
    hand: `<svg width="26" height="26" viewBox="0 0 32 32" fill="none"><path d="M10.6 6a1.7 1.7 0 0 1 3.4 0v6.6a1.3 1.3 0 0 1 2.6 0v.7a1.3 1.3 0 0 1 2.6 0v.7a1.3 1.3 0 0 1 2.6 0V19c0 3.1-2 5.6-5 5.6h-2.6c-2 0-3.3-.9-4.4-2.4l-3.1-4.1c-.6-.9-.4-2 .5-2.5.8-.4 1.7-.2 2.3.5l1.1 1.4V6Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/><path d="M14 12.6v3.6M16.6 13.3v3M19.2 14v2.6" stroke="#000" stroke-width="1" stroke-linecap="round"/></svg>`,
    ibeam: `<svg width="10" height="16" viewBox="0 0 10 16" fill="none"><path d="M3 1H7M3 15H7M5 1V15" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M3 1H7M3 15H7M5 1V15" stroke="#000" stroke-width="1" stroke-linecap="round"/></svg>`,
  };

  const inner = Object.entries(glyphs)
    .map(([kind, svg]) => {
      const hot = HOTSPOT[kind] || HOTSPOT.pointer;
      return `<div class="ss-cursor__glyph" data-glyph="${kind}" data-active="${kind === "pointer"}" style="margin-left:${-hot.x}px;margin-top:${-hot.y}px;transform-origin:${hot.x}px ${hot.y}px">${svg}</div>`;
    })
    .join("");

  return `<div class="ss-cursor" data-kind="pointer" aria-hidden="true"><div class="ss-cursor__press">${inner}</div></div>`;
}

/** Smooth tabular number ticker (no blur, holds completed value cleanly) */
export function animateCount(el, toValue, opts = {}) {
  if (!el) return Promise.resolve();
  const fromValue = Number(opts.from ?? (String(el.textContent || "0").replace(/[^\d.-]/g, "") || 0));
  const target = Number(toValue) || 0;
  const duration = opts.duration ?? 560;
  const suffix = opts.suffix ?? "";
  const prefix = opts.prefix ?? "";
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  if (reduced || duration <= 0 || fromValue === target) {
    el.textContent = `${prefix}${target.toLocaleString("zh-CN")}${suffix}`;
    return Promise.resolve();
  }

  return new Promise(resolve => {
    const start = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      const cur = Math.round(fromValue + (target - fromValue) * easeOutQuart(t));
      el.textContent = `${prefix}${cur.toLocaleString("zh-CN")}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

/**
 * Mounts a responsive, choreographed Stageshow scene into `fitEl`.
 *
 * @param {HTMLElement} fitEl - Wrapper element with `.ss-fit`
 * @param {Object} options
 * @param {number} options.width - Design width in stage px (e.g. 540)
 * @param {number} options.height - Design height in stage px (e.g. 256)
 * @param {Object} options.initial - Initial state object
 * @param {Object} options.poster - Settled payoff state for reduced-motion / paused poster
 * @param {{x:number, y:number}} [options.rest] - Default resting cursor point on empty surface
 * @param {(stageEl: HTMLElement, state: Object) => void} options.applyState - Updates DOM attributes/text from state without remounting
 * @param {(act: Object) => Promise<void>} options.script - Async 3-5 beat choreography loop
 */
export function mountStage(fitEl, options) {
  if (!fitEl) return null;
  const stageEl = fitEl.querySelector(".ss-stage");
  if (!stageEl) return null;

  const designW = options.width || 540;
  const designH = options.height || 256;
  const restPt = options.rest || { x: designW - 58, y: designH - 42 };
  const speed = options.speed || 1;

  stageEl.style.width = `${designW}px`;
  stageEl.style.height = `${designH}px`;

  // Ensure cursor element exists
  let cursorEl = stageEl.querySelector(".ss-cursor");
  if (!cursorEl) {
    stageEl.insertAdjacentHTML("beforeend", ssCursorHtml());
    cursorEl = stageEl.querySelector(".ss-cursor");
  }

  let scale = 1;
  let state = structuredClone(options.initial || {});
  let pos = { ...restPt };
  let currentKind = "pointer";
  let hoveredEl = null;
  let runAbort = null;
  let playing = true;
  let inView = true;
  let destroyed = false;

  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  const syncScale = () => {
    if (destroyed || !fitEl.isConnected) return;
    const availW = fitEl.clientWidth || designW;
    scale = Math.min(1, availW / designW);
    stageEl.style.transform = `scale(${scale})`;
    fitEl.style.height = `${Math.round(designH * scale)}px`;
  };

  const ro = new ResizeObserver(syncScale);
  ro.observe(fitEl);
  syncScale();

  const setCursorKind = kind => {
    const k = HOTSPOT[kind] ? kind : "pointer";
    if (k === currentKind) return;
    currentKind = k;
    cursorEl.dataset.kind = k;
    cursorEl.querySelectorAll(".ss-cursor__glyph").forEach(g => {
      g.dataset.active = String(g.dataset.glyph === k);
    });
  };

  const placeCursor = pt => {
    pos = { x: pt.x, y: pt.y };
    cursorEl.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
  };

  const spawnRipple = pt => {
    const r = document.createElement("span");
    r.className = "ss-ripple";
    r.style.left = `${pt.x}px`;
    r.style.top = `${pt.y}px`;
    stageEl.appendChild(r);
    r.addEventListener("animationend", () => r.remove(), { once: true });
  };

  const setHover = el => {
    if (hoveredEl === el) return;
    if (hoveredEl) hoveredEl.removeAttribute("data-hover");
    hoveredEl = el;
    if (hoveredEl) hoveredEl.setAttribute("data-hover", "true");
  };

  const resolveTarget = (target, opts = {}) => {
    if (typeof target === "object" && target !== null && typeof target.x === "number") {
      return { point: { x: target.x, y: target.y }, el: null };
    }
    const el = stageEl.querySelector(`[data-target="${target}"]`);
    if (!el) return { point: { ...pos }, el: null };
    const stageBox = stageEl.getBoundingClientRect();
    const s = stageBox.width / designW || scale || 1;
    const box = el.getBoundingClientRect();
    // Motion rule: never cover the words the cursor clicks — aim toward right side clearance by default
    const fx = opts.aimX ?? Number(el.dataset.aimX || 0.82);
    const fy = opts.aimY ?? Number(el.dataset.aimY || 0.56);
    return {
      el,
      point: {
        x: (box.left - stageBox.left) / s + (box.width / s) * fx,
        y: (box.top - stageBox.top) / s + (box.height / s) * fy,
      },
    };
  };

  const detectCursorKindAt = el => {
    if (!el) return "pointer";
    const marked = el.closest("[data-cursor]");
    if (marked && stageEl.contains(marked)) return marked.dataset.cursor;
    if (el.matches("button, a, [role='button']")) return "hand";
    return "pointer";
  };

  const renderState = nextPatch => {
    state = { ...state, ...(typeof nextPatch === "function" ? nextPatch(state) : nextPatch) };
    options.applyState?.(stageEl, state);
  };

  const stopRun = () => {
    if (runAbort) {
      runAbort.abort();
      runAbort = null;
    }
    cursorEl?.removeAttribute("data-pressed");
    setHover(null);
  };

  const showPoster = () => {
    stopRun();
    stageEl.setAttribute("data-instant", "");
    renderState(structuredClone(options.poster || options.initial || {}));
    placeCursor(restPt);
    cursorEl.dataset.hidden = "true";
    requestAnimationFrame(() => stageEl.removeAttribute("data-instant"));
  };

  const createAct = signal => {
    const check = () => {
      if (signal.aborted || destroyed) throw new StageStopped();
    };
    const wait = ms =>
      new Promise((res, rej) => {
        check();
        const id = setTimeout(() => {
          signal.removeEventListener("abort", onAbort);
          if (signal.aborted) rej(new StageStopped());
          else res();
        }, ms / speed);
        function onAbort() {
          clearTimeout(id);
          rej(new StageStopped());
        }
        signal.addEventListener("abort", onAbort, { once: true });
      });

    const frame = () =>
      new Promise((res, rej) => {
        check();
        const id = requestAnimationFrame(() => {
          signal.removeEventListener("abort", onAbort);
          if (signal.aborted) rej(new StageStopped());
          else res();
        });
        function onAbort() {
          cancelAnimationFrame(id);
          rej(new StageStopped());
        }
        signal.addEventListener("abort", onAbort, { once: true });
      });

    const tween = async (ms, stepFn) => {
      const start = performance.now();
      const dur = Math.max(16, ms / speed);
      for (;;) {
        check();
        const t = Math.min(1, (performance.now() - start) / dur);
        stepFn(t);
        if (t >= 1) return;
        await frame();
      }
    };

    const act = {
      get signal() {
        return signal;
      },
      get state() {
        return state;
      },
      wait,
      async set(patch) {
        check();
        renderState(patch);
        await frame();
      },
      async snap(patch) {
        check();
        stageEl.setAttribute("data-instant", "");
        renderState(patch);
        await frame();
        await frame();
        stageEl.removeAttribute("data-instant");
      },
      place(target, opts) {
        if (signal.aborted) return;
        const { point, el } = resolveTarget(target, opts);
        placeCursor(point);
        setCursorKind(detectCursorKindAt(el));
      },
      async enter(target, opts = {}) {
        check();
        cursorEl.removeAttribute("data-hidden");
        const { point: end, el } = resolveTarget(target, opts);
        const from = { x: designW + 28, y: clamp(end.y + 34, 24, designH - 16) };
        placeCursor(from);
        setCursorKind("pointer");
        await tween(opts.duration ?? 620, t => {
          const e = easeOutQuart(t);
          placeCursor({
            x: from.x + (end.x - from.x) * e,
            y: from.y + (end.y - from.y) * e,
          });
          if (t > 0.72) setCursorKind(detectCursorKindAt(el));
        });
        setHover(el);
      },
      async move(target, opts = {}) {
        check();
        cursorEl.removeAttribute("data-hidden");
        const from = { ...pos };
        const { point: end, el } = resolveTarget(target, opts);
        const dist = Math.hypot(end.x - from.x, end.y - from.y);
        if (dist < 1) {
          setHover(el);
          setCursorKind(detectCursorKindAt(el));
          return;
        }
        setHover(null);
        // Hand-like shallow arc (stageshow/kit/act.ts)
        const bow = Math.min(dist * 0.08, 22);
        const nx = -(end.y - from.y) / dist;
        const ny = (end.x - from.x) / dist;
        const dur = opts.duration ?? clamp(280 + dist * 0.95, 320, 680);
        const nextKind = detectCursorKindAt(el);
        await tween(dur, t => {
          const e = easeInOutCubic(t);
          const lift = Math.sin(Math.PI * e) * bow;
          placeCursor({
            x: from.x + (end.x - from.x) * e + nx * lift,
            y: from.y + (end.y - from.y) * e + ny * lift,
          });
          if (t > 0.68) setCursorKind(nextKind);
        });
        setHover(el);
        setCursorKind(nextKind);
      },
      async click(target, opts = {}) {
        check();
        let el = hoveredEl;
        if (target !== undefined) {
          await act.move(target, opts);
          el = resolveTarget(target, opts).el;
          await wait(110);
        }
        check();
        cursorEl.setAttribute("data-pressed", "true");
        el?.setAttribute("data-pressed", "true");
        if (opts.ripple !== false) spawnRipple(pos);
        await wait(105);
        cursorEl.removeAttribute("data-pressed");
        el?.removeAttribute("data-pressed");
      },
      async stagger(items, fn, gap = 65) {
        await Promise.all(
          items.map(async (item, idx) => {
            if (idx > 0) await wait(gap * idx);
            check();
            await fn(item, idx);
          })
        );
      },
      async count(selector, toVal, opts = {}) {
        check();
        const el = stageEl.querySelector(selector);
        if (!el) return;
        await animateCount(el, toVal, opts);
      },
    };
    return act;
  };

  const runLoop = async () => {
    if (destroyed || !playing || !inView || reducedMotion) return;
    stopRun();
    const ac = new AbortController();
    runAbort = ac;

    // Start cleanly from initial frame
    stageEl.setAttribute("data-instant", "");
    renderState(structuredClone(options.initial || {}));
    placeCursor(restPt);
    setCursorKind("pointer");
    cursorEl.dataset.hidden = "true";
    await new Promise(r => requestAnimationFrame(r));
    stageEl.removeAttribute("data-instant");

    const act = createAct(ac.signal);
    try {
      while (!ac.signal.aborted && !destroyed && playing && inView) {
        await options.script(act);
      }
    } catch (err) {
      if (!(err instanceof StageStopped)) {
        console.error("[stageshow-vanilla] script error:", err);
      }
    }
  };

  const io = new IntersectionObserver(
    entries => {
      const entry = entries[0];
      if (!entry) return;
      inView = entry.isIntersecting;
      if (!inView) stopRun();
      else if (playing && !reducedMotion) runLoop();
    },
    { threshold: 0.15 }
  );
  io.observe(fitEl);

  if (reducedMotion) {
    playing = false;
    showPoster();
  } else {
    runLoop();
  }

  return {
    get isPlaying() {
      return playing;
    },
    play() {
      if (destroyed) return;
      playing = true;
      runLoop();
    },
    pause(toPoster = true) {
      playing = false;
      if (toPoster) showPoster();
      else stopRun();
    },
    toggle() {
      if (playing) this.pause(true);
      else this.play();
      return playing;
    },
    replay() {
      playing = true;
      runLoop();
    },
    destroy() {
      destroyed = true;
      stopRun();
      ro.disconnect();
      io.disconnect();
    },
  };
}
