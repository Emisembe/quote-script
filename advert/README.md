# EFIC 60-second advert

Made with ElevenLabs (voice "Rudra", music, 10 Kling 2.5 Turbo scenes) and cut here with ffmpeg.
The video files are not kept in git (too big); they are in the ElevenLabs flow "EFIC 60s advert".

| File | What it does |
| --- | --- |
| `overlays.py` | Draws the text and end card (logo navy #142634, logo gold #EAAD5A, Montserrat Bold + Source Sans 3). Needs the fonts and `logo_cut.png` next to it. |
| `edit.py` | Cuts the 10 scenes to the voiceover, adds the grade, text, music ducking and loudness (-14 LUFS). Needs `s1.mp4`...`s10.mp4`, `vo.mp3`, `music.mp3`. |
| `logo_src.jpg` | The EFIC logo as supplied. |

Timeline (seconds): trust 0-5.9, quality 5.9-8.9, port 8.9-14.5, team 14.5-18, ISO 18-23.1,
logistics 23.1-28.7, process 28.7-34.9, four steps 34.9-41, booking/tracking 41-48.2, logo 48.2-58.
