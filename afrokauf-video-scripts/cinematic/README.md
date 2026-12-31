# AfroKauf Verbund – cinematic films (ElevenLabs)

| Film | For | Idea | Last line |
|---|---|---|---|
| 01 Members – *Every shop keeps its own key* (~62 s) | shop, kiosk and restaurant owners | the key: stronger together, you never hand over your key | Alone, you open a shop. Together, we open a market. |
| 02 Team – *Pull up a chair* (~59 s) | people who want to join the team | a long table being set; every role is a chair | Pull up a chair. |
| 03 Principles – *Ten sticks, one bundle* (~87 s) | members, future members, partners | one stick breaks, a bundle does not: 10 principles = 10 sticks | Ten promises. One bundle. Unbreakable. |
| 04 *Komm rein. Probier Afrika.* (German, ~2:02) | Germans who walk past African shops and never go in | the open door: from a cold grey street into a warm golden world of tea, coffee, food and care products, a Christmas market stall, and many countries (Kenya, Ethiopia, Ghana, Nigeria, Cameroon, Senegal, Congo) | Komm rein. Probier Afrika. Gleich um die Ecke. |
| 05 *Come in. Taste Africa.* (English, ~2:06) | Europeans and English speakers | same film and pictures, English voice (Steven) | Come in. Taste Africa. Just around the corner. |
| 06 *The market is already here. Let us organise it.* (English, ~3:46) | shop, kiosk and restaurant owners who could become members | the figures (Eurostat market, 4 groups hold 88 %), the proof (21 grocers in 1898 became EDEKA), the projections, the three steps and the future: our own brand for our community and for Europe (ginger tea, ginger porridge, chapati, samosa; German bakeries take €18.14 bn a year, ZV Bäckerhandwerk 2025; one shared brand costs each shop less; Europe only opens if we are organised). No health claims for food (EU law). | The market is already here. Let us organise it. |

Files here:

- `ads.py` – the three films: insight, idea, scenes, voice lines, words on screen, picture prompts, music briefs.
- `times_*.json` – where each scene starts in its voiceover (from ElevenLabs word timings).
- `render.py` – builds a film: slow camera moves on the pictures, cinema bars, vignette, light grain,
  brand words (Bricolage Grotesque), green/cream cards, logo end card, music ducked under the voice.
  Makes a 1080p master and a 720p copy under 7.5 MB for Google Drive.
- `build_doc.py` – the script book (Google Doc) with script, shots and timings.
- `make_charts.py` – the two brand charts for film 6 (share of the four big groups, market projection).
- `timing.py` – fallback: finds scene starts from pauses when no word timings exist.

Made with ElevenLabs: voice "Steven – West African Narrator" (German film: "Taron", a German advertising voice) (eleven_v4, brand name in IPA so it is said the
German way), Eleven Music, GPT Image 2K stills. Videos, pictures and audio are not in git (too big); they are in
Google Drive, folder "AfroKauf Cinematic Films (ElevenLabs) – members, team, 10 principles".

Film 6 uses `steady_voice`: no [tags] in the voice text (tags made the voice whisper and pause unevenly) and the voice is levelled in `render.py`.

Rebuild (pictures, audio and logo in a work folder):

    python3 render.py 01_Members_YourKey <work folder>
