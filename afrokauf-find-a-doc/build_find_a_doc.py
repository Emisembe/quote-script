import json, html, sys
d=json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'drive_inventory.json')))
files=d['files']
files.append({'id':'10mQ6kzXnaT0y7uueqSHJiz3YlnWKQKfPEsWlVB3ATvI','title':'AfroKauf Launch – invitation texts (email and WhatsApp)','mimeType':'application/vnd.google-apps.document','modifiedTime':'2026-12-24'})
F={ # folders
 'root':'13_drGEe_7vfWfbaXW4KXu63UNGa_7nX0','finder':'1A-zVsE3VMLQ-K1vi8YWckldXz0gU6Pgd',
 '01':'1RetlJu7N_EuGoTXWX2MdhiFhYpNBBmc2','02':'1w8eYYJkRticGBVlntSec8NTpX4HVi8JD','03':'1OTSEzfIXSYI1FXT0GiDOkqJR70HiZjTR',
 '04':'1HVgakcYB_vixfBrmXKkefhqBL9yBDjtS','05':'1ynQc9l9dwFT7umdY0QCuDdO45FlRiPFP','06':'1mdRai0YjA4S-sJ64M8mbkbAgK6mDkkzs',
 '07':'1KX7AH26VYSR6prAhiwnuGhoVp_yHYqnl','08':'1fGNpNR4Dl2TPlJDahwV3-GB5qcGMfKKR','09':'1G7Yx1lnb6MO3f-PuG9a0ogn7Lqk1w_Tw',
 '10b':'1rNTmYRaGEE9WOOF9cJXL0eY6C8atbWvd','10l':'121bbUU1MRzPXOWfPK9pPPZX3grzdfzgR','11':'1Xdk1WwSxyDCwstl7iV5LOh9bwfkcZmUn',
 '12':'17Okwj77r15KZbJNqheFNTjeVY84tQ9CM','13':'1hDyRChTlDBWX0ytmjMOEzLEgI4YROZ2K','14':'1vtDcykhGZIEE-rqNfo9-59U72lzRNBmw',
 '15':'19Hjn7YhvXgvW52nVhB8Zh31SXfIvzqci','16':'1lxXvaz8klDhK8th0w7aaiQcvqQEcDSSm','17':'1OB4yuWYmZIhXzS4_GKi6N2quy1Ov_8-G',
 'posters':'19IMl38S3re5oiN2ad2Y_j2PltulRcBOE','xmas':'1MIX_O2R-bkpFrKrV6hYhoQlYLcWJZnrL','android':'1e263aua4GtZX5zpBWQXDocrUTJ0OLU9F','signup':'1jdWtRwOSACE1bin1xsJ_5x9zeaTQZISe',
 'favicons':'1NOd8QMTEV1pjbshIzr46Dgb2AWzGE2KJ','orgdeck':'1QLar2jdtDRjGfzom71Jz2CecJPX0aUYi','orgagr':'1zu4wMtED6MX4KZjfXXSMCylz9e22EZfs',
 'camlib':'1rDAQ4caaxXc6Texr3Vd0p_l6ESsQN1Io','films':'1r4xlZOULDN85cmHvckIqldNbo1Wm5Esv','fbcovers':'1f7OWx_Q8_PvSepjDYm9f9zGjhKM6sH6n'}
used=set()
def url(f):
    m=f['mimeType']; i=f['id']
    if m.endswith('.document'): return f'https://docs.google.com/document/d/{i}/edit'
    if m.endswith('.presentation'): return f'https://docs.google.com/presentation/d/{i}/edit'
    if m.endswith('.spreadsheet'): return f'https://docs.google.com/spreadsheets/d/{i}/edit'
    if m.endswith('.vid'): return f'https://docs.google.com/videos/d/{i}/edit'
    if m.endswith('.folder'): return f'https://drive.google.com/drive/folders/{i}'
    return f'https://drive.google.com/file/d/{i}/view'
def L(title, text=None, kind=None):
    c=[f for f in files if f['title']==title and (kind is None or f['mimeType'].endswith(kind))]
    if not c: sys.exit('MISSING: '+title+' '+str(kind))
    f=sorted(c,key=lambda f:f['modifiedTime'])[-1]; used.add(f['id'])
    return f'<a href="{url(f)}">{html.escape(text or title)}</a>'
def FL(key,text): return f'<a href="https://drive.google.com/drive/folders/{F[key]}">{html.escape(text)}</a>'
def langs(fmt, kind=None, names=('English','Deutsch','Français')):
    return ' · '.join(L(fmt.format(n), {'English':'EN','Deutsch':'DE','Français':'FR'}[n], kind) for n in names)
