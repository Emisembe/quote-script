# AfroKauf Verbund – 3 cinematic films (ElevenLabs)

| Film | For | Idea | Last line |
|---|---|---|---|
| 01 Members – *Every shop keeps its own key* (~62 s) | shop, kiosk and restaurant owners | the key: stronger together, you never hand over your key | Alone, you open a shop. Together, we open a market. |
| 02 Team – *Pull up a chair* (~59 s) | people who want to join the team | a long table being set; every role is a chair | Pull up a chair. |
| 03 Principles – *Ten sticks, one bundle* (~87 s) | members, future members, partners | one stick breaks, a bundle does not: 10 principles = 10 sticks | Ten promises. One bundle. Unbreakable. |

Files here:

- `ads.py` – the three films: insight, idea, scenes, voice lines, words on screen, picture prompts, music briefs.
- `times_*.json` – where each scene starts in its voiceover (from ElevenLabs word timings).
- `render.py` – builds a film: slow camera moves on the pictures, cinema bars, vignette, light grain,
  brand words (Bricolage Grotesque), green/cream cards, logo end card, music ducked under the voice.
  Makes a 1080p master and a 720p copy under 7.5 MB for Google Drive.
- `build_doc.py` – the script book (Google Doc) with script, shots and timings.
- `timing.py` – fallback: finds scene starts from pauses when no word timings exist.

Made with ElevenLabs: voice "Steven – West African Narrator" (eleven_v4, brand name in IPA so it is said the
German way), Eleven Music, GPT Image 2K stills. Videos, pictures and audio are not in git (too big); they are in
Google Drive, folder "AfroKauf Cinematic Films (ElevenLabs) – members, team, 10 principles".

Rebuild (pictures, audio and logo in a work folder):

    python3 render.py 01_Members_YourKey <work folder>
