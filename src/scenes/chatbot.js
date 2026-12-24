import * as THREE from 'three';
import { $, $$, clamp, lerp, range, outExpo, linear, back } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { put, fade, write } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';
import reply from '../data/phi3-reply.json';

export default function chatbot(el, api) {
  const S = api.stage, title = $('.chat__title', el), L = $$('.l', title), box = $('.chat__reply', el), side = $('.chat__side', el), roll = $('.roll__in', el), tps = $('.chat__tps', el), M = new THREE.Matrix4(), top = Math.round(reply.tokensPerSecond);
  // the reply, one span per token exactly as the model sent it; a word never breaks across tokens
  box.before(Object.assign(document.createElement('p'), { className: 'sr', textContent: box.textContent })); box.textContent = ''; box.setAttribute('aria-hidden', 'true');
  let word; const toks = []; for (const t of reply.tokens) {
    if (/^\s*$/.test(t)) { if (t === '\n' && box.lastElementChild?.tagName !== 'BR') { box.append(document.createElement('br')); word = null; } continue; }
    if (/^\s/.test(t) && word) { box.append(' '); word = null; } if (!word) { word = document.createElement('span'); word.className = 'word'; word.setAttribute('aria-hidden', 'true'); box.append(word); }
    const n = document.createElement('span'); n.className = 'tok'; n.textContent = t.trim(); word.append(n); toks.push(n);
  }
  const caret = Object.assign(document.createElement('i'), { className: 'caret' }); box.append(caret); const N = toks.length, wd = L.map(() => 0);
  const me = {
    door: () => { const r = caret.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
    resize() {
      L.forEach((l) => l.style.removeProperty('--w')); const m = title.offsetLeft; me.f = fit(title, api.scroll.w - m * 2 - (api.small ? 12 : 34), innerHeight * (api.small ? 0.11 : 0.25), 74); title.style.width = '';
      const o = box.getBoundingClientRect(); toks.forEach((n) => (n.style.transform = 'none')); me.pos = toks.map((n) => { const r = n.getBoundingClientRect(); return [r.right - o.left, r.top - o.top]; }); toks.forEach((n) => (n._t = null)); me.em = parseFloat(getComputedStyle(box).fontSize);
    },
    update(s) {
      const p = s.p, sm = api.small, wave = lerp(-1.5, L.length + 0.5, p), g = L.map((_, i) => Math.exp(-(((i - wave) / 1.7) ** 2))), mean = g.reduce((a, b) => a + b, 0) / L.length;
      L.forEach((l, i) => { const e = outExpo(clamp(s.enter * 1.9 - 0.7 - i * 0.035 + p * 6)); wd[i] = clamp(74 + (g[i] - mean) * 46, 62, 125); l.style.setProperty('--w', wd[i].toFixed(1)); put(l, `translate3d(0,${((1 - e) * (i % 2 ? -150 : 150) - g[i] * 5).toFixed(1)}%,0)`); });

      const c = range(p, 0.05, 0.9, linear) * N; let last = -1;
      toks.forEach((n, i) => { const e = clamp((c - i) / 1.6); if (e > 0) last = i; fade(n, clamp(e * 3)); const k = 1 - outExpo(e); put(n, k < 0.004 ? 'none' : `translate3d(${(k * 0.5).toFixed(3)}em,${(k * -0.7).toFixed(3)}em,0) scale(${(1 + k * 1.1).toFixed(3)}) rotate(${(k * (i % 2 ? 7 : -7)).toFixed(1)}deg)`); });
      const [cx, cy] = last < 0 ? [0, me.pos[0][1]] : me.pos[last]; me.cx = lerp(me.cx ?? cx, cx, 0.4); me.cy = lerp(me.cy ?? cy, cy, 0.5); put(caret, `translate3d(${(me.cx + me.em * 0.08).toFixed(1)}px,${(me.cy + me.em * 0.11).toFixed(1)}px,0) scaleY(${(1 + Math.min(0.3, Math.abs(s.vel) / 90)).toFixed(2)})`); fade(caret, last >= N - 1 || Math.abs(s.vel) < 0.4 ? ((s.t * 1.7) % 1 < 0.55 ? 1 : 0.12) : 1);
      const r = range(p, 0.02, 0.44, (t) => t) * 3, ri = Math.floor(r), rf = r - ri; put(roll, `translate3d(0,${(-Math.min(3, ri + back(clamp((rf - 0.45) / 0.55)))).toFixed(3)}em,0)`); write(tps.firstChild, String(Math.round(top * range(s.enter + p * 3, 0.5, 1.3))));
      fade(side, range(s.enter, 0.75, 1)); put(side, `translate3d(${((1 - range(s.enter, 0.7, 1)) * 60).toFixed(1)}px,${lerp(26, -26, p).toFixed(1)}px,0)`); put(box, `translate3d(0,${lerp(14, -14, p).toFixed(1)}px,0)`);
      if (s.off || s.exit > 0.98) return; const [x, y] = S.at(sm ? 0.86 : 0.83 - p * 0.05, (sm ? 0.12 : 0.2) + s.offset / s.h); // an ink flower opens with the reply
      aim([x, y, -0.3], [-0.3 + p * 0.4, 0.25 + Math.sin(s.t * 0.5) * 0.04, 1], p * 5, 1, M); flower(S.hi, S.dots, M, { L: (sm ? 0.3 : 0.62) * range(s.enter, 0.3, 1), open: 0.08 + 0.92 * range(p, 0.02, 0.9, linear), seed: 6, eye: 0.3, heat: 0.4 });
    },
  };
  return me;
}
