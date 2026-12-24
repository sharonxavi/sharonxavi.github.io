import { $, $$, clamp, lerp, range, pulse, damp, outExpo, outCubic, back, linear, RED, INDIGO, INK } from './util.js';
import { plate, petal, bloom, put, fade } from './engrave.js';

const EASE = 'cubic-bezier(0.7, 0, 0.18, 1)', split = (n) => { n.innerHTML = n.textContent.split(' ').map((w) => `<span class="lw"><span>${w.replace(/&/g, '&amp;')}</span></span>`).join(' '); return $$('.lw > span', n); };

/** One case study. A stem grows beside the text, puts out a leaf at every heading, and carries the project's flower at its tip. */
class Case {
  constructor(d, api) {
    this.d = d; this.api = api; this.id = d.id.slice(5); this.page = $('.case__page', d); this.red = $('.case__red', d); this.ink = $('.case__ink', d); this.art = $('article', d); this.shut = d.dataset.shut === '1'; this.vel = 0; this.covered = false; if (api.still) return;
    this.S = plate($('.case__stem', d)); this.title = $$('.case__title .ln > span', d); this.top = [$('.case__of', d), $('.case__lead', d)];
    this.parts = $$('.case__part', d).map((n) => { const f = $('.case__petals', n), z = $('.case__pieces', n); return { n, h: $('h3', n), w: split($('h3', n)), text: $('.case__text', n), say: $$('.case__say .w', n), bars: f && { f, P: plate(f), r: $$('div', f).map((r) => ({ r, v: +r.dataset.n, t: $('dt', r), d: $('dd', r) })) }, halves: z && { z, s: $$('.mono span', z), l: $$('.l', z) } }; });
  }
  measure() {
    if (this.api.still) return; const box = this.art.getBoundingClientRect().top, at = (n) => n.getBoundingClientRect().top - box; this.H = this.page.clientHeight; this.sm = innerWidth < 860; this.S.resize();
    for (const p of this.parts) { p.top = at(p.n); p.leaf = p.top + p.h.offsetHeight * 0.5; if (p.say.length) p.sayTop = at(p.say[0].closest('p')); if (p.bars) { p.bars.P.resize(); p.bars.top = at(p.bars.f); for (const r of p.bars.r) { r.y = r.r.offsetTop + r.r.offsetHeight / 2; r.hw = r.r.offsetHeight * 0.3; } p.bars.room = Math.max(...p.bars.r.map((r) => r.d.offsetWidth)) + (this.sm ? 22 : 44); } if (p.halves) p.halves.top = at(p.halves.z); }
  }
  open(from) {
    const [x, y] = from(); this.from = from; this.d.showModal(); this.page.scrollTop = 0; this.y = 0; this.age = 0; if (this.api.still) return;
    this.measure(); this.update(0, 0);
    const ring = this.ring(x, y); this.anim = [this.red.animate({ clipPath: ring }, { duration: 760, easing: EASE, fill: 'both' }), this.ink.animate({ clipPath: ring }, { duration: 760, delay: 170, easing: EASE, fill: 'both' })];
    this.anim[1].finished.then(() => { if (!this.closing) this.covered = true; }, () => {});
  }
  ring(x, y) { const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 8, o = (k) => `circle(${k.toFixed(0)}px at ${x.toFixed(0)}px ${y.toFixed(0)}px)`; return [o(0), o(r)]; }
  close(done) {
    if (this.closing) return; const end = () => { this.anim?.forEach((a) => a.cancel()); this.closing = false; this.d.close(); done(); }; this.covered = false; if (this.api.still) return end(); this.closing = true;
    if (this.anim[1].playState !== 'finished') { this.anim.forEach((a) => a.reverse()); return this.anim[0].finished.then(end, end); } // closed while it was still opening
    const ring = this.ring(...this.from()).reverse(); this.anim.push(this.ink.animate({ clipPath: ring }, { duration: 520, easing: EASE, fill: 'both' })); const last = this.red.animate({ clipPath: ring }, { duration: 520, delay: 130, easing: EASE, fill: 'both' }); this.anim.push(last); last.finished.then(end, end);
  }
  update(dt, t) {
    const y = this.page.scrollTop, H = this.H, sm = this.sm; this.age += dt; this.vel = damp(this.vel, clamp(((y - this.y) / Math.max(dt, 8)) * 16, -120, 120), 0.18, dt); this.y = y;
    this.title.forEach((n, i) => put(n, `translate3d(${(-y * 0.035 * (i ? -1 : 1)).toFixed(1)}px,${((1 - outExpo(clamp((this.age - 420 - i * 90) / 1000))) * 112).toFixed(1)}%,0)`));
    this.top.forEach((n, i) => { const e = range(this.age, 560 + i * 130, 1100 + i * 130); fade(n, e); put(n, `translate3d(0,${((1 - e) * 34 - y * 0.05 * i).toFixed(1)}px,0)`); });
    const late = range(this.age, 700, 1200); let tremble = 0;
    for (const p of this.parts) {
      const k = (y + H - p.top) / H; if (k < -0.2 || k > 2.4) continue;
      p.w.forEach((w, i) => put(w, `translate3d(0,${((1 - outExpo(clamp((k * late - 0.07 - i * 0.022) / 0.24))) * 106).toFixed(1)}%,0)`)); const e = range(k * late, 0.12, 0.34); fade(p.text, e); put(p.text, `translate3d(${((1 - e) * (sm ? 20 : 60)).toFixed(1)}px,${((1 - clamp(k)) * 16).toFixed(1)}px,0)`);
      if (p.say.length) { const q = (y + H - p.sayTop) / H, c = range(q, 0.1, 0.62, linear) * (p.say.length + 5); p.say.forEach((w, i) => { const o = clamp((c - i) / 5), m = w.tagName === 'MARK'; fade(w, 0.16 + 0.84 * o); put(w, `translate3d(0,${((1 - o) * 0.12 - (m ? Math.sin(Math.PI * clamp((c - i) / 9)) * 0.22 : 0)).toFixed(3)}em,0)`); }); tremble = pulse(q, 0.55, 0.74, 0.92, 1.12); }
      if (p.bars) { const q = (y + H - p.bars.top) / H, { P, r } = p.bars, c = P.x; if (q > -0.1 && q < 2) { P.clear(); r.forEach((b, i) => { const g = back(clamp((q - 0.06 - i * 0.09) / 0.42)), full = P.w - p.bars.room, len = (b.v / 100) * full * g, last = i === r.length - 1; petal(c, -9, b.y, Math.max(0, len + 9 + Math.sin(t * 1.1 + i) * 2), b.hw * clamp(g * 1.4), Math.PI / 2 + Math.sin(t * 0.8 + i) * 0.004, last ? RED : INDIGO, sm ? 9 : 15, last ? null : '#8b8dff'); fade(b.t, clamp(g * 1.5)); fade(b.d, range(g, 0.5, 1)); put(b.d, `translate3d(${Math.max(0, len + (sm ? 8 : 18)).toFixed(1)}px,-50%,0)`); }); } }
      if (p.halves) { const q = (y + H - p.halves.top) / H, j = range(q, 0.16, 0.56, outCubic); p.halves.s.forEach((s, i) => { put(s, `translate3d(${((1 - j) * (i ? 1 : -1) * (sm ? 40 : 150)).toFixed(1)}px,${((1 - j) * (i ? 26 : -26)).toFixed(1)}px,0) rotate(${((1 - j) * (i ? 5 : -5)).toFixed(2)}deg)`); fade(s, range(q, 0.04, 0.2)); }); p.halves.l.forEach((l, i) => put(l, `translate3d(0,${((1 - outExpo(clamp((q - 0.5 - i * 0.022) / 0.2))) * 108).toFixed(1)}%,0)`)); }
    }
    this.stem(y, t, tremble);
  }
  stem(y, t, tremble) {
    const { S, H, sm } = this, c = S.x, W = S.w, p = clamp(y / Math.max(1, this.page.scrollHeight - H)), g = outCubic(clamp((this.age - 400) / 1500)); S.clear(); if (g <= 0) return;
    const cx = sm ? W - 18 : W * 0.57, A = sm ? 4 : W * 0.075, X = (v) => cx + Math.sin(v * (sm ? 0.012 : 0.0054)) * A + Math.sin(v * 0.0023 + 1) * A * 0.5, tip = lerp(-80, y + H * lerp(sm ? 0.62 : 0.56, sm ? 0.78 : 0.66, p), g), w = (v) => lerp(sm ? 2.6 : 6, sm ? 1.2 : 2.6, clamp((v - y) / Math.max(1, tip - y)));
    const a = Math.max(-80, y - 40); c.fillStyle = RED; c.beginPath(); for (let v = a; v < tip; v += 9) c[v === a ? 'moveTo' : 'lineTo'](X(v) - w(v), v - y); c.lineTo(X(tip), tip - y); for (let v = tip; v > a; v -= 9) c.lineTo(X(v) + w(v), v - y); c.closePath(); c.fill();
    if (!sm) { c.strokeStyle = INK; c.lineWidth = 1; c.setLineDash([17, 8]); c.lineDashOffset = 0; c.beginPath(); for (let v = a - (a % 25); v < tip - 30; v += 9) c[v === a - (a % 25) ? 'moveTo' : 'lineTo'](X(v) - w(v) * 0.25, v - y); c.stroke(); c.setLineDash([]); }
    this.parts.forEach((q, i) => { const v = q.leaf, o = back(clamp((tip - v) / (H * 0.2))), s = sm || i % 2 ? -1 : 1; if (o < 0.02 || v < y - 170 || v > y + H + 40) return; const L = (sm ? 25 : Math.min(118, W * 0.21)) * o; petal(c, X(v), v - y, L, L * 0.2, s * (1.95 + Math.sin(t * 1.1 + i) * 0.05 - clamp(this.vel * 0.006, -0.3, 0.3) * s), RED, sm ? 4 : 9, null, INK); });
    const slope = Math.atan2(X(tip) - X(tip - 24), 24), open = this.shut ? 0.02 + 0.3 * tremble * (0.82 + 0.18 * Math.sin(t * 9)) : lerp(0.06, 1, range(p, 0.05, 0.92, linear));
    bloom(c, X(tip), tip - y, (sm ? 58 : Math.min(H * 0.27, W * 0.45)) * clamp(g * 1.3 - 0.3), Math.PI - slope * 0.7 + clamp(this.vel * 0.005, -0.35, 0.35) + Math.sin(t * 0.9) * 0.035 + tremble * Math.sin(t * 34) * 0.018, open, t);
  }
}

