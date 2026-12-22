# High-resolution chart export (Google Sheets / Apps Script)

## What it is, in plain words

Google Sheets draws charts sharply on screen, but its own **chart menu → Download → PNG** saves exactly the chart's
on-screen size (often about 600 × 400 pixels), which looks soft on a big screen, in print or in slides. No script can
change that built-in download. **SVG or PDF** from the same menu stay sharp at any size and are the best choice for one
chart in a document.

This feature is a **separate menu item** that saves **every chart at 2× size** (for example 1,200 × 800 pixels), with
all text, numbers and line widths scaled up too, so the layout looks identical but sharper. The PNG files go into a
dated folder in the user's Google Drive, named by tab and chart title.

## How to build it

1. **One chart helper with a scale.** Build every chart through one function (`chart_(sh, spec)` in
   `example/Code.gs`). Give it a `scale` option (default 1) that multiplies the width, the height and every font size:
   `titleTextStyle`, `subtitleTextStyle`, legend `textStyle`, axis `textStyle`, the series `dataLabelTextStyle`, and
   `pointSize`/`lineWidth` where used. Keep chart specs re-creatable, so an export can draw the same chart again at scale 2.
   Prefer this to `chart.modify()`: options you did not set yourself cannot be read back reliably, so scaling them is guesswork.
2. **A hidden export tab.** Create (or clear) a hidden tab such as `_Export`. For each chart spec, insert the chart at
   `scale: 2` on that tab, take `chart.getAs('image/png')`, name the blob `<Tab> - <title>.png` (strip characters that
   are not allowed in file names, and cut the name at about 120 characters), and save it with
   `folder.createFile(blob)`. Then remove the temporary chart. Live charts must read the same data ranges, so on the
   export tab point the ranges at the original sheet (`otherSheet.getRange(...)` works in `addRange`).
3. **The folder.** `DriveApp.createFolder('<App name> charts ' + yyyy-MM-dd HH:mm)`, then give the user its URL in a
   dialog (`ui.alert` with the folder name and `folder.getUrl()`).
4. **Permissions.** `DriveApp` needs the Drive scope, so the first run shows Google's authorisation prompt; say so in
   the menu item's help text. If `appsscript.json` lists `oauthScopes`, add
   `https://www.googleapis.com/auth/drive.file` (enough for files the script creates).
5. **Time limit.** Google stops a script after 6 minutes. About 40 charts usually take 1–2 minutes; for more, export
   tab by tab (a submenu or a picker), or use the staged-run pattern (save the position in DocumentProperties and
   continue from a time-based trigger).
6. **Menu and help.** Add "Charts: save all charts as high-resolution images (Drive)", a Guide/FAQ entry that
   explains the difference from Download → PNG, and a Health_Check or audit note if the export tab is left behind.
7. **Tests.** In the Node mock, give built charts a `getAs()` that returns a fake blob with the chart's options, and
   a fake `DriveApp` that records created files. Assert: one file per chart, width and height doubled, every font size
   doubled, the temporary charts and the hidden tab cleaned up, and the folder URL shown to the user.

## Prompt to reuse in another project

```
In my Google Sheets app (Apps Script), add a menu item "Charts: save all charts as high-resolution images".
It must not change Google's own Download menu. When I click it:
- For every chart in the workbook, draw a temporary copy at 2× the size, with all fonts, data labels and
  point/line sizes scaled ×2, so it looks identical but sharper.
- Save each copy as a PNG with chart.getAs('image/png') into a new Drive folder named
  "<workbook name> charts <date and time>", file name "<tab> - <chart title>.png".
- Remove the temporary charts (use a hidden _Export tab) and show me a message with the folder link.
- Build charts through one helper with a scale option rather than reading options back with chart.modify().
- Respect the 6-minute limit (split by tab or continue from a trigger if there are many charts).
- Explain on the Guide/FAQ that SVG or PDF from the chart menu is the sharpest option for a single chart, and that
  this button is for exporting all charts at once.
- Ask for the Drive permission only when the button is first used, and tell me it will be asked.
- Add tests for it with a mock of the Apps Script services, run them, and tell me what was tested and what can only
  be confirmed in my real sheet.
```
