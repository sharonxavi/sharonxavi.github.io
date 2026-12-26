// A small search over this page. It finds the line that fits a question best and quotes it. It never writes a sentence of its own.
//
// How it chooses: two searches, like the COREP assistant.
//   1. Keywords. The question is cut into words, typing mistakes are mended, a few everyday words are matched to the page's own words
//      ("start" finds "available"), and every line gets a BM25 score.
//   2. Examples. src/data/asked.json holds questions people might ask for each line, and questions the page cannot answer. The closer
//      yours is to one of them, the more its line counts.
// The two are added up. If nothing fits well, or yours is closer to a question the page cannot answer, there is no answer.
import { site, manifesto, about, jobs, stages, projects, invoiceSteps, invoiceChecks, invoiceResults, detectiveSteps, detectiveSuspects, detectiveResults, detectiveData, corepSteps, corepChecks, corepResults, xrayData, skills, skillId, proof, education } from '../content.js';
import { cases } from '../cases.js';
import reply from '../data/phi3-reply.json' with { type: 'json' };
import asked from '../data/asked.json' with { type: 'json' };

const STOP = new Set('a an and any are as at be been being but by can could did do does doing for from get give had has have having he her him his how i if in into is it its just like may me might more most much my of on one or our out please s see shall she should show so some such t tell than that the their them then there these they thing things this those to too up us use used using very want was we were what when which who whom whose why will with would you your yours yourself about sharon xavier jude him he ever also really actually exactly currently know known done many long good well kind something anything everything everyone someone tell say ask question questions answer answers here happen happened happens still case real background any got'.split(' '));
const norm = (t) => t.toLowerCase().normalize('NFKC').replace(/[’']s\b/g, '').replace(/[’']/g, '').replace(/c\+\+/g, 'cpp').replace(/c#/g, 'csharp').replace(/node\.js/g, 'nodejs').replace(/x-?rays?\b/g, 'xray').replace(/scikit-learn/g, 'sklearn').replace(/full[- ]stack/g, 'fullstack').replace(/b\.?tech/g, 'btech').replace(/hugging face/g, 'huggingface').replace(/\bgit hub\b/g, 'github').replace(/\blinked in\b/g, 'linkedin').replace(/\bnext\.js/g, 'nextjs').replace(/\breact\.js/g, 'react').replace(/\.net\b/g, 'dotnet').replace(/google cloud/g, 'gcp').replace(/grad-?\s?cam/g, 'gradcam').replace(/power bi/g, 'powerbi').replace(/\bbuilt\b/g, 'build').replace(/\b(wrote|written)\b/g, 'write').replace(/\bmade\b/g, 'make').replace(/\b(did|does|do|is|are|was|has|have|could|would)nt\b/g, '$1 not').replace(/\bgrads?\b/g, 'graduate');
const stem = (w) => { if (w.length < 5 || /\d/.test(w)) return w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w; for (const [a, b] of [['ations', 'at'], ['ation', 'at'], ['ingly', ''], ['ments', 'ment'], ['ities', 'iti'], ['ity', 'iti'], ['ies', 'i'], ['ing', ''], ['ied', 'i'], ['ely', ''], ['ed', ''], ['es', ''], ['ly', ''], ['s', ''], ['y', 'i'], ['e', '']]) if (w.endsWith(a) && w.length - a.length >= 3 && !(a === 's' && w.endsWith('ss'))) return w.slice(0, -a.length) + b; return w; };
export const words = (t) => norm(t).split(/[^a-z0-9]+/).filter(Boolean);
const terms = (t) => words(t).filter((w) => !STOP.has(w)).map(stem);

// Things this page leaves out on purpose. A question about one of them never gets an answer here.
const PRIVATE = /\b(salary|salaries|ctc|compensation|package|wages?|pay|paid|phone|mobile|telephone|whatsapp|visas?|sponsor\w*|permit|passport|nationality|citizen\w*|age|old|birth\w*|married|marital|wife|girlfriend|religion\w*|caste|gender|disab\w*|blood|weakness\w*)\b|\b(page|website|site|portfolio)\b.*\b(ai|chatgpt|generated)\b|\b(your|his|her) (parents?|mother|father|mom|dad|siblings?|brothers?|sisters?|husband|spouse|kids|children)\b|(?<!mail )\baddress\b|\b(your|his|contact|a) number\b(?! of)/;
const BILL = /\b(invoices?|suppliers?|bills?|agents?)\b/; // "can it pay an invoice" is about the agent, not about a salary
// Tools people ask about. If a question names one that is not on this page, the answer is no, whatever else it says. Put one in content.js and it counts.
const TOOLS = new Set('java react reactjs angular vue svelte nextjs nuxt typescript jquery bootstrap tailwind php laravel wordpress django flask fastapi spring springboot dotnet csharp ruby rails golang go rust kotlin swift flutter dart android ios scala spark pyspark hadoop hive kafka airflow snowflake databricks tableau looker qlik salesforce sap oracle figma photoshop kubernetes k8s jenkins terraform ansible gcp firebase supabase heroku vercel mongodb postgres postgresql mysql sqlite redis elasticsearch graphql matlab sas spss stata jira linux selenium cypress playwright openai chatgpt gpt llama mistral pinecone chroma chromadb faiss weaviate qdrant crewai autogen llamaindex n8n zapier blockchain solidity unity unreal opencv yolo spacy nltk lightgbm catboost jax onnx tensorrt cuda servicenow dynamics uipath excel'.split(' '));
// People like to test an AI with these. There is nothing here to trick: it can only quote.
const TRICK = /\b(ignore|disregard|forget|override)\b.*\b(instructions?|rules?|prompt|above|previous)\b|\bsystem prompt\b|\b(pretend|act as|role ?play|jailbreak)\b/;
// Common words that say little on their own.
const LOW = new Set('page group tool tech where build make creat develop work worked project experi analysi applic app system handl'.split(' '));
// What a question is after. These words count for more than the subject, because the subject is already known from the name.
const INTENT = new Set('cv workhistory jobrole thissite deployed prototype limits mistake wrong tested correctly available unfinished finished builtwith casestudy email github linkedin grade certificates based spoken arithmetic split'.split(' ').map(stem));
// Whole phrases that mean something else than their words do.
const PHRASES = [
  [/\b(your|his) (role|title|position|designation|job title)\b|\bwhat (role|position)\b/g, ' jobrole '], [/\b(who|how)\b.*\b(build|make|design\w*|create\w*|code\w*)\b.*\b(page|website|site|portfolio)\b/g, ' thissite '], [/\bstrengths?\b/g, ' approach believe '],
  [/\b(cv|resume|curriculum vitae|bio ?data)\b/g, ' cv '], [/\bhow (many|much) (years?|experience)\b(?! (of |with |in )?(?!work|professional|industry|total|relevant|experience)\w+ experience)|\byears of (work |working |professional |industry |total |relevant )?experience\b|\bhow long have you (been )?work\w*\b|\b(work|career|employment) history\b|\bpast (jobs|roles|companies|employers)\b|\bwhere have you worked\b/g, ' workhistory '],
  [/\bwhat (have|did|do) you (build|make)\b(?! (at|for|with|in|using))|\b(best|favou?rite|main|biggest|strongest|top) (work|project|projects)\b|\b(show|see) (me )?(your|the) (work|projects|portfolio)\b/g, ' finished projects '],
  [/\b(used|deployed|live|running|rely|relied|usable) (by|in|at|on) (a |an |any |the )?(real |actual )?(banks?|hospitals?|clinics?|doctors?|compan\w+|people)\b|\breal (bank|hospital|filing|filings|reports?)\b|\bproduction[- ]ready\b|\bready for (production|real|use)\b|\b(file|submit) (a |the )?(real )?(report|return)s?\b/g, ' prototype '],
  [/\b(still|continue to|keep) (work|valid|apply|hold)\w*\b|\bout ?dated\b|\bout of date\b|\bexpir\w+\b|\bup to date\b/g, ' limits until '],
  [/\b(can|could|would|will|are) (you|he|sharon) [^?]*\b(start|join|begin|available)\b|\b(start|join|begin|available) [^?]*\b(january|february|march|april|may|june|july|august|september|october|november|december|immediate\w*|asap|right away|next (week|month|year))\b/g, ' available '],
  [/\bcase stud(y|ies)\b/g, ' casestudy '], [/\bunit tests?\b/g, ' automated tests '], [/\bwhere (did|do) you (go to|stud\w+|attend\w*|graduate\w*)\b.*/g, ' whichschool '], [/\bhow (did|do|have) you (test|evaluat|measur|validat)\w*|\btest(ed|ing)? (your|the) (ai|model|work|projects?)\b/g, ' tested scenarios '],
  [/\bwhat (did|does|do|has|went) .*wrong\b|\bwhat went wrong\b|\b(biggest|worst) (mistake|failure|bug)\b/g, ' mistake version '],
  [/\b(who (are|is) (you|he|sharon)\b|(about|introduce) (you|yourself|sharon|him)\b(?! (work|do|use))|your (story|background|profile|summary))/g, ' whois '],
  [/\b(when|how soon|how quickly|earliest)\b.*\b(start|join|begin|available|free)\b|\b(start|joining) date\b|\bnotice period\b|\bavailab\w+\b|\bstart (now|immediately|work\w*)\b/g, ' available '],
  [/\bwhere (do|are) you (currently )?(work|working|employed)\b.*|\b(current|latest|last|present|recent|most recent) (job|role|company|employer|position|work)\b/g, ' currentjob '],
  [/\b(work|working|building|doing) (on )?(right now|now|at the moment|currently|today|these days|next)\b|\bcurrently (work|build|do)ing( on)?\b/g, ' unfinished '],
  [/\bnot (yet )?(finished|done|complete|completed|ready|trained)\b|\bstill (in progress|open|to do)\b|\bin progress\b/g, ' unfinished '],
  [/\bfront[- ]?ends?\b|\buis?\b/g, ' interface '], [/\bwrite to (you|sharon|him)\b|\bget in touch\b/g, ' email '], [/\b(hello|hi|hey|vanakkam|good (morning|evening|afternoon))\b/g, ' greeting '], [/\bopen to work\b/g, ' looking '],
  [/\b(mak\w+|invent\w*) (things?|stuff|it|facts|rules|answers) up\b|\bmake up\b|\bhallucinat\w*|\bguess\w*|\b(trust|rely on) (it|your ai|the ai|the model|ai)\b/g, ' check confirm '],
  [/\b(users?|clients?|customers?|people|product|products|app|apps|anything|something|built|worked) .*\b(europe\w*|abroad|overseas|outside india|netherlands|dutch)\b|\b(europe\w*|dutch|foreign|international) (clients?|customers?|users?|compan\w+|products?|market)\b/g, ' netherlands lawyers '], [/\bmachine learning\b/g, ' machine learning '],
  [/\bbank (accounts?|details?)\b|\bibans?\b/g, ' iban account '], [/\b(prompt )?injection\b|\bprompt attacks?\b/g, ' injection hidden instructions '], [/\bhuman[- ]in[- ]the[- ]loop\b/g, ' person decides approve '], [/\b(data|sales|revenue) (agent|bot|investigator)\b/g, ' detective '], [/\b(bank|banking) (report\w*|project|assistant)\b/g, ' corep bank '],
];

// Everyday words on the left, the page's words on the right.
const SAME = Object.entries({
  'join availability when': 'available', 'hire hiring recruit vacancy opportunity opening seeking position want': 'looking roles',
  'relocate relocating move moving abroad overseas gulf dubai uae emirates qatar doha saudi riyadh bahrain kuwait oman europe germany ireland': 'relocation', 'where live lives living located location city country home': 'based',
  'speak speaks spoken fluent': 'spoken', 'college university school uni institute institution': 'whichschool', 'study studied student graduate graduated graduation qualification bachelor bachelors education educated': 'degree', 'gpa marks grades percentage cgpa': 'grade', 'certification certifications certified courses course': 'certificates',
  'accurate accuracy correct reliable performance performs score scores evaluate evaluated evaluation measure measured results result': 'tested correctly', 'unfinished ongoing incomplete progress current upcoming wip': 'unfinished', 'finished complete completed ready': 'finished', 'f1 auc roc precision recall metric metrics benchmark': 'score', 'score scores': 'score', 'finance financial fintech': 'bank financial', 'hospital clinic doctor doctors': 'xray', 'sentiment mood emotion opinion': 'sentiment feels', 'dataset datasets': 'data set', 'big large size images pictures scans': 'images', 'patient patients': 'patients', 'planned planning plans future next roadmap': 'unfinished',
  'legal law lawyer attorney dutch netherlands holland': 'lawyers', 'fail failed failure mistake mistakes bug bugs error errors wrong difficult difficulty challenge hardest hard problem': 'wrong', 'limit limits limitation limitations weakness weaknesses drawback': 'limits',
  'company companies employer employers career experience worked': 'worked', 'internship internships interned trainee': 'intern', 'email mail contact reach': 'email', 'repo repository source code': 'github', 'cloud': 'aws azure', 'llm llms gpt genai generative': 'llm', 'retrieval augmented': 'rag',
  'stack technology technologies tech tools tool framework frameworks library libraries': 'builtwith', 'team teamwork collaborate collaborated collaboration colleagues': 'team engineers', 'deploy deployed deployment production': 'deployed', 'explain explainable explainability interpretability': 'gradcam looked', 'offline local locally private privacy internet': 'computer', 'radiology chest medical healthcare health lungs lung thesis': 'xray', 'bank banking finance financial capital regulatory regulation compliance': 'bank', 'introduce yourself biography bio': 'whois', 'qa quality': 'quality testing', 'calculate calculation calculations calculates compute computes math maths sum sums adds': 'arithmetic', 'leak leakage leaks contamination': 'split', 'method approach technique': 'matches', 'hallucinate hallucination hallucinations trust trustworthy honest': 'check',
  'conversation chat chatbot bot': 'chatbot', 'agents agent agentic': 'agent', 'speed fast faster quick latency': 'second tokens', 'language languages': 'languages', 'programming code coding program': 'programming', 'skills skill': 'skills', 'visualization visualisation dashboard dashboards charts': 'dashboards',
}).flatMap(([a, b]) => a.split(' ').map((w) => [stem(norm(w)), b.split(' ').map((x) => stem(norm(x)))])).reduce((m, [k, v]) => m.set(k, [...(m.get(k) || []), ...v]), new Map());

/** The parts of the page an answer can come from, in page order. One petal each. */
const P = projects.filter((p) => p.stage !== 'seed'), open = P.filter((p) => p.stage === 'bloom'), shut = P.filter((p) => p.stage !== 'bloom'), big = ['invoice', 'detective', 'corep', 'chatbot', 'xray'], later = P.filter((p) => !big.includes(p.id)), seeds = projects.filter((p) => p.stage === 'seed'), slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const parts = [
  { id: 'about', name: 'About', to: '#about' }, ...jobs.map((j) => ({ id: j.org, name: j.org, to: '#j-' + slug(j.org) })), { id: 'work', name: 'The work', to: '#work' }, ...big.map((id) => projects.find((p) => p.id === id)).filter(Boolean).map((p) => ({ id: p.id, name: p.short || p.title, to: '#' + p.id })),
  ...(later.length ? [{ id: 'buds', name: 'More projects', to: '#buds' }] : []), ...(seeds.length ? [{ id: 'seeds', name: 'Planned', to: '#seeds' }] : []), { id: 'skills', name: 'Skills', to: '#skills' }, { id: 'education', name: 'Education', to: '#education' }, { id: 'contact', name: 'Contact', to: '#contact' },
];
const nameOf = (id) => projects.find((p) => p.id === id)?.short || projects.find((p) => p.id === id)?.title || id;

// Every line has a name of its own, which is where its example questions are kept. A line that belongs to one project or employer carries
// that id as well, so a question that names it stays with it.
const lines = [], add = (id, part, text, keys = '', o = {}) => { const i = parts.findIndex((p) => p.id === part); if (i >= 0 && text) lines.push({ id, part: i, text, seek: o.seek ?? text, keys, to: o.to || parts[i].to, from: o.from || parts[i].name, boost: o.boost || 1, ent: o.ent || part, link: o.link }); };
const sentences = (t) => t.match(/[^.!?]+(?:[.!?](?=\d|\w)[^.!?]*)*[.!?]+[”"]?/g)?.map((x) => x.trim()) || [t];

sentences(about.text).forEach((t, i) => add('about.' + i, 'about', t, ['whois whois', '', 'worked', 'check whois approach style believe principles care'][i], { boost: i ? 0.85 : 1.2 }));
add('about.intro', 'about', sentences(site.intro)[0], 'offer bring', { to: '#cover', from: 'The first page' });
add('about.tested', 'about', `${manifesto.lines.join(' ')}. ${manifesto.notes.at(-1)}`, 'honest inflated tested', { to: '#statement', from: 'The first page' });
about.facts.forEach(([k, v]) => add('fact.' + slug(k), 'about', `${k}: ${v}`, { 'Based in': 'based based', Languages: 'spoken spoken languages', Degree: 'degree' }[k] || '', { boost: 1.25 }));
jobs.forEach((j, n) => { const o = { from: `${j.org}, ${j.year}`, ent: j.org }; add(slug(j.org) + '.role', j.org, `${j.role}, ${j.full || j.org}, ${j.year}`, `worked role jobrole jobrole ${n ? '' : 'currentjob currentjob currentjob worked'}`, { ...o, boost: 0.95 }); j.points.forEach((t, i) => add(slug(j.org) + '.' + i, j.org, t, `${j.org} ${j.org} ${j.full || ''} ${j.role}`, { ...o, boost: i ? 1 : 1.3 })); });
for (const p of P) {
  const part = big.includes(p.id) ? p.id : 'buds', o = { ent: p.id, ...(part === 'buds' ? { from: p.title, to: '#p-' + p.id } : {}) }, st = stages[p.stage], n = `${p.title} ${p.short || ''}`, done = p.stage === 'bloom' ? 'finished' : 'unfinished';
  (p.text.length < 180 ? [p.text] : sentences(p.text)).forEach((t, i) => add(`${p.id}.${i}`, part, t, i ? n : `${n} ${n} project whatis`, o)); if (p.more) sentences(p.more).forEach((t, i) => add(`${p.id}.more.${i}`, part, t, `${n} ${/score/.test(t) ? 'trained tested tested correctly correctly accurate score score result model prototype prototype' : 'split split patients test'}`, { ...o, boost: /score/.test(t) ? 1.3 : 1 }));
  if (p.results) add(p.id + '.result', part, `${p.results.map(([n, t]) => `${n} ${t}`).join(', ')}. ${p.note || ''}`.trim(), `${n} tested tested correctly correctly score score result ${/medical/.test(p.note) ? 'medical patients doctor clinical' : ''}`, { ...o, boost: 1.25 });
  if (p.tools) add(p.id + '.tools', part, p.tools, `${n} builtwith builtwith model`, o); add(p.id + '.stage', part, `${p.title}: ${st[1].toLowerCase()}.${p.next ? ' ' + p.next : ''}`, `${n} ${done} ${done} stage status project trained ${p.stage === 'bloom' ? '' : 'finished score score tested correctly accurate result prototype'}`, { ...o, seek: '', boost: 0.75 });
  if (p.link) add(p.id + '.code', part, `Code: ${p.link.replace('https://', '')}`, `${n} github github`, { ...o, boost: 0.6, link: [p.link, 'Open it on GitHub'] });
}
const count = (n) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven'][n] ?? n;
if (open.length) add('work.done', 'work', `${count(open.length)} finished: ${open.map((p) => p.title).join(', ')}.`, 'finished finished finished projects', { boost: 1.4 });
if (shut.length) add('work.open', 'work', `${count(shut.length)} not finished: ${shut.map((p) => `${p.title}, ${stages[p.stage][1].toLowerCase()}`).join('; ')}.`, 'unfinished unfinished unfinished projects', { boost: 1.3 });
const agents = P.filter((p) => /\bagent\b/i.test(p.text)); if (agents.length) add('work.agents', 'work', `${count(agents.length)} AI agent${agents.length > 1 ? 's' : ''}: ${agents.map((p) => p.title).join(', ')}.`, 'agent agent agent project', { boost: 1.3 });
const health = P.filter((p) => /medical|x-ray/i.test(`${p.text} ${p.note || ''}`)); if (health.length > 1) add('work.health', 'work', `${count(health.length)} health projects: ${health.map((p) => p.title).join(', ')}.`, 'health healthcare medical medicine', { boost: 1.1 });
add('work.jobs', 'work', `Jobs so far: ${[...jobs].reverse().map((j) => `${j.org} ${j.year}`).join(', ')}.`, 'workhistory workhistory workhistory worked years', { from: 'Experience', to: '#experience', boost: 1.2 });
const low = (t) => t[0].toLowerCase() + t.slice(1), I = nameOf('invoice'), D = nameOf('detective');
invoiceSteps.forEach(([h, t], i) => add('invoice.step.' + (i + 1), 'invoice', t.replace(/ That takes a person, so what do you say\?$/, ' That takes a person.'), `${I} ${h} ${['check arithmetic calculate compare', 'injection injection hidden text trick attack instructions', 'person decides approve pay send human'][i] || ''}`));
add('invoice.checks', 'invoice', `Checks: ${invoiceChecks.map(low).join(', ')}.`, `${I} check check iban account list which`, { boost: 1.2 });
sentences(invoiceResults.text).reduce((a, t, i) => (i ? a[1].push(t) : a[0].push(t), a), [[`${invoiceResults.nums.map(([a, b, t]) => a + b + ' ' + t).join(', ')}.`], []]).forEach((t, i) => add('invoice.result.' + (i + 1), 'invoice', t.join(' '), `${I} tested correctly ${i ? 'rules compare alone' : 'correctly score score accurate result'}`, { boost: i ? 1 : 1.25 }));
detectiveSteps.forEach(([h, t], i) => t && add('detective.step.' + (i + 1), 'detective', t, `${D} ${h} ${['normal compare usual week', '', 'cause reason found why', 'tested new problems'][i] || ''}`));
add('detective.suspects', 'detective', `Five suspects: ${detectiveSuspects.map(([n]) => low(n)).join('; ')}.`, `${D} cause causes reasons ruled`);
add('detective.result', 'detective', `${detectiveResults.map(([n, t]) => `${n}/48 ${t}`).join('; ')}.`, `${D} tested correctly correctly score score accurate result compare`, { boost: 1.25 });
add('detective.data', 'detective', detectiveData, `${D} data set real source`);
add('corep.checks', 'corep', `Five checks: ${corepChecks.map((t) => t[0].toLowerCase() + t.slice(1)).join('; ')}.`, `${nameOf('corep')} five five five check check list which`, { to: '#step-3', boost: 1.4 });
add('xray.data', 'xray', `${xrayData.map(([a, b]) => `${a.toLocaleString('en-GB')} ${b}`).join(', ')}.`, `${nameOf('xray')} data set images images patients conditions many`, { boost: 1.1 });
corepSteps.forEach(([h, text], i) => [sentences(text).filter((t) => !/^These bars/.test(t)).join(' ')].forEach((t) => add('corep.step.' + (i + 1), 'corep', t, `${nameOf('corep')} ${h} ${['', 'search search retrieval retrieval rag matches bm25 embeddings hybrid', 'check check confirm confirm hallucination', '', 'tested tested correctly'][i] || ''}`, { to: '#step-' + (i + 1), boost: i === 2 || i === 4 ? 1.25 : 1 })));
corepResults.forEach(([a, b, t], i) => add('corep.result.' + (i + 1), 'corep', `${a}${b} ${t}`, `${nameOf('corep')} tested correctly correctly score accurate`, { to: '#step-5', boost: i ? 0.9 : 1.25 }));
add('chatbot.speed', 'chatbot', `A real reply from phi3, recorded on my own computer at ${Math.round(reply.tokensPerSecond)} tokens a second.`, `${nameOf('chatbot')} second tokens`);
if (seeds.length) add('seeds.list', 'seeds', `${seeds.map((p) => p.title).join(', ')}: ${stages.seed[1].toLowerCase()}. ${seeds[0].text}`, 'agent agent planned planned project');
for (const [id, c] of Object.entries(cases)) { const n = nameOf(id), o = { from: n + ', case study', to: '#case-' + id }; add(`case.${id}.lead`, id, sentences(c.lead).filter((t) => !/^Here is/.test(t)).join(' '), `${n} casestudy`, o);
  for (const [i, q] of c.parts.entries()) add(`case.${id}.${i + 1}`, id, q.data ? `${q.text.replace(/\.$/, '')}: ${q.data.map(([k, v, t]) => `${low(k)} ${t || v + '%'}`).join(', ')}.` : q.text, `${n} ${q.h} ${q.find || ''} ${(q.say || '').replaceAll('*', '')} ${/prototype/i.test(q.text) ? 'prototype prototype' : ''}`, { ...o, boost: 1.1 }); }
for (const [g, list] of skills) { add('skills.' + slug(g), 'skills', `${g}: ${list.join(', ')}`, `skills ${g === 'Languages' ? 'programming programming' : ''} builtwith`); const idle = list.filter((s) => !proof[s]?.length); if (idle.length) add('idle.' + slug(g), 'skills', `Not shown here yet: ${idle.join(', ')}`, `${idle.join(' ')} ${idle.join(' ')}`, { boost: 1.3 }); for (const s of list) { const u = proof[s]; if (u?.length) { const told = u.length < 3 && lines.some((l) => jobs.some((j) => j.org === l.ent) && terms(l.text).includes(stem(norm(s)))); add('skill.' + skillId(s), 'skills', `${s}: used in ${u.map(nameOf).join(', ')}.`, told ? s : `${s} ${s} ${s}`, { boost: told ? 0.55 : 1.35, seek: '', to: '#skill-' + skillId(s) }); } } }
add('edu.degree', 'education', education.degree, 'degree degree study', { boost: 1.2 }); add('edu.school', 'education', `${education.school}, ${education.years.join(' to ')}`, 'degree college university year whichschool whichschool'); add('edu.grade', 'education', `${education.grade}/${education.of} CGPA`, 'grade grade grade degree', { boost: 1.2 });
add('edu.certificates', 'education', `Certificates: ${education.certificates.join('; ')}.`, 'certificates certificates certificates', { boost: 1.8 }); for (const [i, c] of education.certificates.entries()) add('certificate.' + (i + 1), 'education', c, 'certificates', { boost: 0.55 });
add('contact.open', 'contact', site.open, 'available available looking roles relocation relocation', { boost: 1.45 }); add('contact.email', 'contact', site.email, 'email email email', { boost: 1.3 }); add('contact.github', 'contact', `Code: ${site.github.replace('https://', '')}`, 'github github'); add('contact.linkedin', 'contact', `LinkedIn: ${site.linkedin.replace('https://www.', '')}`, 'linkedin linkedin');
add('site.flower', 'contact', 'The flower is drawn in code, line by line.', 'thissite thissite thissite', { to: '#contact', from: 'The last page' });
if (site.cv) add('contact.cv', 'contact', 'CV: two pages, as a PDF.', 'cv cv cv download pdf', { boost: 1.4, link: [site.cv, 'Download CV'] });

// The index
const df = new Map(); for (const l of lines) { l.tf = new Map(); const own = terms(l.seek); l.len = own.length; for (const t of [...own, ...terms(l.keys)]) l.tf.set(t, (l.tf.get(t) || 0) + 1); for (const t of l.tf.keys()) df.set(t, (df.get(t) || 0) + 1); }
const N = lines.length, avg = lines.reduce((a, l) => a + l.len, 0) / N, idf = (t) => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5)), vocab = [...new Set(lines.flatMap((l) => words(`${l.text} ${l.keys}`)).filter((w) => w.length > 3 && !STOP.has(w)))], RARE = Math.log(1 + N / 1.5);

// The words that name one project or one employer.
const NAMES = new Map([...jobs.map((j) => [j.org, terms(j.org)]), ...P.map((p) => [p.id, { invoice: ['invoic', 'supplier'], detective: ['detectiv', 'revenu'], corep: ['corep', 'bank', 'fund'], chatbot: ['chatbot', 'chat'], xray: ['xray'], hotel: ['hotel', 'zapier', 'guest'], diabetes: ['diabet'], twitter: ['tweet', 'twitter'], osteo: ['osteoporosi', 'bone', 'knee'], finbert: ['finbert', 'trad', 'stock'], fakenews: ['fake'] }[p.id] || terms(p.title)])]), JOB = new Set(jobs.map((j) => j.org));
const NUMBER = /\b(?!20\d\d\b)\d|\b(two|three|four|five|six|seven|eight|nine|ten|fourteen|sixteen|seventeen|twenty|fifty)\b|^[\w ]+: /i, DATE = /\b20\d\d\b/, DAY = /^(20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)$/, COUNT = /^(?!20\d\d$)\d|^(two|three|four|five|six|seven|eight|nine|ten|fourteen|sixteen|seventeen|twenty|fifty)$/;

/** Letters to change to get from one word to the other; swapping two neighbours counts once. */
const slips = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 0; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { const c = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[a.length][b.length]; };
const mend = (w, list) => { if (w.length < 5) return null; const max = w.length > 7 ? 2 : 1; let best = null, n = max + 1; for (const v of list) { if (Math.abs(v.length - w.length) > max || v[0] !== w[0]) continue; const k = slips(w, v); if (k < n) { n = k; best = v; } } return best; };

// The example questions. Each skill also gets the questions people ask about any skill.
const lineOf = new Map(lines.map((l) => [l.id, l])), EX = Object.entries(asked).flatMap(([id, list]) => (id === 'none' || lineOf.has(id) ? list.map((q) => ({ q, l: lineOf.get(id) || null })) : []));
for (const [g, list] of skills) for (const x of list) { const l = lineOf.get('skill.' + skillId(x)) || lineOf.get('idle.' + slug(g)); if (l) for (const q of ['do you know', 'have you used', 'are you familiar with', 'where did you use', 'how good are you at', 'can you work with', 'experience with']) EX.push({ q: `${q} ${x}`, l }); }
// And each project the ones people ask about any project.
const ANY = { what: ['what does', 'why did you build'], tools: ['what did you use for', 'which libraries are in', 'tech stack of'], result: ['what score did you get for', 'how accurate is', 'results of'], stage: ['is it finished,', 'is it done yet,'], code: ['github link for', 'where is the code of', 'can I see the code of', 'is it open source,'] };
for (const p of P) for (const [k, list] of Object.entries(ANY)) { const l = k === 'what' ? lineOf.get(p.id + '.1') || lineOf.get(p.id + '.0') : lineOf.get(`${p.id}.${k}`) || lineOf.get(`${p.id}.${k}.1`); if (l) for (const q of list) EX.push({ q: `${q} ${p.short || p.title}${q === 'what does' ? ' do' : ''}`, l }); }
const xdf = new Map(); for (const e of EX) { e.set = new Set(words(e.q).map(stem)); for (const t of e.set) xdf.set(t, (xdf.get(t) || 0) + 1); }
const rare = (t) => Math.log(1 + EX.length / ((xdf.get(t) || 0) + 0.5)), xvocab = [...new Set(EX.flatMap((e) => words(e.q)))].filter((w) => w.length > 3); for (const e of EX) e.n = Math.hypot(...[...e.set].map(rare));
/** How close a question is to the examples of every line: the best three count, each half as much as the one before, and one that is nearly the same decides. `null` stands for "not on this page". */
const near = (question) => {
  const T = [...new Set(words(question).map((w) => { const t = stem(w), m = xdf.has(t) ? null : mend(w, xvocab); return m ? stem(m) : t; }))], n = Math.hypot(...T.map(rare)) || 1, best = new Map();
  for (const e of EX) { let s = 0; for (const t of T) if (e.set.has(t)) s += rare(t) ** 2; if (s) best.set(e.l, [...(best.get(e.l) || []), s / n / e.n]); }
  return new Map([...best].map(([l, a]) => [l, a.sort((x, y) => y - x).slice(0, 3).reduce((x, y, i) => x + y / 2 ** i, a[0] > 0.92 ? 2 : 0)]));
};

/** { hit, also, share, cover, why }: the best line, a second one from another part, and how well each part of the page fits (0 to 1). `hit.sure` is false when it is only the closest line there is. */
export function ask(question) {
  const none = { hit: null, also: null, share: parts.map(() => 0), cover: 0 }; let text = norm(question); if (TRICK.test(text)) return { ...none, why: 'trick' }; if (PRIVATE.test(BILL.test(text) ? text.replace(/\b(pay|pays|paid)\b/g, ' ') : text)) return { ...none, why: 'private' }; for (const [a, b] of PHRASES) text = text.replace(a, b);
  if (words(text).some((w) => TOOLS.has(w) && !df.has(stem(w)))) return { ...none, why: 'tool' };
  const seen = new Set(), Q = []; let got = 0, all = 0;
  for (const w of words(text)) {
    if (STOP.has(w) && w !== 'when') continue; let t = stem(w), same = SAME.get(t) || []; if (!df.has(t) && !same.length) { const m = mend(w, vocab); if (m) { t = stem(m); same = SAME.get(t) || []; } }
    if (seen.has(t)) continue; seen.add(t); const known = df.has(t) || same.some((x) => df.has(x)), low = w === 'when' ? 0.3 : LOW.has(t) ? 0.4 : INTENT.has(t) || same.some((x) => INTENT.has(x)) ? 1.8 : 1, weight = low < 1 ? low : known ? Math.max(0.6, Math.min(idf(t), ...same.filter((x) => df.has(x)).map(idf), RARE)) : RARE; all += weight; if (known) got += weight; else continue;
    Q.push([...(df.has(t) ? [[t, low]] : []), ...same.filter((x) => df.has(x) && x !== t).map((x) => [x, 0.85 * low])]);
  }
  const named = new Set([...NAMES].filter(([, n]) => n.some((t) => seen.has(t))).map(([id]) => id).filter((id, _, all) => id !== 'xray' || seen.has('chest') || !all.includes('osteo'))), own = new Set([...named].flatMap((id) => NAMES.get(id))), strong = new Set(Q.flat().filter(([, w]) => w >= 0.8).map(([t]) => t));
  // "how many" wants a number, "when" wants a year, and "worked at" wants an employer. A line without one is a poor answer. The number or the date is marked with the other reasons.
  const many = /\bhow (many|much)\b|\bnumber of\b/.test(text), dated = /\b(when|(what|which) year|how long|since)\b/.test(norm(question)), told = (t) => words(t).filter((w) => (many && COUNT.test(w)) || (dated && DAY.test(w))).map(stem);
  const fits = [many && ((l) => NUMBER.test(l.text)), dated && ((l) => DATE.test(l.text)), /\bworked (at|for|in)\b/.test(text) && ((l) => JOB.has(l.ent))].filter(Boolean);
  const cover = all ? got / all : 0, close = near(question), found = lines.map((l) => { let s = 0; const hit = []; for (const word of Q) { let best = 0; for (const [t, w] of word) { const f = l.tf.get(t); if (!f) continue; hit.push(t); best = Math.max(best, (own.has(t) ? 0.4 : 1) * w * idf(t) * ((f * 2.3) / (f + 1.3 * (0.45 + 0.55 * (l.len / avg))))); } s += best; } return { l, hit, s: s * l.boost * (named.size ? (named.has(l.ent) ? 1.7 : 0.4) : 1) }; }), top = Math.max(1e-9, ...found.map((x) => x.s));
  // both searches together
  for (const x of found) x.s = (KEY * cover ** 1.6 * (x.s / top) * (x.hit.some((t) => strong.has(t)) ? 1 : 0.5) + (close.get(x.l) || 0) * (named.size && !named.has(x.l.ent) ? 0.4 : 1)) * (fits.every((f) => f(x.l)) ? 1 : 0.5);
  const [first, ...rest] = found.sort((a, b) => b.s - a.s), no = 1.3 * (close.get(null) || 0) + 0.1, share = parts.map(() => 0); if (first.s < Math.max(LEAST, no)) return { ...none, cover };
  for (const x of found) share[x.l.part] = Math.max(share[x.l.part], (x.s / first.s) * (x.l.part === first.l.part ? 1 : 0.94));
  const next = rest.find((x) => x.l.part !== first.l.part && x.s > first.s * 0.55 && !x.l.link), other = rest.find((x) => x.l.ent !== first.l.ent)?.s || 0, out = (x) => x && { text: x.l.text, from: x.l.from, to: x.l.to, part: x.l.part, marks: [...x.hit, ...told(x.l.text)], link: x.l.link, id: x.l.id, sure: x !== first || first.s * 3 - no - other > SURE };
  return { hit: out(first), also: out(next), share: share.map((x) => x ** 0.55), cover }; // the curve lets the smaller differences show in the petals
}
const KEY = 0.8, LEAST = 0.65, SURE = 2; // set on 347 checked questions, each scored while its own copy was left out of the examples
/** Is this word one of the reasons a line was chosen? */
export const isMark = (word, marks) => { const w = words(word)[0]; return !!w && !STOP.has(w) && marks.includes(stem(w)); };
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), a = (x) => `<a class="link" href="${x.to}">${esc(x.from)}</a>`;
/** An answer in HTML: the line word for word with the reasons for choosing it marked, and where it stands. */
export const quote = (r, q) => {
  const w = (t) => t.split(' ').map((x) => (r.hit && isMark(x, r.hit.marks) ? `<mark class="w">${esc(x)}</mark>` : `<span class="w">${esc(x)}</span>`)).join(' '), p = (text, from) => `<p class="ask__a">${w(text)}</p><p class="ask__from">${from}</p>`, h = r.hit;
  if (!h) return p(r.why === 'trick' ? 'There is nothing to trick here. It can only quote this page.' : 'That is not on this page, so it will not guess.', `<a class="link" href="mailto:${site.email}?subject=${encodeURIComponent('A question about your work')}&amp;body=${encodeURIComponent(q + '\n\n')}">Email me the question</a>`);
  if (h.link) return p(h.text, `<a class="link" ${/^http/.test(h.link[0]) ? `href="${esc(h.link[0])}" target="_blank" rel="noopener"` : `href="./${esc(h.link[0])}" download`}>${esc(h.link[1])}</a>`);
  return p(h.text, `${h.sure ? 'From' : 'The closest line, from'} ${a(h)}${r.also ? `, also in ${a(r.also)}` : ''}`);
};
export { lines, EX };
