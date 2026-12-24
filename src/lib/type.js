import { rng, INK } from './util.js';
const CAP = 0.686; // Archivo cap height, in ems

/** Set size and width axis so the element's text spans exactly `width`, with capitals no taller than `maxCap`. */
export function fit(el, width, maxCap = Infinity, min = 62) {
  const m = (w) => { el.style.setProperty('--w', w); return el.getBoundingClientRect().width / (el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth || 1 : 1); };
  el.style.fontSize = '100px'; el.style.width = 'max-content'; const narrow = m(min);
  let size = (100 * width) / narrow, w = min;
  if (size * CAP > maxCap) {
    size = maxCap / CAP; const need = (width / size) * 100; let a = min, b = 125;
    for (let i = 0; i < 9; i++) { const c = (a + b) / 2; m(c) < need ? (a = c) : (b = c); } w = (a + b) / 2;
    if (w > 124) size = Math.min((100 * width) / m(125), (maxCap / CAP) * 1.25);
  }
  el.style.setProperty('--w', w.toFixed(2)); el.style.fontSize = size.toFixed(2) + 'px';
  return { size, w, cap: size * CAP };
}

/** Worn ink for the red type, and film grain for the page. The wear is page black laid over plain letters. Clipping a picture to letters this big, or masking them, stalls Chrome. */
export function textures() {
  const url = (c) => `url(${c.toDataURL('image/png')})`, R = rng(5), cv = (n) => Object.assign(document.createElement('canvas'), { width: n, height: n });
  const cpu = { willReadFrequently: true }; // read back at once, so the graphics card would only slow this down
  const a = cv(512), x = a.getContext('2d', cpu); 
  for (let i = 0; i < 5200; i++) { const s = R() ** 6 * 3.4 + 0.5; x.fillStyle = `rgba(8,7,11,${0.1 + R() * 0.4})`; x.fillRect(R() * 512, R() * 512, s, s * (0.6 + R())); }
  const specks = url(a); // then uneven inking, wrapped on all sides so the tile has no seam
  for (let i = 0; i < 46; i++) { const px = R() * 512, py = R() * 512, r = 30 + R() * 110; for (const dx of [0, 512, -512]) for (const dy of [0, 512, -512]) { const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, r); g.addColorStop(0, 'rgba(8,7,11,.1)'); g.addColorStop(1, 'rgba(8,7,11,0)'); x.fillStyle = g; x.fillRect(px + dx - r, py + dy - r, r * 2, r * 2); } }
  const b = cv(220), y = b.getContext('2d', cpu), d = y.createImageData(220, 220); for (let i = 0; i < d.data.length; i += 4) { const v = R() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = R() < 0.5 ? 0 : 150; } y.putImageData(d, 0, 0);
  const st = document.documentElement.style; st.setProperty('--specks', specks); st.setProperty('--wear', url(a)); st.setProperty('--noise', url(b));
}
export { CAP, INK };
