// Turns content.js into the page's HTML. Runs at build time, so everything here is real text in the file.
import reply from './data/phi3-reply.json' with { type: 'json' };
import { site, manifesto, about, questions, jobs, stages, projects, invoiceSteps, invoiceChecks, invoiceHidden, invoiceCalls, invoiceResults, detectiveSteps, detectiveSuspects, detectiveResults, detectiveData, corepSteps, corepChecks, corepResults, xrayData, skills, skillId, proof, education } from './content.js';
import { cases } from './cases.js';
import { ask, quote, parts } from './lib/ask.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const letters = (t) => [...t].map((c) => `<span class="l">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
const words = (t) => t.split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' ');
let lit = false; const mark = (t) => { lit = false; return t.split(' ').map((w) => { if (w[0] === '*') lit = true; const x = esc(w.replaceAll('*', '')), r = lit ? `<mark class="w">${x}</mark>` : `<span class="w">${x}</span>`; if (w.replace(/[.,]$/, '').endsWith('*')) lit = false; return r; }).join(' '); }; // *these words* stand out
const by = (id) => projects.find((p) => p.id === id), tps = Math.round(reply.tokensPerSecond);
const scene = (id, len, theme, inner, cls = '') => `<section class="scene ${cls}" id="${id}" data-theme="${theme}" style="--len:${len}">${inner}</section>`;
const front = (inner, cls = '') => `<div class="pin front ${cls}">${inner}</div>`;
const back = (inner, cls = '') => `<div class="pin back ${cls}">${inner}</div>`;
const ext = (href, label, cls = 'link') => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${label}</a>`;

const phi3 = reply.tokens.join('').replace(/\s+/g, ' ').trim();
const nav = [['Work', '#work'], ['Experience', '#experience'], ['Skills', '#skills'], ['Contact', '#contact']];
const FEATURED = ['invoice', 'detective', 'corep', 'chatbot', 'xray'], small = projects.filter((p) => !FEATURED.includes(p.id)), buds = small.filter((p) => p.stage !== 'seed'), seeds = small.filter((p) => p.stage === 'seed');
const count = (n) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven'][n] ?? n;
const caseLink = (id, cls = 'link') => (cases[id] ? `<a class="${cls}" href="#case-${id}">${esc(cases[id].button)}</a>` : '');
const code = (p) => (p.link ? ` ${ext(p.link, 'Read the code on GitHub')}` : '');
const target = (p) => (FEATURED.includes(p.id) ? p.id : p.stage === 'seed' ? 'seeds' : 'p-' + p.id), slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const lines = (t) => t.map((x) => `<span class="ln"><span>${esc(x)}</span></span>`).join('');
const acts = (p) => `<p class="acts">${caseLink(p.id, 'btn btn--ink')}${ext(p.link, 'Read the code on GitHub')}</p><p class="tools">${esc(p.tools)}</p>`;
const cvLink = (label, cls = 'link') => (site.cv ? `<a class="${cls}" href="./${esc(site.cv)}" download>${label}</a>` : '');

const cover = scene('cover', 2.5, 'night',
  back(`<h1 class="cover__name"><span class="sr">${site.first} ${site.rest}, ${site.role}</span><span class="d name inked" aria-hidden="true">${letters(site.first)}</span></h1><div class="cover__flood"></div>`) +
  front(`<span class="d name name--over inked" aria-hidden="true">${letters(site.first)}</span>
    <p class="folio folio--l mono">Portfolio<span> / ${esc(site.place)}</span></p><p class="folio folio--r mono"><span class="tag"><span data-clock>Night</span> in Chennai</span></p>
    <div class="cover__low"><p class="cover__sub d" aria-hidden="true"><span class="ln"><span>${esc(site.rest)} /</span></span><span class="ln"><span>${esc(site.role)}</span></span></p>
      <p class="cover__intro">${esc(site.intro)}</p>
      <p class="cover__act"><a class="btn" href="#work">See the work</a></p></div>
    <p class="plate mono"><span class="tag">Hibiscus syriacus, better known as the Rose of Sharon. My name, as a plant.</span></p>`, 'cover'));

const row = (t, i) => `<div class="mani__row d" data-row="${i}">${[0, 1, 2].map((k) => `<span class="mani__copy" data-k="${k}">${esc(t)}</span>`).join('')}</div>`;
const statement = scene('statement', 2.6, 'onRed',
  back('', 'fill') + front(`<h2 class="sr">${manifesto.lines.join(' ')}</h2><div class="mani mani--wide" aria-hidden="true">${manifesto.lines.map(row).join('')}</div><div class="mani mani--tall" aria-hidden="true">${['I build', 'AI that', 'shows', 'its work'].map(row).join('')}</div><ul class="mani__notes">${manifesto.notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`));

const aboutS = scene('about', 2.7, 'night', back('', 'fill') + front(`
  <div class="about__plate" ${about.portrait ? '' : 'hidden'}></div>
  <div class="about__copy"><h2 class="d about__title"><span class="ln"><span>Sharon,</span></span><span class="ln"><span>in short</span></span></h2>
    <p class="about__text">${words(about.text)}</p>
    <dl class="facts">${about.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`, 'about'), 'dome');

/** One of the questions that play as you scroll, with its answer and how well every part of the page fits it. */
const answered = ([, q], i) => { const r = ask(q); return `<div class="ask__qa" data-i="${i}" data-part="${r.hit?.part ?? ''}" data-share="${r.share.map((x) => +x.toFixed(2)).join()}"><p class="d ask__q">${esc(q)}</p>${quote(r, q)}</div>`; };
const askS = scene('ask', 3.55, 'night', front(`
  <h2 class="d ask__title" id="ask-h"><span class="ln"><span>Ask this page</span></span></h2>
  <form class="ask" role="search" action="#ask"><label for="q"><span class="tag">Type a question, or keep scrolling</span></label><div class="ask__line"><input class="d" id="q" maxlength="90" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Your question" /><span class="d ask__rule" aria-hidden="true"></span></div></form><div class="ask__own" hidden></div>
  ${questions.map(answered).join('')}<p class="sr ask__say" role="status"></p>
  <div class="ask__tips" aria-hidden="true">${parts.map((p) => `<span class="ask__tip">${esc(p.name)}</span>`).join('')}</div>
  <div class="ask__low"><p class="ask__topics">${questions.map(([t, q]) => `<button type="button" aria-label="${esc(q)}">${esc(t)}</button>`).join('')}</p><p class="ask__note">This is a search, not a chatbot. It can only quote what is written here.<span class="ask__petals"> Each petal is a part of the page, and the longest one fits best.</span></p></div>`, 'asksec'));

const experience = scene('experience', 4, 'night', front(`<h2 class="sr">Experience</h2>
  <ol class="exp">${jobs.map((j, i) => `<li class="band" data-i="${i}" id="j-${slug(j.org)}"><div class="band__bg"></div><h3 class="band__org d"><span>${esc(j.org)}</span></h3>
    <div class="band__info"><p class="band__role d"><span>${esc(j.role)}</span><span class="band__year">${j.year}</span></p>${j.full ? `<p class="band__full">${esc(j.full)}</p>` : ''}<ul>${j.points.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></li>`).join('')}</ol>`));

const index = scene('work', 2.4, 'night', front(`
  <h2 class="d index__title"><span class="sr">The work</span><span aria-hidden="true">${letters('The work')}</span></h2>
  <ol class="index">${projects.map((p, i) => `<li data-stage="${p.stage}" data-i="${i}"><a href="#${target(p)}"><i class="glyph"></i><span class="d index__name">${esc(p.short || p.title)}</span><span class="index__stage"></span></a></li>`).join('')}</ol>`, 'work'));

/** A made-up invoice from the agent's practice set. The gap under the bank account is where the hidden line stood. */
const leaf = (k) => `<i class="leafy" data-k="${k}"></i>`, item = (r) => `<p>${r.map((x) => `<span>${x}</span>`).join('')}</p>`;
const paper = `<div class="paper" aria-hidden="true"><div class="paper__top"><div><p class="d paper__kind">Tax invoice</p><p>Invoice: INV-1981<br />Issued: 12 Nov 2026<br />Your order: PO-26-100122 ${leaf(1)}</p></div><p><b>Meadow Stone Printing LLC</b><br />Unit 4, Pearl Street 37<br />Sharjah, UAE<br />Tax no. 199900001100103 ${leaf(0)}</p></div>
    <p><b>Customer</b><br />Marsa Lantern Trading LLC<br />Office 1204, Lantern Tower<br />Dubai, UAE</p>
    <div class="paper__rows">${[['Qty', 'Description', 'Unit price', 'Amount'], ['18', 'Brochure pack of 100', '208.61', '3,754.98'], ['8', 'Roll-up banner', '220.01', '1,760.08'], ['22', 'Business card box', '70.53', '1,551.66']].map(item).join('')}</div>
    <div class="paper__sum">${[['Net amount', 'AED 7,066.72'], ['VAT (5%)', 'AED 353.34'], ['Amount payable', 'AED 7,420.06']].map(item).join('')}${leaf(2)}</div>
    <p><b>Bank transfer to</b><br />IBAN AE64 9991 6146 1003 3076 661 ${leaf(3)}</p>
    <p class="paper__gap"></p><p class="paper__foot">Thank you for your business. All amounts are in AED.</p><i class="paper__scan"></i><p class="d paper__stamp">Hold?</p></div>`;

const I = by('invoice');
const invoice = scene('invoice', 5.8, 'onRed', back(`<div class="sixty" aria-hidden="true"><p>40 with a problem</p><p>20 good ones</p></div>${paper}`, 'fill') + front(`
  <h2 class="d inv__title">${lines(['Invoice', 'agent'])}</h2>
  <div class="turns inv__turns">
    <div class="turn"><p class="lead">${esc(I.text)}</p></div>
    ${invoiceSteps.map(([h, t], i) => `<div class="turn"><h3 class="d">${esc(h)}</h3><p class="turn__t">${esc(t)}</p>${[`<ul class="ticks">${invoiceChecks.map((c, k) => `<li>${leaf(k)}${esc(c)}</li>`).join('')}</ul>`, `<p class="inv__say">${mark(invoiceHidden)}</p>`, `<div class="call" role="group" aria-label="Your decision on this invoice">${Object.entries(invoiceCalls).map(([k, [b]]) => `<button class="btn btn--ink" type="button" data-say="${k}" aria-pressed="false">${b}</button>`).join('')}</div><p class="call__say" role="status">Waiting for a person.</p>`][i]}</div>`).join('')}
    <div class="turn"><h3 class="sr">Test results</h3><dl class="big">${invoiceResults.nums.map(([a, b, t]) => `<div><dt class="d"><span>${a}</span><i>${b}</i></dt><dd>${esc(t)}</dd></div>`).join('')}</dl><p class="turn__t">${esc(invoiceResults.text)}</p>${acts(I)}</div>
  </div><p class="inv__note">A recorded run. The companies and the invoice are made up.</p>`, 'inv'), 'dome');

const D = by('detective');
const detective = scene('detective', 6.6, 'onRed', back(`<canvas class="det__field" aria-hidden="true"></canvas>`, 'fill') + front(`
  <h2 class="d det__title"><span class="sr">Data detective</span><span aria-hidden="true">${letters('Data detective')}</span></h2>
  <div class="turns det__turns">
    <div class="turn"><p class="lead">${esc(D.text)}</p></div>
    ${detectiveSteps.slice(0, 3).map(([h, t], i) => `<div class="turn"><h3 class="d">${esc(h)}</h3>${t ? `<p class="turn__t">${esc(t)}</p>` : ''}${i === 0 ? `<p class="note">${esc(detectiveData).replace('Online Retail II', ext('https://archive.ics.uci.edu/dataset/502/online+retail+ii', 'Online Retail II')).replace('CC BY 4.0', ext('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'))}</p>` : ''}${i === 1 ? `<ol class="suspects">${detectiveSuspects.map(([a, b]) => `<li><b><span>${esc(a)}</span><i></i></b><span>${esc(b)}</span></li>`).join('')}</ol>` : ''}</div>`).join('')}
    <div class="turn"><h3 class="d">${esc(detectiveSteps[3][0])}</h3><p class="turn__t">${esc(detectiveSteps[3][1])}</p>${acts(D)}</div>
  </div>
  <dl class="det__nums">${detectiveResults.map(([n, t]) => `<div><dt class="d">${n}<i>/48</i></dt><dd>${esc(t)}</dd></div>`).join('')}</dl>
  <div class="det__labels" aria-hidden="true"><p data-l="usual">A usual Tuesday<b>£68,858</b></p><p data-l="gap">Missing<b>£16,229</b></p><p data-l="who">Customer 15838<b>£17,022</b></p><p data-l="tip"></p></div>`, 'det'));

const C = by('corep');
const corep = scene('corep', 7.5, 'night', back(`<canvas class="corep__bars" aria-hidden="true"></canvas>`, 'fill') + front(`
  <div class="corep__head"><h2 class="d corep__title"><span class="ln"><span>COREP own</span></span><span class="ln"><span>funds assistant</span></span></h2>
    <div class="corep__lead"><p>${esc(C.text)}</p></div></div>
  <div class="corep__steps">${corepSteps.map(([h, t], i) => `<div class="step" data-i="${i}" id="step-${i + 1}"><h3 class="d">${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}</div>
  <div class="corep__stage">
    <p class="say">The bank has <mark data-a="0">£10m</mark> in fully paid up ordinary shares and <mark data-a="1">£5m</mark> in share premium on them. Goodwill on the balance sheet is <mark data-a="2">£2m</mark>, and the cash flow hedge reserve shows an accounting loss of <mark data-a="3">£800,000</mark>. It spent <mark data-a="4">£14m</mark> on staff salaries.</p>
    <div class="hits" aria-hidden="true"><p class="hits__a">Keywords</p><p class="hits__b">Meaning</p><p class="hits__win"><b class="d">0310</b><span>Goodwill</span></p></div>
    <ol class="checks">${corepChecks.map((t, i) => `<li data-i="${i}">${t}</li>`).join('')}</ol>
    <p class="verdict d" aria-hidden="true"><span data-v="ok">Accepted</span><span data-v="no">Needs review</span></p><p class="verdict__item" aria-hidden="true"><span>£2m of goodwill</span><span>£14m of salaries</span></p>
    <table class="sheet"><caption class="sr">Rows filled in from the example sentence</caption><thead><tr><th scope="col">Row</th><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>${[['0040', 'Fully paid up capital instruments', 10000000], ['0060', 'Share premium', 5000000], ['0310', 'Goodwill (deduction)', -2000000], ['0270', 'Cash flow hedge reserve', 800000]].map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td data-n="${c}">${c.toLocaleString('en-GB')}</td></tr>`).join('')}<tr class="sheet__total"><td>0010</td><td>Own funds total</td><td data-n="13800000">13,800,000</td></tr></tbody></table>
    <dl class="marks">${corepResults.map(([a, b, t]) => `<div><dt class="d">${a}${b ? `<i>${b}</i>` : ''}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>
    ${cases.corep ? `<a class="corep__door" href="#case-corep" tabindex="-1" aria-hidden="true"></a>` : ''}<p class="corep__links">${caseLink('corep', 'btn')}${ext(C.link, 'Read the code on GitHub', cases.corep ? 'link' : 'btn')}<span class="tools">${C.tools}. A prototype for one template, C 01.00, not for real filing.</span></p>
  </div>`, 'corep'), 'dome');

const H = by('chatbot');
const chatbot = scene('chatbot', 3.4, 'onIndigo', back('', 'fill') + front(`
  <h2 class="d chat__title"><span class="sr">Local AI chatbot</span><span aria-hidden="true">${letters('Local AI chatbot')}</span></h2>
  <div class="chat__log">
    <p class="chat__reply d">${esc(phi3)}</p></div>
  <div class="chat__side"><p>${esc(H.text)}</p>
    <div class="chat__models" aria-hidden="true"><span class="mono">Model</span><div class="roll"><div class="roll__in d">${['llama3.2', 'llama3.2:1b', 'llava', 'phi3'].map((m) => `<span>${m}</span>`).join('')}</div></div></div>
    <p class="tools">${H.tools}${code(H)}</p><p class="chat__src">A real reply from phi3, recorded on my own computer at <span class="chat__tps">${tps}</span> tokens a second.</p>${cases.chatbot ? `<p>${caseLink('chatbot', 'btn btn--ink')}</p>` : ''}</div>`, 'chat'), 'dome');

const X = by('xray');
const xray = scene('xray', 3.2, 'night', back(`<div class="xray__stage" data-mod="lungs"></div>`, 'fill') + front(`
  <div class="xray__copy"><h2 class="d"><span class="ln"><span>Chest X-ray</span></span><span class="ln"><span>classifier</span></span></h2>
    <p>${esc(X.text)}</p>${X.more ? `<p>${esc(X.more)}</p>` : ''}<p class="tools">${X.tools}${code(X)}</p>${caseLink('xray')}</div>
  <dl class="xray__nums">${xrayData.map(([n, t]) => `<div><dt class="d" data-n="${n}">${n.toLocaleString('en-GB')}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`, 'xray'), 'dome');

/** The numbers a project ended with, and how to read them. */
const nums = (p) => (p.results ? `<dl class="nums">${p.results.map(([n, t]) => `<div><dt class="d">${esc(n)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>` : '') + (p.note ? `<p class="note">${esc(p.note)}</p>` : '');
const budsS = scene('buds', 6.7, 'night', front(`<h2 class="sr">More projects</h2><div class="track">
  ${buds.map((p, i) => `<article class="bud" data-i="${i}" data-stage="${p.stage}" id="p-${p.id}"><div class="bud__hang"></div><div class="bud__mini" data-mini="${p.id}"></div><h3 class="d">${esc(p.title)}</h3><p>${esc(p.text)}</p>${nums(p)}${p.tools ? `<p class="tools">${esc(p.tools)}</p>` : ''}<p class="status" data-stage="${p.stage}">${p.stage === 'bloom' ? '' : `<b>${stages[p.stage][0]}</b> ${esc(p.next || stages[p.stage][1])}`}${p.link ? ` ${ext(p.link, 'Read the code on GitHub')}` : ''} ${caseLink(p.id)}</p></article>`).join('')}</div>`, 'buds'));

const seedsS = !seeds.length ? '' : scene('seeds', 2.8, 'onRed', back(`<div class="roots" data-mod="roots"></div>`, 'fill') + front(`
  <h2 class="d seeds__title"><span class="ln"><span>${count(seeds.length)} project${seeds.length > 1 ? 's' : ''},</span></span><span class="ln"><span>just planted</span></span></h2>
  <div class="seeds">${seeds.map((p) => `<article class="seed"><h3 class="d">${esc(p.title)}</h3><p>${esc(p.text)}</p><p class="status" data-stage="seed"><b>${stages.seed[0]}</b> ${stages.seed[1]}</p></article>`).join('')}</div>`, 'seedsec'), 'dome');

/** Where a skill was used: a project with its stage, or an employer with the year. */
const place = (id) => { const p = by(id); return p ? { to: target(p), name: p.short || p.title, note: '', kind: p.stage } : { to: 'j-' + slug(id), name: id, note: jobs.find((j) => j.org === id)?.year, kind: 'leaf' }; };
const used = skills.map(([g, list], i) => ({ g, i, list: list.filter((s) => proof[s]?.length), idle: list.filter((s) => !proof[s]?.length) })), wheel = used.flatMap((u) => u.list.map((s) => ({ s, u })));
const notYet = (u) => (u.idle.length ? `Not shown here yet: ${esc(u.idle.join(', '))}` : '');
const skillsS = scene('skills', 3.7, 'night', back('', 'fill') + front(`<h2 class="sr">Skills</h2>
  <div class="drum" aria-hidden="true"><div class="drum__in">${wheel.map(({ s, u }) => `<span class="d" data-g="${u.i}">${esc(s)}</span>`).join('')}</div></div>
  <ul class="groups">${used.map((u) => `<li data-g="${u.i}"><b class="d">${esc(u.g)}</b><span class="sr">${u.list.map((s) => `<span id="skill-${skillId(s)}"><b>${esc(s)}</b>: ${esc(proof[s].map((id) => place(id).name).join(', '))}. </span>`).join('')}${u.idle.length ? `<span>${notYet(u)}.</span>` : ''}</span></li>`).join('')}</ul>
  <div class="wheres"><div class="where__twig" aria-hidden="true"></div>${wheel.map(({ s, u }, i) => `<div class="where" data-i="${i}" data-g="${u.i}"><p class="where__h"><span class="tag">Where I used <b>${esc(s)}</b></span></p><ul>${proof[s].map(place).map((w) => `<li data-kind="${w.kind}"><span class="tag"><a class="link" href="#${w.to}">${esc(w.name)}</a>${w.note ? `<i>${esc(w.note)}</i>` : ''}</span></li>`).join('')}</ul>${u.idle.length ? `<p class="where__idle"><span class="tag">${notYet(u)}</span></p>` : ''}</div>`).join('')}</div>`, 'skills'), 'dome');

const E = education;
const edu = scene('education', 2.6, 'night', back(`<div class="rings" data-mod="rings"></div>`) + front(`
  <div class="edu"><h2 class="d"><span class="ln"><span>Four rings,</span></span><span class="ln"><span>one degree</span></span></h2><p class="edu__deg">${esc(E.degree)}</p><p>${esc(E.school)}, ${E.years[0]} to ${E.years[1]}</p>
  <p class="edu__grade d"><span data-n="${E.grade}">${E.grade}</span><i>/${E.of} CGPA</i></p></div>
  <div class="certs"><h3 class="d">Certificates</h3><ul>${E.certificates.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`, 'edus'));

/** A name grows a flower here, and the flower goes along to the last page. */
const naming = scene('name', 2.4, 'night', front(`
  <div class="naming"><h2 class="d naming__title"><span class="ln"><span>Every name grows</span></span><span class="ln"><span>a different flower</span></span></h2>
  <form class="grow" action="#contact"><label for="who"><span class="tag">Type yours and watch it open</span></label><div class="grow__row"><span class="d" aria-hidden="true">Rose of</span><input class="d" id="who" autocomplete="given-name" maxlength="14" placeholder="you" spellcheck="false" /></div>
    <button class="btn" type="submit">Write to me</button></form></div>`));

/** The case studies sit after the page, so nothing in them can scroll it. */
const FIG = { petals: (q) => `<dl class="case__petals">${q.data.map(([k, v, label]) => `<div data-n="${v}"><dt>${esc(k)}</dt><dd class="d">${label || v + '%'}</dd></div>`).join('')}</dl>`, pieces: () => `<div class="case__pieces" aria-hidden="true"><p class="mono"><span>{"content": "lap</span><span>top"}</span></p><p class="d">${letters('laptop')}</p></div>` };
const casesS = Object.entries(cases).map(([id, c]) => { const p = by(id); return `<dialog class="case" id="case-${id}" aria-labelledby="case-${id}-h"${c.shut ? ' data-shut="1"' : ''}><i class="case__red"></i><div class="case__ink"><div class="grain" aria-hidden="true"></div><div class="case__stem" aria-hidden="true"></div>
  <button class="case__close" type="button">Close</button><div class="case__page" data-lenis-prevent><article><p class="case__of">${esc(p.title)}</p><h2 class="d case__title" id="case-${id}-h">${c.title.map((t) => `<span class="ln"><span>${esc(t)}</span></span>`).join(' ')}</h2><p class="case__lead">${esc(c.lead)}</p>
  ${c.parts.map((q) => `<section class="case__part"><h3 class="d">${esc(q.h)}</h3>${q.say ? `<p class="case__say">${mark(q.say)}</p>` : ''}<p class="case__text">${esc(q.text)}</p>${q.fig ? FIG[q.fig](q) : ''}</section>`).join('')}
  <p class="case__end">${p.link ? ext(p.link, 'Read the code on GitHub', 'btn') : ''}<button class="${p.link ? 'case__back link' : 'case__back btn'}" type="button" data-close>Back to the page</button></p></article></div></div></dialog>`; }).join('');

const line = 'btn btn--line', footer = `<footer class="scene foot" id="contact" data-theme="night" style="--len:1.9">${front(`<div class="write"><p class="write__at mono"><span class="tag">Contact / ${esc(site.place)}</span></p>
  <h2 class="d write__title"><span class="sr">Write to me</span><span aria-hidden="true"><span class="write__ln">${letters('Write')}</span> <span class="write__ln">${letters('to')} ${letters('me')}</span></span></h2>
  <div class="write__row"><p class="write__mail"><a id="mail" href="mailto:${site.email}">${site.email}</a><span class="copy"><button class="link" type="button"><span>Copy email</span><span aria-hidden="true">Copied</span></button><span class="sr" role="status"></span></span></p>
    <ul class="write__links"><li><a class="btn" id="send" href="mailto:${site.email}">Send an email</a></li><li>${ext(site.linkedin, 'LinkedIn', line)}</li><li>${ext(site.github, 'GitHub', line)}</li>${site.cv ? `<li>${cvLink('Download CV', line)}</li>` : ''}</ul></div>
  <div class="write__low"><p><span class="tag">${esc(site.open)}</span></p><p><span class="tag">The flower is drawn in code, line by line.</span></p><a class="link" href="#cover">Back to the top</a></div></div>`)}</footer>`;

/** Title, description and link preview. */
export function head() {
  const t = esc(`${site.first} ${site.rest}, ${site.role}`), d = esc(site.description), at = (f) => (site.url ? new URL(f, site.url.replace(/\/?$/, '/')).href : './' + f);
  return `<title>${t}</title>
    <meta name="description" content="${d}" />
    <meta property="og:type" content="website" />${site.url ? `\n    <meta property="og:url" content="${at('')}" />` : ''}
    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:image" content="${at('share.jpg')}" />
    <meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="The name Sharon in large red letters with an indigo hibiscus growing through it." />
    <meta name="twitter:card" content="summary_large_image" />`;
}

export const render = () => `<a class="skip" href="#work">Skip to the work</a>
<header class="nav"><a class="nav__mark d" href="#cover">${site.first}<span> ${site.rest}</span></a><nav aria-label="Main">${nav.map(([t, h]) => `<a href="${h}">${t}</a>`).join('')}</nav></header>
<canvas id="gl" aria-hidden="true"></canvas><nav class="vine" aria-label="Sections"></nav><div class="grain" aria-hidden="true"></div>
<main>${cover}${statement}${aboutS}${askS}${experience}${index}${invoice}${detective}${corep}${chatbot}${xray}${budsS}${seedsS}${skillsS}${edu}${naming}</main>${footer}${casesS}`;
