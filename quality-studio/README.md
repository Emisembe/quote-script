# Enterprise Quality Management & Planning Studio

A single-file, browser-based workspace covering the **Seven Basic QC Tools**, the
**Seven Management and Planning Tools** and a **Project Planning and Documentation** module
(project plan, job descriptions, flowcharts), with three example scenarios, four languages,
JSON save/restore and printable reports.

## Files

| File | Use |
| --- | --- |
| `index.html` | The application. Loads Tailwind CSS and Chart.js from CDNs, so it needs internet on first open. |
| `index.offline.html` | Identical app with Tailwind (compiled) and Chart.js embedded. Runs with no network connection. |
| `build-offline.sh` | Regenerates `index.offline.html` from `index.html` after edits (needs Node.js and npm). |
| `QualityStudio.apk` | Android app (Android 8.0 or newer). Install it on a phone or tablet; it works fully offline. |
| `android/` | Source of the Android app. It shows `index.offline.html` and adds saving, opening and printing files. |

Open either HTML file directly in Chrome, Edge, Firefox or Safari. No server is needed.

## What is included

**Module 1: Seven Basic QC Tools**
1. Cause-and-Effect (Fishbone) diagram across the 6M categories, with root-cause flagging
2. Check sheet: tally grid per machine/unit and shift, operators per shift, totals and shares
3. Control chart (Individuals): CL/UCL/LCL from moving range or standard deviation; Western Electric rules 1-3 flagged with callouts
4. Histogram: raw or frequency data, normal fit, Cp, Cpk, expected and observed out-of-spec
5. Pareto chart: auto-sorted, cumulative %, adjustable threshold, vital-few highlighting
6. Scatter diagram: Pearson r, R squared, least-squares trendline
7. Stratification viewer: slices check sheet or control chart data by machine, shift or operator

**Module 2: Seven Management and Planning Tools**
1. Affinity diagram (KJ): sticky notes, drag-and-drop grouping, parking lot
2. Interrelationship digraph: click matrix, in/out tallies, key driver and key outcome
3. Tree diagram: goal to objective to strategy to action, rendered as a diagram
4. Matrix diagram (L-shaped): Strong/Moderate/Weak (9/3/1), weighted totals, coverage gaps
5. Prioritization matrix: weighted criteria scoring and automatic ranking
6. PDPC: phases, what-if risks, countermeasures marked feasible or impractical
7. Arrow diagram: CPM or PERT, ES/EF/LS/LF, float, critical path, network and Gantt views, on-time probability

**Module 3: Project Planning and Documentation**
1. Project plan: charter (sponsor, goal, scope, deliverables), tasks with owners, dates, status and progress, milestones, team, and a dated timeline with a Today line. Progress is compared with where the plan should be today. Tasks can be imported from the arrow diagram.
2. Job descriptions: purpose, responsibilities, qualifications, skills and success measures, with a live print preview, completeness check and templates (Quality Manager, Quality Engineer, Project Manager, Process Improvement Specialist).
3. Flowchart: steps, decisions with Yes/No paths, documents, waits and swimlanes per role. The chart is drawn automatically and hand-offs, rework loops and broken paths are highlighted.

**Plain-language guides**: every tool opens with a guide (what it shows, when to use it, how to read it,
what to do next, key terms), every chart has a one-line reading tip, and every result is explained in a
"What this means" box. The printed report repeats the reading tip under each tool.

**Practical examples**: below each guide, a second box shows how the tool is used in real life:
- the question the tool answers,
- eight short uses in different kinds of work (farm, shop, restaurant, school, office, hospital,
  factory, software, household and more),
- a worked example on a small chicken farm (the same farm in every tool),
- a worked example in a larger organization (for example a car parts factory, a hospital or a bank),
- numbered rules for interpreting your own results.

The Overview page starts with "Pick the question you want answered": each question opens the tool
that answers it. When you print a single tool, the interpretation rules are printed with it.

The use cards can be tapped: each one opens a longer explanation of how to set the tool up in that kind
of work and what the result tells you. A third worked example shows a service business (for example a
cafe, a garage, a gym or a travel agency).

**Theories, methods and common mistakes**: a third box under each tool lists the theories behind it
(79 in total, such as the 80/20 rule, Cp and Cpk, Six Sigma, correlation versus causation, the Simpson
paradox, the Kano model, systems thinking, FMEA, the critical path method, PERT, Lean, the theory of
constraints), the four most common mistakes, how much data you need, and buttons that open the
logical next tools.

