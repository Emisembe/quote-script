# AfroKauf Find a Doc

One Google Doc with clickable links to every AfroKauf file in Google Drive.

**The rule:** every time we add or change a file, we update Find a Doc.
Nothing is deleted. The old Find a Doc moves to the "Old versions" folder.

- Folder (bookmark this): `00 AfroKauf Find a Doc (start here)` in the AfroKauf Drive folder, id `1A-zVsE3VMLQ-K1vi8YWckldXz0gU6Pgd`
- Old versions folder id: `1WwguR-0uNEGkLrhUURVJ9WzmtjvV4n9Q`

## How to update
1. Search Drive for the new or changed files and add them to `drive_inventory.json`.
2. Add a row for them in `build_find_a_doc.py` (the script stops if a title is missing).
3. `python3 build_find_a_doc.py` writes `finder.html`. Encode non-ASCII as HTML entities before upload.
4. Upload as `text/html` (it becomes a Google Doc) into the folder, named
   `AfroKauf Find a Doc – where everything is (updated <date>)`, and star it.
5. Move the previous version to "Old versions", put "OLD –" in front of its name and unstar it. Do not trash it.

The Drive connector cannot change the text of an existing doc, which is why we upload a new one each time.
