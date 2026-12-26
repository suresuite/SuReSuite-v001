# The author's style

Taken from the author's own conference slides (IMS 2025). Use it for every picture, slide and
video, so that the work looks like theirs. The author dislikes a generic, AI-generated look.

A demonstration video shows the real UI, not drawings. Header and subtitle follow this style; the platform stays as it is.
No logo in the header. The use case is named in the header all the time, with the steps on the right. Show whole screens of the real UI and scroll through them; zoom only lightly. Use the real names of the demo project, not "Supplier A". Say "user", not "planner". Introduce the supply chain and the three use cases first, on one picture. Keep the benefit short and give more time to trust and control. Each use case makes its own point there (1: recorded and traceable, 2: when the agents act, 3: repeatable, and the user adopts the plan); do not repeat a point.

The video has eight parts: title page with introduction and content, platform and agents, demo supply chain, three use cases, LLM user interface, last page. The last page holds the key takeaways, the contact and the acknowledgement.

**Picture quality.** Film in 4K (3840 x 2160). The browser films at 1280 x 720 unless it starts with `--force-device-scale-factor=3`; `deviceScaleFactor` alone gives a blurry video. A 4K picture takes time, so `film-short.mjs` runs everything eight times slower (`SLOW`) and plays it at normal speed. Do not slow the animations through the browser (`Animation.setPlaybackRate`): the film then stands still for seconds.

**LLM user interface.** The video shows the real page. Its four answers come from the chat code of the platform (`pi/film/thread.ts`), and every number from the engine (`pi/film/run.py`), over a local copy of the demo project. The rules of the chat give these answers, without a call to an LLM. So the part is named "in development", and nobody says that an LLM wrote them. The study of question 2 compares the planning agents with no response only, because the project has no recovery playbooks at that point. For question 4 the project has two (spare capacity, extra stock for 9 weeks), each with a budget of €5,000 as the planning agents have. The answer recommends the best of the three. The studies have 30 replications: with 12, the best two were a tie. The film hides the "Replay" button of the page. The waiting time of the study is cut, and the screen says so.

| Element | Style |
|---|---|
| Background | White. No dark slides, no teal, no gradients, no shadows |
| Font | Calibri (Carlito on Linux) |
| Size | On a slide of 13.33 inches: section name 16 pt, title 24 pt bold, text 18 to 20 pt; first page 24 and 32 pt bold, dark red, on a pink band. In a video of 1280 px, 1 pt = 1.33 px |
| Break | Before each part of a video: the title of the part on a high pink band (320 of 720 px), while the voice leads to it ("Now let us move to use case 2. In this use case, we ..."), the real page below, the other use cases faded. One part blends into the next (0.8 s); a page changes with a blend (0.3 s), never with a stop, a flash or a very long scroll |
| Header | Small black section name; below it a red bold title (`E30615`), left, a full sentence. Left of it, a large white number of the part, as in the content slide: 1 platform, 2 demo supply chain, 3 use cases, 4 LLM user interface; no number in the introduction. The steps at the top right: 12 pt, not bold, the active one red |
| Voice | Male (`am_michael`). "LLM" on the screen is spoken as "language model" |
| Band | Pink `FFEBF0`: title band and the part that matters |
| Boxes | Black heading with white bold text on a light grey body `F2F2F2`; square corners |
| Numbers | Small red circle on the corner of the box |
| Emphasis | Dark blue `0E08A0`, bold italic; dark red `C00000` for a disruption |
| Lists | A long dash, short lines |
| Network | Supplier: green circle. Focal firm: grey square. Customer: orange circle. Material: yellow square. Product: blue-violet square. Black arrows |
| Focus | The active part is clear, the others are faded |
| Steps | Black chevrons or a red block arrow |
| Footer | Grey, small; the logos on the right |