**What to do about this result**: below the "What this means" box, every tool shows advice that
changes with your own data. It warns when there is too little data to trust the result, points out what
stands out (for example a single point outside the control limits, a flat Pareto chart, a group in the
stratification that differs by more than 1 sigma, or a deadline with a low chance of being met), and
says what to do and which tool to use next. The advice and the common mistakes are printed in the report.

**Learning centre** (tab next to Module 3): a five-step problem-solving roadmap (DMAIC, matched to
Plan-Do-Check-Act) with the questions to ask, the tools for each step, a chicken-farm example and a
"you are done when" check; a searchable library of all theories and methods; and a searchable glossary
of the key terms from all tools.

**Phones and tablets**: the layout was checked at seven screen sizes from 320 px wide phones to
landscape tablets, with normal and enlarged text. Nothing scrolls sideways, and on touch screens every
button, field and tab is at least 44 px tall so it is easy to tap.

**Languages**: English, German (Deutsch), French (Francais) and Spanish (Espanol), chosen in the header.
The whole interface, the guides, results, charts and reports switch language; numbers and dates follow
the language too. Your own text and the example data stay as typed. To add a language, add it to
`LANGS`/`LANG_ORDER` and add one column to `I18N_ROWS` in `index.html`.

**Workspace features**: scenario switcher (Manufacturing, SaaS, Healthcare, Blank) with undo,
automatic local save, JSON export/import with validation, and "Generate Report", which compiles
every tool with data into an A4 summary. Print it, or choose "Save as PDF" in the print dialog.

## Printing charts

- **Any single chart or diagram**: every chart and diagram has **PNG** (downloads a high-resolution
  image for slides or email) and **Print** (prints it alone on a landscape A4 page with its key metrics).
- **One tool**: the **Print tool** button at the top of each tool prints that tool's results, charts and tables.
- **Report contents**: in the report preview, the **Contents** menu switches between the full executive
  report, charts and diagrams only, Module 1 only, Module 2 only, or any single tool.

## Adapting it to your situation

Everything is editable; the presets are only starting points.

- Start from **Blank workspace**, or edit a preset and rename it in the project bar (initiative, problem
  statement, owner, focus, period).
- **Fishbone**: choose a category framework (6M manufacturing, 8P service and marketing, 4S service,
  IT and software, healthcare), then rename, add (up to 8) or remove categories.
- **Check sheet**: under "Customize labels", rename what is counted, the unit, the time period and the
  person (for example: Error type, Cluster, Rotation, Engineer). The control chart and stratification
  views use the same labels.
- **Tree diagram**: rename the five levels (for example: Vision, Pillar, Initiative, Project, Step).
- **Matrix diagram**: change the Strong / Moderate / Weak scores (for example 5 / 3 / 1).
- **Save as scenario** stores the current workspace under your own name in the scenario list
  (in this browser). Use **Export JSON** to move it to another computer or share it.

## Android app

`QualityStudio.apk` is the same studio as an installable Android app. It needs no internet and no
permissions.

**Install:** copy the APK to the phone (or download it there), open it, and allow installing from this
source when Android asks. Updates install over the old version and keep your saved work, as long as
they are signed with the same key.

**What the app adds to the web version:**
- **Saving files:** PNG images and JSON exports open the Android "Save to" screen, so you can pick
  Downloads, Google Drive or another folder.
- **Opening files:** Import JSON opens the Android file picker.
- **Printing:** Print and "Print tool" open the Android print screen. Choose "Save as PDF" to make a PDF.
- **Saving your work:** it saves automatically on the device, also when you switch apps. Your work is
  included in Android's device backup.
- **Back button:** it closes the print preview first, then leaves the app.

On a phone, drag and drop of notes in the affinity diagram is replaced by the "Move to" menu on each
note. Charts and tables scroll sideways where they are wider than the screen.

**Rebuilding the APK** after changing `index.html`:
1. Run `./build-offline.sh` to refresh `index.offline.html`.
2. In `android/`, run `./gradlew assembleRelease` with the Android SDK installed (Android Studio
   includes it). The build copies `index.offline.html` into the app automatically.
3. To sign with your release key, create `android/keystore.properties` with `storeFile`,
   `storePassword`, `keyAlias` and `keyPassword`. Never commit this file or the key. Without it, the APK
   is signed with the computer's debug key: that installs, but cannot update a version signed with the
   release key.
