import { $, clamp, back } from './util.js';
const NAMES = { cover: 'Cover', about: 'About', ask: 'Ask this page', experience: 'Experience', work: 'The work', invoice: 'Invoice agent', detective: 'Data detective', corep: 'COREP assistant', chatbot: 'Local AI chatbot', xray: 'Chest X-ray', buds: 'More projects', seeds: 'AI agents', skills: 'Skills', education: 'Education', contact: 'Contact' };

/** The scroll bar is a stem. It grows down the right edge and puts out a leaf at every section. */
export class Vine {
  constructor(el) { this.el = el; el.innerHTML = '<svg aria-hidden="true"><path class="bg" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".3"/><path class="fg" fill="none" stroke="currentColor" stroke-width="3" pathLength="1" stroke-dasharray="1 1"/><g class="lv"></g><circle r="5" fill="currentColor"/></svg>'; }
  build(scroll) {
    const h = innerHeight, w = this.el.clientWidth, cx = w - Math.min(20, w * 0.45), x = (y) => cx + Math.sin(y * 0.021) * Math.min(6, w * 0.14); this.x = x; this.h = h;
    let d = `M${x(0)},0`; for (let y = 8; y <= h; y += 8) d += `L${x(y).toFixed(1)},${y}`; $('.bg', this.el).setAttribute('d', d); $('.fg', this.el).setAttribute('d', d);
    this.el.querySelectorAll('a').forEach((a) => a.remove()); const g = $('.lv', this.el); g.innerHTML = '';
    this.leaves = scroll.scenes.filter((s) => NAMES[s.el.id]).map((s, i) => {
      const at = clamp(s.top / scroll.max), y = 14 + at * (h - 28), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M0 0C4-9 13-12 22-10 19-2 11 3 0 0Z'); p.setAttribute('fill', 'currentColor'); g.append(p);
      const a = document.createElement('a'); a.href = '#' + s.el.id; a.setAttribute('aria-label', NAMES[s.el.id]); a.style.top = y + 'px'; a.innerHTML = `<span><i>${NAMES[s.el.id]}</i></span>`; this.el.append(a); return { at, y, p, side: i % 2 ? 1 : -1 };
    });
  }
  update(scroll, t) {
    const k = clamp(scroll.y / scroll.max), y = k * this.h; $('.fg', this.el).style.strokeDashoffset = 1 - k; const c = this.el.querySelector('circle'); c.setAttribute('cx', this.x(y)); c.setAttribute('cy', y);
    for (const l of this.leaves) { const o = back(clamp((k - l.at) / 0.012 + 0.35)); l.p.setAttribute('transform', `translate(${this.x(l.y).toFixed(1)},${l.y.toFixed(1)}) scale(${-0.42 * Math.max(0.28, o)},${0.42 * Math.max(0.28, o) * l.side}) rotate(${(Math.sin(t * 1.3 + l.y) * 5 + scroll.vel * 0.5 * l.side).toFixed(1)})`); }
  }
}
