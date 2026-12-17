# Tests (Node, no Google account needed)

`harness.js` simulates the Google Sheets objects the script uses and runs the real `Code.gs`.

    node tests/workflows.js   # build, fetch, Data Library, discrimination, formula and chart summary
    node tests/charts.js      # every chart rule: subtitle, years, labels, legend, headroom, overlap, credit
    node tests/scoring.js     # scoring adjustments (writes tests/dump.json for a formula-engine check)

The simulator does not calculate formulas; formula results are checked separately with a formula engine.
A real Google Sheet is the one thing these tests cannot replace.