G='#0E4D3A'
def h2(t): return f'<h2 style="color:{G}">{t}</h2>'
def table(rows):
    s=f'<table style="border-collapse:collapse;width:100%"><tr>'+''.join(f'<th style="background:{G};color:#fff;text-align:left;padding:4px;border:1px solid #ccc">{h}</th>' for h in ('What','Open','Note'))+'</tr>'
    for r in rows:
        s+='<tr>'+''.join(f'<td style="padding:4px;border:1px solid #ccc;vertical-align:top">{c}</td>' for c in r)+'</tr>'
    return s+'</table>'
P=[]
P.append(f'<h1 style="color:{G}">AfroKauf Find a Doc – where everything is</h1>')
P.append('<p><b>Updated:</b> 31 December 2026 (NEW: film 6 version 4 for future members: our own brand, for our community and for Europe). Click any blue link to open the file.</p>')
P.append(f'<p><b>How this doc stays up to date:</b> every time we change or add something, I make a new Find a Doc. The old one is not deleted: it moves to the "Old versions" folder inside. So the link to this doc can change, but the folder {FL("finder","00 AfroKauf Find a Doc (start here)")} always has the newest one on top. Bookmark that folder.</p>')
P.append(f'<p><b>Main folder:</b> {FL("root","AfroKauf (everything)")} &nbsp;·&nbsp; <b>Market map:</b> <a href="https://claude.ai/artifact/FUvVTVusPbZ4E45yHsfe37">AfroKauf Market Map</a> &nbsp;·&nbsp; <b>Code:</b> <a href="https://github.com/emisembe/quote-script/tree/claude/vibrant-faraday-5zgzq9">GitHub</a></p>')
P.append('<p><b>Contents:</b> 1 Live show · 2 Talk to shops (pitch and vision) · 3 Market data and map · 4 Events and tickets · 5 Shop Manager and app · 6 Website · 7 Brand and Inkscape · 8 Video and streaming · 9 Older versions · 10 Open points</p>')

# 1 live show
P.append(h2('1. Live show (online launch)'))
P.append('<p style="background:#FBF6EE;padding:6px"><b>Planned:</b> Sunday, 27 December 2026, 6 pm German time, about 60 minutes. <b>Still to confirm</b> (see section 10).</p>')
P.append('<p><b>On the day, open these, in this order:</b></p><ol>'
 f'<li>The launch deck in your language: {langs("AfroKauf Launch Deck v4 ({})","presentation")}</li>'
 f'<li>Your speaker script on a second screen or phone: {langs("AfroKauf Launch Script v4 ({})")}</li>'
 f'<li>The streaming guide: {L("AfroKauf Live - Streaming guide (XSplit and TikTok)")}</li>'
 f'<li>The break screen and news bar (folder {FL("11","11 Live streaming")})</li>'
 f'<li>The market map, if you want to show your city live: <a href="https://claude.ai/artifact/FUvVTVusPbZ4E45yHsfe37">AfroKauf Market Map</a></li></ol>')
