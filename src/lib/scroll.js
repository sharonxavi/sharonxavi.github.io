import Lenis from 'lenis';
import { clamp, damp } from './util.js';

/** One clock for the whole page. Lenis smooths the scroll, every scene reads the same number from here. */
export class Scroller {
  constructor(still) {
    this.scenes = []; this.still = still; this.y = scrollY; this.vel = 0; this.wind = 0; this.travel = 0;
    this.lenis = still ? null : new Lenis({ lerp: 0.105, wheelMultiplier: 1, touchMultiplier: 1.4 });
    this.probe = Object.assign(document.createElement('div'), { style: 'position:fixed;top:0;height:100lvh;width:0;visibility:hidden' }); this.pin = Object.assign(document.createElement('div'), { style: 'position:fixed;top:0;height:100svh;width:0;visibility:hidden' }); document.body.append(this.probe, this.pin);
  }
  add(el, scene) { this.scenes.push(Object.assign(scene, { el, theme: el.dataset.theme, dome: el.classList.contains('dome') })); return scene; }
  measure() {
    this.w = document.documentElement.clientWidth; this.vh = this.probe.offsetHeight || innerHeight; this.max = document.documentElement.scrollHeight - innerHeight;
    this.lenis?.resize(); // tell it the new page length now, or a jump near the end stops at the old one
    for (const s of this.scenes) { s.top = s.el.offsetTop; s.height = s.el.offsetHeight; s.span = Math.max(1, s.height - (this.pin.offsetHeight || innerHeight)); }
  }
  frame(time, dt) {
    if (this.lenis) this.lenis.raf(time);
    const y = this.lenis ? this.lenis.animatedScroll : scrollY, raw = (y - this.y) / Math.max(dt, 8) * 16; this.y = y;
    this.vel = damp(this.vel, clamp(raw, -160, 160), 0.18, dt); this.wind = clamp(Math.abs(this.vel) / 60); this.travel += raw;
    const vh = this.vh, t = time / 1000; let top = null, bottom = null, edge = 1e5, dome = 0;
    for (const s of this.scenes) {
      const on = y + vh > s.top - 2 && y < s.top + s.height + 2; s.on = on;
      if (on) {
        const enter = clamp((y + vh - s.top) / vh), exit = clamp((y - s.top - s.span) / vh);
        s.info = { p: clamp((y - s.top) / s.span), enter, exit, offset: s.top > y ? s.top - y : y > s.top + s.span ? s.top + s.span - y : 0, t, dt, vel: this.vel, w: this.w, h: vh };
        if (s.dome) { const k = Math.round(Math.sin(Math.PI * clamp(enter, 0, 1) * 0.5 + Math.PI * 0.5) * 0.12 * vh); s.k = k; if (s.fillEl === undefined) s.fillEl = s.el.querySelector('.fill'); s.fillEl?.style.setProperty('--k', k + 'px'); }
        if (!top) top = s; else if (s.theme !== top.theme && !bottom) { bottom = s; edge = s.top - y; dome = s.k || 0; }
      }
      if (on) s.update?.(s.info);
      else if (s.wasOn !== false) { const past = y > s.top; s.update?.((s.info = { p: past ? 1 : 0, enter: past ? 1 : 0, exit: past ? 1 : 0, offset: past ? -2 * vh : 2 * vh, t, dt, vel: 0, w: this.w, h: vh, off: true })); }
      s.wasOn = on;
    }
    this.top = top; this.print = [top?.over || top?.theme || 'night', bottom?.theme || top?.over || top?.theme || 'night', edge, dome];
  }
  /** Fly to a position. Further away takes a little longer. */
  to(y) { if (this.lenis) this.lenis.scrollTo(y, { force: true, duration: clamp(1 + Math.abs(y - this.y) / 15000, 1, 2.8), easing: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2) }); else scrollTo(0, y); }
  jump(y) { if (this.lenis) this.lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); }
}