/** Opens and closes the case studies. The address bar, Back, Esc and Close all work, and the page behind rests while one covers it. */
export class Cases {
  constructor(api) {
    this.api = api; this.now = null; this.pushed = false; this.all = Object.fromEntries($$('.case').map((d) => [d.id, new Case(d, api)]));
    document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#case-"]'); if (!a || !this.all[a.hash.slice(1)] || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); history.pushState(null, '', a.hash); this.pushed = true; this.open(a.hash.slice(1), a); });
    addEventListener('popstate', () => { const c = this.all[location.hash.slice(1)]; if (c) { this.pushed = true; if (this.now !== c) this.open('case-' + c.id); } else { this.pushed = false; this.shut(); } });
    for (const c of Object.values(this.all)) { c.d.addEventListener('cancel', (e) => { e.preventDefault(); this.leave(); }); for (const b of $$('.case__close, [data-close]', c.d)) b.addEventListener('click', () => this.leave()); }
    addEventListener('resize', () => this.now?.measure());
  }
  open(id, link) {
    const c = this.all[id], s = this.api.scroll.scenes.find((x) => x.el.id === c.id); if (this.now) { this.now.d.close(); this.now = null; }
    this.now = c; this.api.scroll.lenis?.stop(); // it floods out from the project's own mark if that is on screen, otherwise from the link
    c.open(() => { const m = s?.on && s.door?.(); if (m && m[0] > 0 && m[0] < innerWidth && m[1] > 0 && m[1] < innerHeight) return m; const r = link?.getBoundingClientRect(); return r?.width && r.top < innerHeight && r.bottom > 0 ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2]; });
  }
  leave() { if (this.pushed) history.back(); else { history.replaceState(null, '', '#' + this.now.id); this.shut(); } }
  shut() { const c = this.now, back = () => location.hash.slice(1); c?.close(() => { if (this.now !== c) return; this.now = null; this.api.scroll.lenis?.start(); if (this.all[back()]) this.open(back()); }); } // Forward, pressed while it was still closing, opens it again
  /** Draws the open case. True while it covers the page, so the page can rest. */
  update(now, dt) { if (!this.now) return false; this.now.update(dt, now / 1000); return this.now.covered; }
}
