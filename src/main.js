import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/martian-mono/wdth.css';
import './styles/base.css';
import './styles/scenes.css';
import { $, $$, reduced, clamp } from './lib/util.js';
import { textures } from './lib/type.js';
import { Scroller } from './lib/scroll.js';
import { Vine } from './lib/vine.js';
import { Stage } from './flower/stage.js';
import { Drift } from './flower/drift.js';
import { Cases } from './lib/case.js';
import { site } from './content.js';

const scenes = import.meta.glob('./scenes/*.js', { eager: true, import: 'default' }), lazy = import.meta.glob('./mods/*.js'), mods = {};
const DRIFT = { cover: 0.24, statement: 1, about: 0.3, ask: 0.16, experience: 0.12, work: 0.4, invoice: 0.24, detective: 0.2, corep: 0.22, chatbot: 0.5, xray: 0.12, buds: 0.45, seeds: 0.6, skills: 0.5, education: 0.3, name: 0.75, contact: 0.5 };
// Where a link into a section lands: the point of its scroll where there is something to read.
const LAND = { about: 0.3, ask: 0.17, experience: 0.08, invoice: 0.02, detective: 0.02, corep: 0.01, chatbot: 0.14, xray: 0.12, buds: 0, seeds: 0.45, skills: 0.03, education: 0.42, name: 0.5, contact: 0.55 };
// Where the small text sits in a section: left, right and top edge, as parts of the screen. Loose petals fade there.
const QUIET = { statement: [0, 1, 0.84], about: [0.5, 1], ask: [0, 0.56], work: [0.84, 1], invoice: [0.47, 1], detective: [0, 0.46], corep: [0, 0.3], chatbot: [0.55, 0.98], xray: [0, 0.42], skills: [0.72, 1], education: [0, 1, 0.38], name: [0, 0.36], contact: [0, 1, 0.5], buds: [0, 1, 0.66], seeds: [0, 1, 0.76], cover: [0, 0.5, 0.6] };
const PAPER = { night: '#08070B', onRed: '#F32E35', onIndigo: '#4E50DE' }, root = document.documentElement; const calm = () => reduced() || innerHeight < 540; let still = calm(); // too low for full-screen scenes: a phone on its side, or a page at 200%