pa=lambda lang,fmt: L(fmt.format(lang[0],lang[1]),lang[2])
P.append(table([
 ['Launch deck v4 (28 slides, Google Slides)', langs('AfroKauf Launch Deck v4 ({})','presentation'), 'The main deck for the show.'],
 ['Speaker script v4', langs('AfroKauf Launch Script v4 ({})'), 'What to say on each slide and click.'],
 ['Launch deck v4 as PDF', langs('AfroKauf Launch Deck v4 ({}).pdf'), 'Attach this to emails and WhatsApp.'],
 ['Video deck (for "Turn into video")', ' · '.join([L('AfroKauf Launch Video Deck (English) – for Turn into video','EN'),L('AfroKauf Launch Video Deck (Deutsch) – für In Video umwandeln','DE'),L('AfroKauf Launch Video Deck (Français) – pour la vidéo','FR')]), 'Use this one for Google Vids.'],
 ['Google Vids made from the deck', L('AfroKauf Launch Deck v4 (English)','Launch Deck v4 video (EN)','vid'), 'Made with "Turn into video". Check it before you share it.'],
 ['<b>Christmas announcement (send today, 24 Dec)</b>', L('AfroKauf Launch – Christmas announcement and reminders (WhatsApp EN-DE-FR)','WhatsApp texts EN · DE · FR + reminders'), '"I am launching something new." Poster + text today. Reminder Sunday morning. Meet link at 5 pm to everyone who said yes.'],
 ['<b>Christmas poster for WhatsApp</b>', ' · '.join(L(f'AfroKauf Christmas Launch Poster WhatsApp-Instagram – {n} (2160x2700).png',c) for n,c in (('English','EN'),('Deutsch','DE'),('Français','FR')))+'<br>'+FL('xmas','Christmas posters folder'), 'Snowflakes, stars and lights. Send this one today.'],
 ['Christmas poster A4 (print)', 'PDF: '+' · '.join(L(f'AfroKauf Christmas Launch Poster A4 – {n}',c) for n,c in (('English (print).pdf','EN'),('Deutsch (Druck).pdf','DE'),('Français (impression).pdf','FR')))+'<br>PNG: '+' · '.join(L(f'AfroKauf Christmas Launch Poster A4 – {n}',c) for n,c in (('English (print, 300 dpi).png','EN'),('Deutsch (Druck, 300 dpi).png','DE'),('Français (impression, 300 dpi).png','FR'))), ''],
 ['Christmas poster Inkscape files', 'A4: '+' · '.join(L(f'AfroKauf Christmas Launch Poster A4 – {n} – INKSCAPE PROJECT.svg',c) for n,c in (('English','EN'),('Deutsch','DE'),('Français','FR')))+'<br>Social: '+' · '.join(L(f'AfroKauf Christmas Launch Poster WhatsApp-Instagram – {n} – INKSCAPE PROJECT.svg',c) for n,c in (('English','EN'),('Deutsch','DE'),('Français','FR'))), 'The decoration is its own group, "Christmas decoration". Hide it to get the normal poster.'],
 ['<b>After the live: follow-up (NEW)</b>', L('AfroKauf Verbund – follow-up after the live, 20 attendees (WhatsApp EN-DE-FR)','Open (EN · DE · FR)'), 'A: for the 20 who came. B: for everyone else (contact, feedback, call). Status caption and tips inside.'],
 ['<b>After the live: follow-up email</b>', 'In your Gmail <b>Drafts</b>: "20 shop owners came on Sunday – I saved the video for you"', 'Paste the video link where it says [PASTE THE VIDEO LINK HERE]. Put contacts in BCC.'],
 ['<b>Team plan: who we need (NEW)</b>', L('AfroKauf Verbund – Team plan: who we need (roles, order, how to find them)','Open'), '6 roles incl. marketing and production, order, how to choose, where to find people.'],
 ['<b>Job titles and job descriptions (NEW)</b>', L('AfroKauf Verbund – job titles and job descriptions (6 roles)','Open'), 'Professional titles (now, German, big organisations) and a full job description for each of the 6 roles.'],
 ['<b>Message 2: recruiting v2</b>', L('AfroKauf Verbund – recruiting message v2: join the team, with job titles (WhatsApp EN-DE-FR)','Open (EN · DE · FR)'), 'With the job titles. Send 1–2 days after the follow-up.'],
 ['<b>Message 2: recruiting email</b>', 'In your Gmail <b>Drafts</b>: "AfroKauf Verbund is building its team – which role fits you?"', 'With the job titles. Put contacts in BCC. Do not send the older draft "…needs people – maybe you?".'],
 ['<b>5 cinematic films (ElevenLabs, NEW: film 6 for members)</b>', ' · '.join([L('AfroKauf Film 1 – Members – Every shop keeps its own key (62 sec, 720p).mp4','1 Members'),L('AfroKauf Film 2 – Team – Pull up a chair (60 sec, 720p).mp4','2 Team'),L('AfroKauf Film 3 – 10 Principles – Ten sticks, one bundle (88 sec, 720p).mp4','3 Ten principles')])+'<br>Film 4 Komm rein: '+L('AfroKauf Film 4 v2 – Komm rein. Probier Afrika. (Deutsch, für Deutsche, 2 min, 720p).mp4','Deutsch')+' · '+L('AfroKauf Film 4 v2 – Come in. Taste Africa. (English, for Europeans, 2 min, 720p).mp4','English')+'<br>Film 6 for members: '+L('AfroKauf Film 6 v4 – The market is already here. Let us organise it. (for members, English, own brand for Europe, 3.8 min, 720p).mp4','The market is already here (English)')+'<br>'+L('AfroKauf Cinematic Films – scripts, shots and how we made them (English, with film 6 v4 own brand for Europe)','Scripts and shots')+' · '+FL('films','Films folder (voiceovers and music too)'), 'Film 1 for shop owners, film 2 to find the team, film 3 explains the 10 Unity Principles. Film 4 (2 minutes) is the advert for German and European customers: Kenyan tea, Ethiopian coffee, hibiscus, plantain, Penja pepper from Cameroon, shea butter, jollof from Senegal, Ghana and Nigeria, suya, injera, African food at the Christmas market, and many countries. Film 6 (3.8 minutes, steady voice) convinces shop owners to become members: the Eurostat market (2.3 billion euros a year), the four big groups (88 %), how 21 grocers in 1898 became EDEKA, the projections (estimates, not promises), the three steps, and the future: our own brand, first for our community and then for Europe (ginger tea, ginger porridge, chapati, samosa; German bakeries take 18 billion euros a year; one shared brand costs each shop less; Europe only opens if we are organised). Voices: Steven, and Taron for German. The sharp 1080p copies were sent to you in the chat.'],
 ['<b>Video scripts: template + 7 scripts (NEW)</b>', L('AfroKauf Video Scripts – template and 7 ready scripts (English)','Open'), 'Thank you, recruiting, what is AfroKauf, buying step by step, market numbers, founder story, your questions. Posting plan and filming tips inside.'],
 ['<b>Video script: Why we must organise</b>', L('AfroKauf Video Script v2 – Why we must organise (70 sec, English)','Open v2 (70 sec, English)'), 'Short phone video for WhatsApp status, Instagram, TikTok. No "fighting", no launch date, so it works any day. Filming tips inside.'],
 ['<b>Christmas email</b>', 'In your Gmail <b>Drafts</b>: "Merry Christmas – I\'m launching something new for our shops"', 'Christmas poster inside, A4 PDF attached. Put contacts in BCC. Don\'t send the older draft "…and an invitation for Sunday".'],
 ['Invitation texts (first version)', L('AfroKauf Launch – invitation texts (email and WhatsApp)','Email and WhatsApp texts'), 'Email, WhatsApp message, voice note, how to send.'],
 ['Posters (all)', FL('posters','AfroKauf Launch Posters folder'), 'Print, social and Inkscape files in EN, DE, FR.'],
 ['Poster A4 for printing (PDF)', ' · '.join([L('AfroKauf Launch Poster A4 – English (print).pdf','EN'),L('AfroKauf Launch Poster A4 – Deutsch (Druck).pdf','DE'),L('AfroKauf Launch Poster A4 – Français (impression).pdf','FR')]), 'Send this to the print shop.'],
 ['Poster A4 picture (300 dpi PNG)', ' · '.join([L('AfroKauf Launch Poster A4 – English (print, 300 dpi).png','EN'),L('AfroKauf Launch Poster A4 – Deutsch (Druck, 300 dpi).png','DE'),L('AfroKauf Launch Poster A4 – Français (impression, 300 dpi).png','FR')]), 'For printing at home.'],
 ['Poster for WhatsApp and Instagram', ' · '.join(L(f'AfroKauf Launch Poster WhatsApp-Instagram – {n} (2160x2700).png',c) for n,c in (('English','EN'),('Deutsch','DE'),('Français','FR'))), 'Send this as the picture with the WhatsApp text.'],
 ['Poster Inkscape files (edit anytime)', 'A4: '+' · '.join(L(f'AfroKauf Launch Poster A4 – {n} – INKSCAPE PROJECT.svg',c) for n,c in (('English','EN'),('Deutsch','DE'),('Français','FR')))+'<br>Social: '+' · '.join(L(f'AfroKauf Launch Poster WhatsApp-Instagram – {n} – INKSCAPE PROJECT.svg',c) for n,c in (('English','EN'),('Deutsch','DE'),('Français','FR'))), 'Open in Inkscape. Text labelled "EDIT:" is safe to change. Install the fonts first (folder 08 Fonts).'],
]))
P.append('<p><b>Short checklist</b></p><ul>'
 '<li>24 Dec (today): send the Christmas poster with the announcement text on WhatsApp, then the email. Create the Google Meet link.</li>'
 '<li>The day before: test the stream and the Meet link with one friend. Click through the whole deck once with the script.</li>'
 '<li>One hour before: open everything in the list above. Charge the phone. Put the break screen on.</li>'
 '<li>After the show: send a thank-you message with the founding member badge and the sign-up sheet (section 2).</li></ul>')

