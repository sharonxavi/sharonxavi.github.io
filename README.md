# Sharon Xavier Jude, portfolio

**Live site: [sharonxavi.github.io](https://sharonxavi.github.io/)**

A one-page, scroll-driven portfolio. One engraved plant, the Rose of Sharon, grows through the page, and every project is a part of it:

| Stage | What visitors see | Meaning |
| --- | --- | --- |
| `bloom` | open flower | finished |
| `opening` | half-open flower | built, not trained yet |
| `bud` | bud | in progress |
| `seed` | seed | planned |

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Then open the address it prints.

## Change the text

Almost everything is in `src/content.js`: name, intro, jobs, projects, skills, education and links. Save the file and the page updates.

**To add a project**, copy one of the lines in the `projects` list and give it a new `id`:

```js
{ id: 'churn', title: 'Customer churn', stage: 'bud', text: 'What it does, in two sentences.', tools: 'Python, scikit-learn, Pandas' },
```

It appears on the branch of smaller projects as a bud. A project you only plan gets `stage: 'seed'`, and a new red section with its seed appears.

**When a project is finished**, change its stage, rewrite the text and add the results, a note on how to read them, and the link:

```js
{ id: 'churn', title: 'Customer churn', stage: 'bloom', text: 'What it does and what you found.', tools: 'Python, scikit-learn, Pandas', link: 'https://github.com/sharonxavi/...',
  results: [['0.84', 'with contract data'], ['0.79', 'without it']], note: 'ROC-AUC on unseen customers. 0.5 is guessing.' },
```

Its bud opens into a flower, and the headings and counts follow.

**When the chest X-ray model is trained**, change its `stage` to `bloom` and put the scores into `more`.

**To hide the photo**, set `portrait: false`.

**When you are no longer looking for work**, change `open` near the top. It is on the last page.

**When you use a skill in a new project**, add the project to that skill in the `proof` list. The Skills section shows where each skill was used, and a skill without a place waits in the small "Not shown here yet" line.

The case studies ("The one it got wrong", "Beaten by a checklist", "Why one stayed shut", "How it is built") are in `src/cases.js`. The words of the two agent sections are in `src/content.js`, below the projects. The words in the other big project sections (COREP, chatbot, chest X-ray) that are not there are in `src/template.js`.

## The CV

The download on the last page is your own file, `public/Sharon-Xavier-Jude-CV.pdf`. To change it, replace that file and keep the name. It is not made from the page's text, so when a job, a project or your grade changes, change it in both places. Set `cv: ''` in the `site` block to hide the button.

## The question box

"Ask this page" is a search, not a chatbot. It finds the line on the page that fits a question best and quotes it word for word, with a link to where it stands. When nothing fits, it says so. It runs in the visitor's browser and sends nothing anywhere.

- `src/lib/ask.js` finds the line: a keyword search, plus the closest of about 2,310 example questions in `src/data/asked.json`.
- `tests/questions.tsv` holds 615 questions with the answers they should get. `npm test` runs them, and so does every build, so a change of text that breaks an answer is caught.
- After you change the text, ask a few questions on the page. To teach it a new one, add the question to the right line in `asked.json` and to the test list.
- How good is it? In the last fresh test, an AI tester wrote 120 questions without seeing the examples. The box gave the right line or rightly refused 86 times (72%). Eleven of the misses were a crash on the two new agents, since fixed, and the other misses were added to the examples. It has not had a fresh test since. When it is unsure, it says "The closest line".

## Put it online

```
npm run build
```

This writes the finished site into `dist`. GitHub Pages serves the `gh-pages` branch, which holds only the contents of that folder; `main` holds the source. To update the live site, build and put the new contents of `dist` on `gh-pages`.

If the web address changes, change `url` in `src/content.js` and build again. Link previews on LinkedIn and WhatsApp need the full address to show the picture (`public/share.jpg`).

## Good to know

- Visitors who ask their device for less motion get a calm version with the same content. It also appears when scripts or 3D graphics are not available, and in very low windows, such as a phone turned on its side.
- The drawing quality adjusts itself to the speed of the device.
- Every version of the page has all the text: the calm one too, and the one without scripts.
- The chatbot's haiku is a recorded reply (`src/data/phi3-reply.json`), and the search bars in the COREP section are real scores (`src/data`).
- The invoice is one of the invoice agent's own made-up practice invoices, with the result it gave. The stalks in the data detective section are real daily sales from one of its practice cases (`src/data/detective-case.json`). They come from the public data set Online Retail II (D. Chen, CC BY 4.0), so keep the credit that stands beside them.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/scenes` | one file per section of the page |
| `src/mods` | the smaller drawings: lungs, growth rings, one per smaller project, and roots for planned ones |
| `src/flower` | the 3D flower, leaves and stems |
| `src/lib` | scrolling, type fitting and helpers |
| `src/styles` | the styles |
| `src/data` | recorded results and the example questions |
| `scripts`, `tests` | the question test |
| `public` | photo, CV, icon and link preview picture |

Built with [three.js](https://threejs.org) and [Lenis](https://github.com/darkroomengineering/lenis) (MIT licence). Typefaces: Archivo and Martian Mono (SIL Open Font Licence).
