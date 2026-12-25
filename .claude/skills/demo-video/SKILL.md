---
name: demo-video
description: Make or change the SuReSuite demonstration video (use-case clips of the Control Tower, PowerPoint, spoken script, silent preview). Use when the user asks for a demo video, a new clip, a change to the video script or slides, or a video for another use case.
---

Everything is in `docs/research/aamas-2027-demo/video/`. Read its `README.md` first: it says which file to
edit for which change. Do not build a new recorder and do not read `film.mjs` unless it fails.

1. Edit only the text or storyboard the user asked about. Use the words of `../vocabulary.md`, in short, simple sentences.
2. Run `make_video.sh` in the background with the smallest target (its first lines list them; the published video has eight parts, joined with `join`).
3. Look only at the contact sheets (`clips/uc?-sheet.png`, `slides-sheet.png`), fix, and film only that clip again.
4. Send the files in `send/` to the user. Commit text and code, never the clips or the PowerPoint.

Look: follow `style.md` (the author's own slides). The author does not want a generic AI-generated look.

For a new use case: copy the closest case in `storyboard.mjs`, give it a new id, and add the id to
`make_video.sh`, `make_script.py`, `make_deck.cjs`, and `add_clips.py`.