# 2
P.append(h2('2. Talk to shops (pitch and vision)'))
P.append(table([
 ['Vision deck with advisory slide (newest)', ' · '.join([L('AfroKauf Vision (English) – with advisory slide, Dec 2026','EN'),L('AfroKauf Vision (Deutsch) – mit Beratungsfolie, Dez. 2026','DE'),L('AfroKauf Vision (Français) – avec la diapositive conseil, déc. 2026','FR')]), 'For one-to-one meetings with shop owners.'],
 ['Vision deck speaker script', ' · '.join([L('AfroKauf Vision deck – speaker script (English)','EN'),L('AfroKauf Visions-Präsentation – Sprechertext (Deutsch)','DE'),L('AfroKauf Présentation vision – texte de l’orateur (Français)','FR')]), ''],
 ['Pitch v2 (with app screenshots)', ' · '.join([L('AfroKauf Pitch v2 (English) – December 2026, with screenshots','EN','presentation'),L('AfroKauf Pitch v2 (Deutsch) – Dezember 2026, mit Bildschirmfotos','DE'),L('AfroKauf Pitch v2 (Français) – décembre 2026, avec captures d’écran','FR')]), 'For partners and suppliers.'],
 ['Pitch v2 speaker script', ' · '.join([L('AfroKauf Pitch v2 – speaker script (English)','EN'),L('AfroKauf Pitch v2 – Sprechertext (Deutsch)','DE'),L('AfroKauf Pitch v2 – texte de l’orateur (Français)','FR')]), ''],
 ['Advisory slide (to import into other decks)', ' · '.join([L('AfroKauf advisory slide (English) – to import','EN'),L('AfroKauf advisory slide (Deutsch) – to import','DE'),L('AfroKauf advisory slide (Français) – to import','FR')]), ''],
 ['Founder profile', ' · '.join([L('AfroKauf – Founder profile – Murdock Emisembe (English)','EN'),L('AfroKauf – Gründerprofil – Murdock Emisembe (Deutsch)','DE'),L('AfroKauf – Profil du fondateur – Murdock Emisembe (Français)','FR')]), ''],
 ['Business concept, phased plan and team', L('AfroKauf Verbund - Business concept, phased plan and team','Open'), ''],
 ['Founding circle sign-up sheet', ' · '.join([L('AfroKauf – Founding circle sign-up sheet (English)','EN'),L('AfroKauf – Gründungskreis Anmeldebogen (Deutsch)','DE'),L('AfroKauf – Fiche d’inscription cercle des fondateurs (Français)','FR')]), 'Send after the launch.'],
 ['Founding member badge', ' · '.join([L('AfroKauf - Founding member badge (English).png','EN'),L('AfroKauf - Gründungsmitglied Siegel (Deutsch).png','DE'),L('AfroKauf - Badge membre fondateur (Français).png','FR')]), 'Reward for people who sign up.'],
 ['Unity Principles (deck, script, text)', FL('15','15 Unity Principles folder')+'<br>Deck: '+' · '.join([L('AfroKauf Unity Principles (English)','EN','presentation'),L('AfroKauf Einheitsprinzipien (Deutsch)','DE','presentation'),L("AfroKauf Principes d'unité (Français)",'FR','presentation')])+'<br>Script: '+' · '.join([L('AfroKauf Unity Principles - speaker script (English)','EN'),L('AfroKauf Einheitsprinzipien - Sprechertext (Deutsch)','DE'),L("AfroKauf Principes d'unité - texte de l'orateur (Français)",'FR')])+'<br>Text: '+' · '.join([L('AfroKauf Verbund - Our Unity Principles (English)','EN'),L('AfroKauf Verbund - Unsere Einheitsprinzipien (Deutsch)','DE'),L('AfroKauf Verbund - Nos principes d\'unité (Français)','FR')]), 'The rules we agree on as a network.'],
 ['Shop leads', L('AfroKauf shop leads – Hessen','Shop leads – Hessen (sheet)'), 'Shops to contact.'],
 ['Letters by post (mail merge)', L('Afro Kauf - Mail and Post Merge Data','Address data (sheet)')+' · '+L('Afro Kauf - Postal Mail Merge Letter Template','Letter template'), ''],
]))
# 3
P.append(h2('3. Market data and the market map'))
P.append(table([
 ['Market map (live page)', '<a href="https://claude.ai/artifact/FUvVTVusPbZ4E45yHsfe37">AfroKauf Market Map</a>', 'Shops, primary market and white spots per district. You can change the numbers and paste your shop list.'],
 ['Market map – offline version', L('AfroKauf Market Map – offline version v3 (image export) (open in browser).html','Download the HTML file (v3)'), 'Light/dark switch, clear state borders, possible vs there now table (CSV download), and high-resolution image export (PNG up to 6,000 px, SVG for Inkscape). Download it, then double-click to open in your browser. No internet needed. What you save offline stays on that computer and does not change the online map.'],
 ['All market data files', FL('17','17 Market data and advice folder'), ''],
 ['Market Data Sheet code (newest, v1.9.3, NEW)', L('AfroKauf Market Data – Code.gs v1.9.3 charts never overlap, labels never hidden (paste into Apps Script).txt','Code.gs v1.9.3'), 'How to load it: 1. Open the file and copy all of it (Ctrl+A, Ctrl+C). 2. In the sheet: Extensions › Apps Script. 3. Delete the old code, paste, Save. 4. Reload the sheet. 5. AfroKauf Data › Update workbook and wait for Done. Then Get the real data once. New tabs: Sales_Trends, Openings_Closures, World_Food_Prices, Festival_Calendar. Germany_Market charts say the town, the market size and what each bar means; jobs pause before the 6-minute limit; charts never overlap and minus numbers stay readable.'],
 ['Setup guide and advisory handbook', L('AfroKauf Market Data – setup guide and advisory handbook','Open'), 'How to set up the sheet and give advice.'],
 ['Guide v1.2 (newest in Drive)', L('AfroKauf Market Data – Guide v1.2','Open'), 'Guides v1.3 to v1.5 are too big to upload. Still waiting for your choice.'],
 ['Setup guide v1.1 (money home and survey)', L('AfroKauf Market Data – setup guide v1.1 (with money home and survey)','Open'), ''],
 ['Example pictures', ' · '.join([L('AfroKauf Market Data – Dashboard (screenshot).jpg','Dashboard'),L('AfroKauf Market Data v1.2 – Market size example.jpg','Market size'),L('AfroKauf Market Data v1.2 – Household reach example.jpg','Household reach'),L('AfroKauf Market Data v1.2 – Business costs example.jpg','Business costs'),L('AfroKauf Market Data v1.3 – City potential example.jpg','City potential'),L('AfroKauf Market Data v1.4 – Hair example.jpg','Hair')]), 'Good for slides and WhatsApp.'],
]))
# 4
P.append(h2('4. Events and tickets'))
P.append(table([
 ['All event files', FL('16','16 Events and tickets folder'), ''],
 ['Setup guide', L('AfroKauf - Events and tickets (setup guide)','Open'), ''],
 ['Organiser deck "Sell your tickets"', ' · '.join([L('AfroKauf - Sell your tickets (organiser deck, English)','EN','presentation'),L('AfroKauf - Tickets verkaufen (Präsentation für Veranstalter, Deutsch)','DE'),L('AfroKauf - Vendez vos billets (présentation organisateurs, Français)','FR')]), ''],
 ['Organiser speaker script', ' · '.join([L('AfroKauf - Sell your tickets - speaker script (English)','EN'),L('AfroKauf - Tickets verkaufen - Sprechertext (Deutsch)','DE'),L("AfroKauf - Vendez vos billets - texte de l'orateur (Français)",'FR')]), ''],
 ['Organiser agreement', ' · '.join([L('AfroKauf - Organiser agreement (English)','EN'),L('AfroKauf - Vereinbarung für Veranstalter (Deutsch)','DE'),L('AfroKauf - Accord organisateur (Français)','FR')]), 'Have a licensed lawyer check it before people sign.'],
]))
# 5
P.append(h2('5. Shop Manager and the Android app'))
P.append(table([
 ['All Shop Manager files', FL('13','13 Shop Manager (ERP pilot) folder'), 'The Android signing key is also in this folder. It is private. Never share it.'],
 ['Setup and pilot guide', L('AfroKauf Shop Manager and Hub – setup and pilot guide','Open'), ''],
 ['Hub code', L('AfroKauf Hub - Hub.gs.txt','Hub.gs'), 'The central sheet that gets the nightly summaries.'],
 ['Android app guide', L('AfroKauf Shop app for Android – install, connect and build','Install, connect and build'), ''],
 ['Android app (newest, 1.1)', L('AfroKauf-Shop-1.1.apk','AfroKauf-Shop-1.1.apk')+' · '+FL('android','Android app folder'), ''],
 ['Android project (to build the app again)', L('AfroKauf-Shop-Android-project.zip','Project zip'), ''],
]))
# 6
P.append(h2('6. Website'))
P.append(table([
 ['Website files', FL('09','09 Website folder')+' · '+FL('02','02 Guide folder'), ''],
 ['From zero to live', L('AfroKauf website: from zero to live (setup guide)','Open'), 'Start here for the website.'],
 ['How to edit and run everything', L('AfroKauf – How to edit and run everything','Open'), ''],
 ['Homepage sections and the shop', L('AfroKauf – Homepage sections and the shop','Open'), ''],
 ['Shop sign-ups and shop pages', L('AfroKauf – Shop sign-ups and shop pages','Open'), ''],
 ['"Termin buchen" page', L('AfroKauf - Termin buchen page (setup guide)','Open'), ''],
 ['Blogger theme', L('AfroKauf Blogger theme (upload in Blogger).xml','Theme file (.xml)'), 'Upload in Blogger › Theme.'],
 ['Sign-up form files', FL('signup','Sign-up form folder'), ''],
]))
# 7
P.append(h2('7. Brand and Inkscape files'))
P.append(table([
 ['Brand guide', FL('07','07 Brand guide folder')+' · '+L('AfroKauf brand guide.png','Brand guide picture'), 'Colours: green #0E4D3A, gold #E9A23B, clay #C4552D, cream #FBF6EE. Font: Bricolage Grotesque.'],
 ['Logos (PNG and Inkscape)', FL('03','03 Logo folder'), 'Every logo has a PNG and an Inkscape file.'],
 ['Fonts', FL('08','08 Fonts folder'), 'Install these before you open any Inkscape file.'],
 ['Member badge and shop lockup', FL('04','04 Member badge and shop lockup folder'), ''],
 ['Social media sizes (YouTube, LinkedIn, X, Facebook)', FL('05','05 Social media folder'), ''],
 ['Social media profiles and covers', FL('14','14 Social media folder')+' · '+L('AfroKauf - Social media profiles, covers and Inkscape templates','Guide')+' · '+L('AfroKauf - Inkscape templates social media (fonts included).zip','Templates zip')+' · '+L('AfroKauf - Facebook covers Inkscape project files (fonts included).zip','Facebook covers zip'), ''],
 ['Templates (flyer, poster, sticker, story, banner)', FL('06','06 Templates folder'), ''],
 ['Shop branding (sign, labels, stamp card, badges)', FL('10b','10 Shop branding folder'), 'For member shops.'],
 ['Favicons (website tab icon)', FL('favicons','Favicons folder'), ''],
]))
# 8
P.append(h2('8. Video and streaming'))
P.append(table([
 ['Live streaming kit', FL('11','11 Live streaming folder')+' · '+L('AfroKauf Live - Streaming guide (XSplit and TikTok)','Streaming guide'), 'Break screen, news bar and transitions for XSplit and TikTok LIVE.'],
 ['Break screen (open in XSplit as web page)', L('AfroKauf Live - Break screen - desktop 16x9.html','Desktop')+' · '+L('AfroKauf Live - Break screen - mobile 9x16.html','Mobile'), ''],
 ['News bar', L('AfroKauf Live - News Bar - desktop 16x9.html','Desktop')+' · '+L('AfroKauf Live - News Bar - mobile 9x16.html','Mobile'), ''],
 ['Camtasia', FL('12','12 Video (Camtasia) folder')+' · '+L('AfroKauf - Camtasia transitions - how to use','How to use')+' · '+L('AfroKauf - Camtasia Library assets (all 19).zip','Library assets zip'), ''],
 ['Google Vids (videos made from decks)', ' · '.join([L('AfroKauf Vision deck (English) – for potential members','Vision (EN)','vid'),L('AfroKauf Pitch v2 (English) – December 2026, with screenshots','Pitch v2 (EN)','vid'),L('AfroKauf Unity Principles (English)','Unity Principles (EN)','vid'),L('AfroKauf - Sell your tickets (organiser deck, English)','Sell your tickets (EN)','vid')]), 'In My Drive (not in the AfroKauf folder).'],
]))
# 9 older
P.append(h2('9. Older versions (keep for now)'))
P.append('<p>These are replaced by newer files above. We keep them, nothing is deleted. Use the newer ones.</p>'+table([
 ['Vision deck (6 Dec)', ' · '.join([L('AfroKauf Vision deck (English) – for potential members','EN','presentation'),L('AfroKauf Visions-Präsentation (Deutsch) – für künftige Mitglieder','DE','presentation'),L('AfroKauf Présentation vision (Français) – pour les futurs membres','FR')]), 'Replaced by the Vision deck with advisory slide.'],
 ['Pitch (22 and 24 Nov)', ' · '.join([L('AfroKauf Pitch (English)','EN','presentation'),L('AfroKauf Pitch (Deutsch)','DE','presentation'),L('AfroKauf Pitch (English) – with pricing slide','EN with pricing'),L('AfroKauf Pitch (Deutsch) – mit Preis-Folie','DE with pricing')]), 'Replaced by Pitch v2.'],
 ['Market Data code v1.0 to v1.9', ' · '.join([L('AfroKauf Market Data – Code.gs.txt','v1.0'),L('AfroKauf Market Data – Code.gs v1.1 (paste into Apps Script).txt','v1.1'),L('AfroKauf Market Data – Code.gs v1.2 (paste into Apps Script).txt','v1.2'),L('AfroKauf Market Data – Code.gs v1.3 (paste into Apps Script).txt','v1.3'),L('AfroKauf Market Data – Code.gs v1.4 (paste into Apps Script).txt','v1.4'),L('OLD – AfroKauf Market Data – Code.gs v1.5 (paste into Apps Script).txt','v1.5'),L('OLD – AfroKauf Market Data – Code.gs v1.6 with Germany_Market (paste into Apps Script).txt','v1.6'),L('OLD – AfroKauf Market Data – Code.gs v1.7 city list and Health_Check fix (paste into Apps Script).txt','v1.7'),L('OLD – AfroKauf Market Data – Code.gs v1.8 city list and 6 business types (paste into Apps Script).txt','v1.8'),L('OLD – AfroKauf Market Data – Code.gs v1.9 first upload (use v1.9.1).txt','v1.9'),L('OLD – AfroKauf Market Data – Code.gs v1.9.1 new tabs, town in chart titles, time-limit fix (paste into Apps Script).txt','v1.9.1'),L('OLD – AfroKauf Market Data – Code.gs v1.9.2 clearer Germany charts (paste into Apps Script).txt','v1.9.2')]), 'Use v1.9.3.'],
 ['Recruiting message v1', L('OLD – AfroKauf Verbund – recruiting message v1 (before job titles)','Open'), 'Replaced by v2 with job titles.'],
 ['Video script v1', L('OLD – AfroKauf Video Script – Why we must organise (v1, says fighting and 27 Dec)','Open'), 'Replaced by v2.'],
 ['Market map offline, v2', L('OLD – AfroKauf Market Map – offline version v2 (before image export).html','Open'), 'Replaced by v3.'],
 ['Market map offline, v1', L('OLD – AfroKauf Market Map – offline version v1 (before light-dark and compare).html','Open'), 'Replaced by v2.'],
 ['Christmas invitation, first wording', L("OLD – AfroKauf Launch – Christmas invitation (first wording, don't use)",'Open'), 'Replaced by the Christmas announcement.'],
 ['Android app 1.0', L('AfroKauf-Shop-1.0.apk','AfroKauf-Shop-1.0.apk'), 'Use 1.1.'],
 ['Old Google Vids', L('AfroKauf Launch Deck v2 (English)','Launch Deck v2 video','vid')+' · '+L('AfroKauf Visions-Präsentation (Deutsch) – für künftige Mitglieder','Vision DE video','vid'), ''],
]))
# 10
P.append(h2('10. Open points before the live show'))
P.append('<ul>'
 '<li><b>Date and time:</b> Sunday 27 December, 6 pm (set by sending the Christmas invitation).</li>'
 '<li><b>Google Meet link:</b> create it. Send it on Sunday at 5 pm to everyone who said yes.</li>'
 '<li><b>Slide 27 (join):</b> add a QR code and your contact details.</li>'
 '<li><b>Student SACCO:</b> can we say it was the "first" one? Until you confirm, the deck does not say "first".</li>'
 '<li><b>Promises in your name:</b> read the script once and confirm every promise.</li>'
 '<li><b>"Turn into video":</b> test the video deck once.</li>'
 '<li><b>German app screens:</b> most app screens in the DE deck still show English.</li>'
 '<li><b>Market Data guide v1.3–v1.5:</b> too big for Drive upload. Tell me how you want them.</li>'
 '<li><b>Vision:</b> choose what we build for the "third option for the German market" idea.</li></ul>')
P.append('<p style="color:#666">Made by Claude for AfroKauf Verbund. Find a Doc is updated after every change we make.</p>')
open('finder.html','w').write('<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:10.5pt">'+''.join(P)+'</body></html>')
print('links:',len(used))
# what AfroKauf files are not linked?
skip=('Transition','preview','.mov','.webm','.gif','favicon','logo','stacked','app icon','round profile','member badge','brand guide (Inkscape','email logo','Recording of','.pptx','jks')
for f in files:
    if f['id'] not in used and 'folder' not in f['mimeType'] and not any(s in f['title'] for s in skip): print('not linked:',f['title'],f['mimeType'][-12:])