async function start() {
  await Promise.race([Promise.all(['900 80px "Archivo Variable"', '500 16px "Archivo Variable"', '500 13px "Martian Mono Variable"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]);
  await Promise.all(Object.entries(lazy).map(async ([k, load]) => { if (k.includes('roots') && !$('[data-mod=roots]')) return; try { mods[k] = await load(); } catch (e) { console.warn('Skipped ' + k, e); } }));
  textures();
  let stage; try { stage = new Stage($('#gl')); } catch (e) { console.warn('No WebGL here, so this is the still version.', e); stage = null; still = true; }
  root.classList.toggle('still', still); const small = innerWidth < 860, scroll = new Scroller(still);
  const api = { stage, scroll, small, still, mods };
  for (const el of $$('.scene')) {
    const make = scenes[`./scenes/${el.id}.js`], own = make && (stage || make.plain) ? make(el, api) : null;
    const kids = $$('[data-mod]', el).filter((n) => !n.hidden && mods[`./mods/${n.dataset.mod}.js`]).map((n) => { try { return mods[`./mods/${n.dataset.mod}.js`].default(n, api); } catch (e) { console.warn('Skipped ' + n.dataset.mod, e); return null; } }).filter(Boolean);
    scroll.add(el, { ...own, kids }); const s = scroll.scenes.at(-1), up = s.update, re = s.resize;
    s.update = (i) => { up?.(i); for (const k of kids) k.update?.(i); }; s.resize = () => { re?.(); for (const k of kids) k.resize?.(); };
  }
  const cases = new Cases(api), vine = new Vine($('.vine')), drift = new Drift(small ? 16 : 30), links = $$('.nav nav a');
  // Reduced motion: every drawing is printed once, at the point where it says the most.
  const print = () => {
    const info = { p: 0.62, enter: 1, exit: 0, offset: 0, t: 1, dt: 16, vel: 0, w: innerWidth, h: innerHeight };
    if (stage) { $('#gl').style.position = 'absolute'; stage.begin(); scroll.scenes[0].update({ ...info, p: 0 }); stage.theme('night'); stage.render(1, 0); }
    for (const s of scroll.scenes) { for (const k of s.kids) k.update?.(info); s.still?.(info); }
  };
  const layout = () => { api.small = innerWidth < 860; scroll.measure(); stage?.resize(); for (const s of scroll.scenes) s.resize?.(); scroll.measure(); vine.build(scroll); if (still) print(); };
  // Draw the small pictures once, out of sight, and wait for the graphics card. Its first use of a brush is slow, and this way no scroll has to wait for it.
  const prime = () => {
    const c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d');
    for (const p of [0.04, 0.5, 0.9]) { for (const s of scroll.scenes) s.prime?.(p); for (const cv of $$('.bud__mini canvas')) c.drawImage(cv, 0, 0, 8, 8); }
    c.getImageData(0, 0, 1, 1); stage?.warm();
  };
  layout(); if (!still) prime(); let w0 = innerWidth, h0 = innerHeight, tm, spot = null;
  // The reader's place, noted only while the page still fits the window, so a resize or a turned phone can go back to it.
  const note = () => {
    if (innerWidth !== w0 || (api.small ? Math.abs(innerHeight - h0) > 139 : innerHeight !== h0)) return;
    const s = still ? scroll.scenes.findLast((x) => x.el.offsetTop <= scrollY + innerHeight * 0.4) : scroll.top; if (s) spot = still ? { s, p: spot?.s === s ? spot.p : null } : { s, p: s.info.p, enter: s.info.enter };
  };
  if (still) addEventListener('scroll', note, { passive: true });
  addEventListener('resize', () => {
    if (innerWidth === w0 && ((Math.abs(innerHeight - h0) < 140 && api.small) || document.activeElement?.tagName === 'INPUT')) return; // an address bar or a keyboard
    clearTimeout(tm); tm = setTimeout(() => {
      if (stage && calm() !== still) { try { sessionStorage.at = spot ? `${spot.s.el.id},${spot.p ?? ''}` : ''; } catch {} history.scrollRestoration = 'manual'; return location.reload(); }
      w0 = innerWidth; h0 = innerHeight; layout(); if (spot && !still) scroll.jump(spot.enter < 1 ? spot.s.top - (1 - spot.enter) * scroll.vh : spot.s.top + spot.s.span * spot.p);
    }, 120);
  });
  document.fonts.ready.then(layout); addEventListener('load', layout);

  // Links and keyboard focus go to the moment a thing is on show, which is rarely the raw top of its section.
  const inCase = () => cases.all[location.hash.slice(1)]; // the address of a case study opens it, with its project behind it
  const place = (n) => { const s = scroll.scenes.find((x) => x.el.contains(n)); return s ? s.top + s.span * clamp(s.seek?.(n) ?? LAND[s.el.id] ?? 0) : null; };
  if (!still) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href^="#"]'), n = a && document.getElementById(a.hash.slice(1)), y = n && place(n); if (y == null || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); history.pushState(null, '', a.hash); scroll.to(y); n.tabIndex = -1; n.focus({ preventScroll: true });
    });
    let tab = false; addEventListener('keydown', (e) => (tab = e.key === 'Tab'), true); addEventListener('pointerdown', () => (tab = false), true);
    addEventListener('focusin', (e) => { if (!tab || e.target.closest('.nav, .vine, .skip')) return; const y = place(e.target); if (y != null) requestAnimationFrame(() => scroll.jump(y)); });
    const from = location.hash.length > 1 && !inCase() && performance.getEntriesByType('navigation')[0]?.type === 'navigate' && document.getElementById(location.hash.slice(1)); if (from) document.fonts.ready.then(() => requestAnimationFrame(() => scroll.jump(place(from))));
  }

  let at; try { at = sessionStorage.at; sessionStorage.removeItem('at'); } catch {}
  if (at) document.fonts.ready.then(() => requestAnimationFrame(() => {
    const [id, p] = at.split(','), s = scroll.scenes.find((x) => x.el.id === id); if (s && still) { s.el.scrollIntoView(); spot = { s, p: p ? +p : null }; } else if (s) scroll.jump(p ? s.top + s.span * p : place(s.el)); history.scrollRestoration = 'auto';
  }));

  const clock = $('[data-clock]'), tick = () => (clock.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: site.timeZone }).format(new Date())); tick(); setInterval(tick, 5000);

  const bar = $('.nav'), tint = $('meta[name=theme-color]'); let last = performance.now(), under, away = false;
  const frame = (now, manual) => {
    const dt = Math.max(1, now - last); last = now; if (cases.update(now, dt)) return requestAnimationFrame(frame); // a case study covers the page
    if (stage) { if (!manual) stage.tune(dt); stage.begin(); stage.glow = 1; stage.u.uFill.value = 1; stage.u.uFlood.value = 0; }
    scroll.frame(now, dt); note(); const id = scroll.top?.el.id, t = now / 1000;
    if (stage) { drift.draw(stage, scroll, t, DRIFT[id] ?? 0.3, dt, small ? QUIET[id] && [0, 1, QUIET[id][2]] : QUIET[id], small ? 0.4 : 0.24); stage.theme(...scroll.print); stage.render(t, scroll.wind); }
    vine.update(scroll, t);
    const [a, b, edge, dome] = scroll.print, now_ = edge + dome * 0.3 < 34 ? b : a; if (now_ !== under) { root.dataset.under = under = now_; tint.content = PAPER[now_]; }
    // on a phone the menu steps aside while reading down, and comes back on the way up
    const hide = api.small && scroll.y > 140 && (scroll.vel > 2 || (away && scroll.vel > -2)); if (hide !== away) bar.classList.toggle('away', (away = hide));
    const key = { work: '#work', invoice: '#work', detective: '#work', corep: '#work', chatbot: '#work', xray: '#work', buds: '#work', seeds: '#work', experience: '#experience', skills: '#skills', education: '#skills', name: '#contact', contact: '#contact' }[scroll.scenes.findLast((x) => x.top <= scroll.y + scroll.vh / 2)?.el.id]; // the section that fills most of the screen
    for (const l of links) l.getAttribute('href') === key ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
    if (!still) requestAnimationFrame(frame);
  };
  if (!still) requestAnimationFrame(frame);
  // For checks: jump to a scroll position and settle.
  if (import.meta.env.DEV || location.search === '?check') { window.__goto = (y) => scroll.jump(y); window.__page = { scroll, stage, api }; }
  root.classList.add('ready');
  if (inCase()) document.fonts.ready.then(() => requestAnimationFrame(() => { const c = inCase(), s = scroll.scenes.find((x) => x.el.id === c.id); if (s) scroll.jump(s.top + s.span * (s.seek?.($(`[href="#case-${c.id}"]:not([tabindex])`, s.el)) ?? LAND[c.id] ?? 0)); requestAnimationFrame(() => cases.open('case-' + c.id)); }));
}
start().catch((e) => { console.error(e); root.classList.add('still', 'ready'); });
